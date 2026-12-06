from datetime import date
from django.shortcuts import render, redirect, get_object_or_404
from django.urls import reverse
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import HttpResponse, JsonResponse
from django.core.management import call_command
from players.models import PlayerProfile
from .models import DailyStepLog
from quests.models import DailyStory
from .services import process_daily_steps
from .fit_service import FitService

def google_fit_login(request):
    callback_url = request.build_absolute_uri(reverse('google_fit_callback'))
    flow = FitService.get_flow(redirect_uri=callback_url)
    authorization_url, state = flow.authorization_url(
        access_type='offline',
        prompt='consent'
    )
    request.session['oauth_state'] = state
    request.session['code_verifier'] = flow.code_verifier
    return redirect(authorization_url)

@login_required
def google_fit_callback(request):
    state = request.session.pop('oauth_state', None)
    code_verifier = request.session.pop('code_verifier', None)
    if not state or state != request.GET.get('state'):
        messages.error(request, "Invalid OAuth state parameter. Please try linking Google Fit again.")
        return redirect('dashboard')
    callback_url = request.build_absolute_uri(reverse('google_fit_callback'))
    flow = FitService.get_flow(redirect_uri=callback_url)
    if code_verifier:
        flow.code_verifier = code_verifier
    try:
        flow.fetch_token(authorization_response=request.build_absolute_uri())
        credentials = flow.credentials
        # Capture and link the Google account's email to the user model
        user_email = None
        if hasattr(credentials, 'id_token') and credentials.id_token:
            if isinstance(credentials.id_token, dict):
                user_email = credentials.id_token.get('email')
            elif isinstance(credentials.id_token, str):
                try:
                    from google.auth import jwt
                    payload = jwt.decode(credentials.id_token, verify=False)
                    user_email = payload.get('email')
                except Exception:
                    pass
        # Fallback to fetching from userinfo endpoint if not in id_token
        if not user_email and hasattr(credentials, 'token') and credentials.token:
            try:
                import requests
                userinfo_res = requests.get(
                    'https://www.googleapis.com/oauth2/v3/userinfo',
                    headers={'Authorization': f'Bearer {credentials.token}'},
                    timeout=5
                )
                if userinfo_res.status_code == 200:
                    user_email = userinfo_res.json().get('email')
            except Exception as e:
                print(f"Warning: Could not fetch Google userinfo email: {e}")
        if user_email and request.user.email != user_email:
            request.user.email = user_email
            request.user.save(update_fields=['email'])
        player, _ = PlayerProfile.objects.get_or_create(user=request.user)
        # Always update these from the new auth flow
        player.google_access_token = credentials.token
        # Always update refresh_token if provided by Google, as an expired token
        # necessitates a fresh re-authentication.
        if credentials.refresh_token:
            player.google_refresh_token = credentials.refresh_token
        player.save()
        messages.success(request, f"Google Fit connected successfully! ({request.user.email or 'Account linked'}) 🎉")
    except Exception as e:
        messages.error(request, f"Failed to connect Google Fit: {str(e)}")
    return redirect('dashboard')

@login_required
def test_isekai_trigger(request, player_id, steps):
    from django.conf import settings
    if not settings.DEBUG and not request.user.is_staff:
        return JsonResponse({"status": "Error", "message": "Forbidden"}, status=403)
    player = get_object_or_404(PlayerProfile, id=player_id)
    if player.user != request.user and not request.user.is_staff:
        return JsonResponse({"status": "Error", "message": "Forbidden"}, status=403)
    # Check for today's log based ONLY on user and date
    # Then update the steps if it's not processed yet
    step_log, created = DailyStepLog.objects.get_or_create(
        user=player.user,
        date=date.today(),                  # Specifically target today
        defaults={'steps': steps, 'is_processed': False}
    )
    if not created:
        if step_log.is_processed:
            return JsonResponse({"status": "Error", "message": "Today's journey is already complete!"})
        # If it's not processed, update the steps for the test
        step_log.steps = steps
        step_log.save()
    # Fire the Engine
    success = process_daily_steps(player, step_log)
    if success:
        return JsonResponse({
            "status": "Success",
            "message": f"Processed {steps} steps!",
            "new_level": player.level
        })
    else:
        return JsonResponse({"status": "Error", "message": "Failed to process stats."})

@login_required
def sync_google_fit(request):
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    if not player.google_refresh_token:
        return redirect('google_fit_login')
    import os
    creds_dict = {                                  # 1. Prepare credentials from the database
        'token': player.google_access_token,
        'refresh_token': player.google_refresh_token,
        'token_uri': "https://oauth2.googleapis.com/token",
        'client_id': os.getenv('GOOGLE_CLIENT_ID'),
        'client_secret': os.getenv('GOOGLE_CLIENT_SECRET'),
    }
    updated_creds = None
    try:                                            # 2. Fetch steps from Google Fit
        real_steps, updated_creds = FitService.get_steps(creds_dict)
    except Exception as e:
        print(f"Error syncing Fit: {e}")
        import traceback
        traceback.print_exc()
        if 'invalid_grant' in str(e):
            player.google_access_token = None
            player.google_refresh_token = None
            player.save(update_fields=['google_access_token', 'google_refresh_token'])
        messages.error(request, f"Connection to Google Fit lost ({str(e)}). Please re-link your account.")
        return redirect('dashboard')

    # 2a. Persist a refreshed access token immediately so subsequent syncs use the fresh token.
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

    try:
        # Only store the live step snapshot for today — DO NOT process rewards/stories here.
        # The midnight cron job (sync_google_fit) is responsible for processing EXP, leveling,
        # and story generation. It targets yesterday's log (today - 1 day). If we call
        # process_daily_steps() here it marks is_processed=True for today, and the cron
        # will find that same record tomorrow and skip it, causing the daily sync to silently fail.
        step_log, created = DailyStepLog.objects.get_or_create(
            user=request.user,
            date=date.today(),
            defaults={'steps': real_steps, 'is_processed': False}
        )
        if not step_log.is_processed:
            step_log.steps = real_steps             # Refresh live step count
            step_log.save()
            messages.success(request, f"Synced {real_steps} steps! The cron will process your rewards at midnight. ⚔️")
        else:
            messages.info(request, "Today's deeds are already written in the stars.")
            
        return redirect('dashboard')
        
    except Exception as e:
        print(f"Error syncing Fit: {e}")
        import traceback
        traceback.print_exc()
        messages.error(request, f"Connection to Google Fit lost ({str(e)}). Please re-link your account.")
        return redirect('dashboard')

@login_required
def unsync_google_fit(request):
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    player.google_access_token = None
    player.google_refresh_token = None
    player.save()
    messages.success(request, "Google Fit disconnected successfully. Take a rest, hero!")
    return redirect('dashboard')

@login_required
def sync_and_generate(request):
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    old_location = player.current_location
    latest_log = DailyStepLog.objects.filter(user=player.user, is_processed=False).last()
    if latest_log:
        process_daily_steps(player, latest_log)
        if player.current_location != old_location:
            messages.success(request, f"🗺️ NEW REGION UNLOCKED: Welcome to {player.current_location}!")
    return redirect('dashboard')

@login_required
def adventure_log(request):
    from collections import OrderedDict
    stories = DailyStory.objects.filter(player__user=request.user).order_by('date')
    # Group stories into arcs by world_region
    arcs = OrderedDict()
    for story in stories:
        region = story.world_region or "Unknown Realm"
        if region not in arcs:
            arcs[region] = {
                'region': region,
                'location': story.location_name or "Uncharted Lands",
                'stories': [],
            }
        arcs[region]['stories'].append(story)
    # Reverse the arcs so newest region comes first
    reversed_arcs = OrderedDict(reversed(list(arcs.items())))
    return render(request, 'tracker/adventure_log.html', {'arcs': reversed_arcs})

def trigger_cron(request, command_name):
    from django.conf import settings
    provided_key = request.GET.get('key')
    if provided_key != settings.CRON_SECRET_KEY:
        return JsonResponse({"status": "error", "message": "Unauthorized"}, status=401)
    allowed_commands = ['sync_google_fit', 'process_stories', 'seed_items', 'recover_missed_days', 'audit_exp']
    if command_name not in allowed_commands:
        return JsonResponse({"status": "error", "message": "Invalid command"}, status=400)
    try:
        call_command(command_name)
        return JsonResponse({"status": "success", "message": f"Successfully ran {command_name}"})
    except Exception as e:
        return JsonResponse({"status": "error", "message": str(e)}, status=500)
