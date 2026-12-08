import random
from django.utils.timezone import localdate
from players.models import PlayerProfile
from .constants import REGION_ENEMIES
from .models import DailyMission
from .utils import send_mission_email

ENCOUNTER_TIERS = [
    # (tier_name, weight, goal_multiplier, reward_exp, hp_penalty)
    ("SCOUT", 0.45, 0.8, 150, 15),
    ("ELITE", 0.35, 1.0, 300, 25),
    ("BOSS", 0.20, 1.2, 500, 40),
]

def _pick_encounter_tier() -> tuple[str, float, int, int]:
    roll = random.random()
    cumulative = 0.0
    for tier, weight, mult, reward_exp, hp_penalty in ENCOUNTER_TIERS:
        cumulative += weight
        if roll <= cumulative:
            return tier, mult, reward_exp, hp_penalty
    return "ELITE", 1.0, 300, 25

def spawn_mission_for_player(player: PlayerProfile, target_date=None, send_email: bool = False) -> tuple[DailyMission, bool]:
    """
    Roll and persist today's DailyMission for a player (55% enemy encounter, 45% peaceful).
    Idempotent per (player, date).
    """
    mission_date = target_date or localdate()
    existing = DailyMission.objects.filter(player=player, date=mission_date).first()
    if existing:
        return existing, False
    if random.random() < 0.55:
        tier, mult, reward_exp, hp_penalty = _pick_encounter_tier()
        base_goal = max(player.daily_step_goal or 10000, 1000)
        scaled_steps = max(2000, round((base_goal * mult) / 500) * 500)
        enemies = REGION_ENEMIES.get(player.world_region, ["Wandering Beasts"])
        enemy_name = random.choice(enemies)
        mission = DailyMission.objects.create(
            player=player,
            date=mission_date,
            enemy_name=enemy_name,
            tier=tier,
            target_steps=scaled_steps,
            reward_exp=reward_exp,
            hp_penalty=hp_penalty,
            status="ACTIVE",
        )
        if send_email and player.user.email:
            sent = send_mission_email(
                user_email=player.user.email,
                player_name=player.user.username,
                enemy_name=enemy_name,
                tier=tier,
                target_steps=scaled_steps,
                reward_exp=reward_exp,
                hp_penalty=hp_penalty,
                world_region=player.world_region,
            )
            if sent:
                mission.email_sent = True
                mission.save(update_fields=["email_sent"])
        return mission, True
    mission = DailyMission.objects.create(
        player=player,
        date=mission_date,
        enemy_name="",
        tier="PEACEFUL",
        target_steps=0,
        reward_exp=0,
        hp_penalty=0,
        status="PEACEFUL",
    )
    return mission, True
