import logging
from datetime import date, timedelta
from django.core.management.base import BaseCommand
from players.models import PlayerProfile
from tracker.models import DailyStepLog
from tracker.fit_service import FitService
from tracker.services import process_daily_steps

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = 'Fetches Google Fit steps for all connected players for the past 24 hours'

    def handle(self, *args, **options):
        # Run at midnight, calculating yesterday's steps.
        target_date = date.today() - timedelta(days=1)
        self.stdout.write(f"Starting Automated Sync for Date: {target_date}")
        # Get all players connected to Google Fit
        connected_players = PlayerProfile.objects.exclude(google_refresh_token__isnull=True).exclude(google_refresh_token__exact='')
        if not connected_players.exists():
            self.stdout.write(self.style.WARNING("No connected players found."))
            return
        # --- Duplicate-run guard (per-player) ---
        # The per-player `is_processed` check inside the loop (line ~75) already
        # prevents double-processing for each individual player. A global guard
        # here was causing a critical bug: if ANY player had a processed log
        # for target_date (e.g. from a manual sync_and_generate call), the cron
        # would skip ALL players entirely, freezing EXP progression.
        success_count = 0
        error_count = 0
        for player in connected_players:
            self.stdout.write(f"Syncing player: {player.user.username}")
            import os
            creds_dict = {
                'token': player.google_access_token,
                'refresh_token': player.google_refresh_token,
                'token_uri': "https://oauth2.googleapis.com/token",
                'client_id': os.getenv('GOOGLE_CLIENT_ID'),
                'client_secret': os.getenv('GOOGLE_CLIENT_SECRET'),
            }
            # 1. Fetch steps from Google Fit and unpack the (steps, creds) tuple.
            #    Token refresh and unpacking are isolated here so a failure never
            #    leaks an un-unpacked tuple into the step-log creation block below.
            updated_creds = None
            try:
                real_steps, updated_creds = FitService.get_steps(creds_dict)
            except Exception as e:
                # Token expired/revoked — skip story generation so broken tokens never spam 0-step stories
                self.stdout.write(self.style.WARNING(
                    f"  ⚠ Token error for {player.user.username}: {str(e)}. Skipping story sync."
                ))
                if 'invalid_grant' in str(e):
                    player.google_access_token = None
                    player.google_refresh_token = None
                    player.save(update_fields=['google_access_token', 'google_refresh_token'])
                error_count += 1
                continue

            # 1a. Persist a refreshed access token only when get_steps() succeeded.
            if updated_creds:
                updated = False
                if updated_creds.get('token') != player.google_access_token:
                    player.google_access_token = updated_creds['token']
                    updated = True
                if updated_creds.get('refresh_token') and updated_creds.get('refresh_token') != player.google_refresh_token:
                    player.google_refresh_token = updated_creds['refresh_token']
                    updated = True
                if updated:
                    player.save(update_fields=['google_access_token', 'google_refresh_token'])

            # 2. Create / update the step log and run the story engine only when steps > 0.
            try:
                step_log, created = DailyStepLog.objects.get_or_create(
                    user=player.user,
                    date=target_date,
                    defaults={'steps': real_steps, 'is_processed': False}
                )
                if not step_log.is_processed:
                    step_log.steps = real_steps
                    if real_steps <= 0:
                        step_log.is_processed = True
                        step_log.save()
                        self.stdout.write(self.style.WARNING(
                            f"  - Skipped story for {player.user.username}: 0 steps recorded on {target_date}."
                        ))
                        success_count += 1
                    else:
                        step_log.save()
                        # Safely generates EXP and creates the PendingStory tasks
                        process_daily_steps(player, step_log)
                        self.stdout.write(self.style.SUCCESS(f"  + Success! Processed {real_steps} steps."))
                        success_count += 1
                else:
                    # Already processed (e.g. by a prior cron run or manual sync_and_generate).
                    # Per-player guard ensures no double-processing.
                    self.stdout.write(self.style.WARNING(
                        f"  - Skipped {player.user.username}: {target_date} log already has is_processed=True."
                    ))
            except Exception as e:
                self.stdout.write(self.style.ERROR(f"  x Error for {player.user.username}: {str(e)}"))
                error_count += 1

        self.stdout.write(f"\nSync Complete! Success: {success_count}, Errors: {error_count}")
