from django.core.management.base import BaseCommand
from django.utils.timezone import localdate
from players.models import PlayerProfile
from tracker.missions import spawn_mission_for_player

class Command(BaseCommand):
    help = "Rolls daily enemy encounters (55% chance) and sends morning Brevo mission alerts."
    def handle(self, *args, **options):
        today = localdate()
        players = PlayerProfile.objects.select_related("user").all()
        spawned_encounters = 0
        peaceful_days = 0
        emails_sent = 0
        for player in players:
            mission, created = spawn_mission_for_player(player, target_date=today, send_email=True)
            if not created:
                continue
            if mission.status == "ACTIVE":
                spawned_encounters += 1
                if mission.email_sent:
                    emails_sent += 1
            else:
                peaceful_days += 1
        self.stdout.write(
            self.style.SUCCESS(
                f"Missions rolled for {today}: {spawned_encounters} encounters ({emails_sent} emails sent), {peaceful_days} peaceful."
            )
        )
