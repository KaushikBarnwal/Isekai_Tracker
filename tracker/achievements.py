from datetime import timedelta
from django.db import IntegrityError
from django.utils.timezone import localdate
from players.models import InventoryItem, PlayerAchievement, PlayerProfile
from .models import DailyStepLog

ACHIEVEMENTS = [
    # --- STREAKS ---
    {
        "slug": "streak_3",
        "title": "First Spark",
        "description": "Meet your daily step goal 3 days in a row.",
        "category": "STREAK",
        "rarity": "Common",
        "icon": "🔥",
        "metric": "longest_streak",
        "target": 3,
        "reward_exp": 50,
    },
    {
        "slug": "streak_7",
        "title": "Iron Will",
        "description": "Maintain a 7-day daily step streak.",
        "category": "STREAK",
        "rarity": "Rare",
        "icon": "🛡️",
        "metric": "longest_streak",
        "target": 7,
        "reward_exp": 150,
    },
    {
        "slug": "streak_14",
        "title": "Guild Vanguard",
        "description": "Maintain a 14-day daily step streak.",
        "category": "STREAK",
        "rarity": "Epic",
        "icon": "⚔️",
        "metric": "longest_streak",
        "target": 14,
        "reward_exp": 350,
    },
    {
        "slug": "streak_30",
        "title": "Unstoppable Legend",
        "description": "Achieve an extraordinary 30-day step streak.",
        "category": "STREAK",
        "rarity": "Legendary",
        "icon": "👑",
        "metric": "longest_streak",
        "target": 30,
        "reward_exp": 1000,
    },
    # --- LOOT & ARMORY ---
    {
        "slug": "loot_rare",
        "title": "Lucky Find",
        "description": "Acquire your first Rare item in The Armory.",
        "category": "LOOT",
        "rarity": "Rare",
        "icon": "💠",
        "metric": "has_rare",
        "target": 1,
        "reward_exp": 75,
    },
    {
        "slug": "loot_epic",
        "title": "Relic Seeker",
        "description": "Acquire your first Epic item in The Armory.",
        "category": "LOOT",
        "rarity": "Epic",
        "icon": "🔮",
        "metric": "has_epic",
        "target": 1,
        "reward_exp": 250,
    },
    {
        "slug": "loot_legendary",
        "title": "Chosen of Fate",
        "description": "Acquire a mythic Legendary item.",
        "category": "LOOT",
        "rarity": "Legendary",
        "icon": "🌟",
        "metric": "has_legendary",
        "target": 1,
        "reward_exp": 750,
    },
    {
        "slug": "armory_10",
        "title": "Quartermaster",
        "description": "Collect at least 10 distinct items in your Armory.",
        "category": "LOOT",
        "rarity": "Rare",
        "icon": "🎒",
        "metric": "unique_items",
        "target": 10,
        "reward_exp": 200,
    },
    # --- LIFETIME STEPS ---
    {
        "slug": "steps_50k",
        "title": "Trailblazer",
        "description": "Log 50,000 lifetime steps across the realm.",
        "category": "STEPS",
        "rarity": "Common",
        "icon": "🥾",
        "metric": "total_steps",
        "target": 50000,
        "reward_exp": 100,
    },
    {
        "slug": "steps_100k",
        "title": "Continental Strider",
        "description": "Log 100,000 lifetime steps.",
        "category": "STEPS",
        "rarity": "Rare",
        "icon": "🗺️",
        "metric": "total_steps",
        "target": 100000,
        "reward_exp": 300,
    },
    {
        "slug": "steps_500k",
        "title": "Mythic Walker",
        "description": "Log 500,000 lifetime steps.",
        "category": "STEPS",
        "rarity": "Epic",
        "icon": "🐉",
        "metric": "total_steps",
        "target": 500000,
        "reward_exp": 1000,
    },
    {
        "slug": "steps_1m",
        "title": "World Sovereign",
        "description": "Log 1,000,000 lifetime steps.",
        "category": "STEPS",
        "rarity": "Legendary",
        "icon": "🌌",
        "metric": "total_steps",
        "target": 1000000,
        "reward_exp": 2500,
    },
    # --- EXPLORATION / REGIONS ---
    {
        "slug": "region_shadow",
        "title": "Into the Shadow Border",
        "description": "Reach Hero Level 10 and enter The Shadow Border.",
        "category": "EXPLORATION",
        "rarity": "Rare",
        "icon": "🌲",
        "metric": "level",
        "target": 10,
        "reward_exp": 150,
    },
    {
        "slug": "region_golden_sea",
        "title": "Sands of Echoes",
        "description": "Reach Hero Level 35 and enter The Golden Sea.",
        "category": "EXPLORATION",
        "rarity": "Epic",
        "icon": "🏜️",
        "metric": "level",
        "target": 35,
        "reward_exp": 500,
    },
    {
        "slug": "region_sky",
        "title": "Skyward Ascent",
        "description": "Reach Hero Level 80 and unlock The Sky-High Dominion.",
        "category": "EXPLORATION",
        "rarity": "Legendary",
        "icon": "☁️",
        "metric": "level",
        "target": 80,
        "reward_exp": 1200,
    },
]

def compute_streak_summary(user, step_goal: int = 10000):
    """Compute current streak, longest streak, lifetime total steps, and steps-by-date map."""
    logs = list(DailyStepLog.objects.filter(user=user).order_by("date").values("date", "steps"))
    total_steps = sum(row["steps"] for row in logs)
    steps_by_date = {row["date"]: row["steps"] for row in logs}
    goal_dates = sorted({row["date"] for row in logs if row["steps"] >= step_goal})
    if not goal_dates:
        return 0, 0, total_steps, steps_by_date
    longest_streak = 0
    running = 0
    prev_day = None
    for d in goal_dates:
        if prev_day is not None and (d - prev_day).days == 1:
            running += 1
        else:
            running = 1
        if running > longest_streak:
            longest_streak = running
        prev_day = d
    goal_set = set(goal_dates)
    today = localdate()
    anchor = today if today in goal_set else (today - timedelta(days=1))
    current_streak = 0
    cursor = anchor
    while cursor in goal_set:
        current_streak += 1
        cursor -= timedelta(days=1)
    return current_streak, longest_streak, total_steps, steps_by_date

def _collect_player_metrics(player: PlayerProfile) -> dict:
    """Gather all metrics used for achievement evaluation in minimal queries."""
    step_goal = max(player.daily_step_goal or 10000, 1000)
    _, longest_streak, total_steps, _ = compute_streak_summary(player.user, step_goal=step_goal)
    inv_items = list(
        InventoryItem.objects.filter(player=player)
        .select_related("item")
        .values_list("item__rarity", flat=True)
    )
    rarities = set(inv_items)
    return {
        "longest_streak": longest_streak,
        "total_steps": total_steps,
        "unique_items": len(inv_items),
        "has_rare": 1 if "Rare" in rarities else 0,
        "has_epic": 1 if "Epic" in rarities else 0,
        "has_legendary": 1 if "Legendary" in rarities else 0,
        "level": player.level,
    }

def evaluate_achievements(player: PlayerProfile, apply_rewards: bool = True) -> tuple[list[dict], list[dict]]:
    """Evaluate all achievements for a player, unlock newly earned badges, and award bonus EXP."""
    metrics = _collect_player_metrics(player)
    unlocked_map = {
        pa.slug: pa.unlocked_at
        for pa in PlayerAchievement.objects.filter(player=player)
    }
    newly_unlocked = []
    total_bonus_exp = 0
    for badge in ACHIEVEMENTS:
        slug = badge["slug"]
        val = metrics.get(badge["metric"], 0)
        target = badge["target"]
        if val >= target and slug not in unlocked_map:
            try:
                created_obj, created = PlayerAchievement.objects.get_or_create(
                    player=player,
                    slug=slug,
                )
                if created:
                    unlocked_map[slug] = created_obj.unlocked_at
                    total_bonus_exp += badge["reward_exp"]
                    newly_unlocked.append(slug)
            except IntegrityError:
                pass
    if apply_rewards and total_bonus_exp > 0:
        from tracker.services import apply_exp_and_level_ups
        apply_exp_and_level_ups(player, total_bonus_exp)
        player.save()
    badges_out = []
    newly_unlocked_out = []
    newly_set = set(newly_unlocked)
    for badge in ACHIEVEMENTS:
        slug = badge["slug"]
        val = min(metrics.get(badge["metric"], 0), badge["target"])
        is_unlocked = slug in unlocked_map
        entry = {
            "slug": slug,
            "title": badge["title"],
            "description": badge["description"],
            "category": badge["category"],
            "rarity": badge["rarity"],
            "icon": badge["icon"],
            "reward_exp": badge["reward_exp"],
            "unlocked": is_unlocked,
            "unlocked_at": unlocked_map.get(slug),
            "progress": badge["target"] if is_unlocked else val,
            "target": badge["target"],
            "progress_percentage": 100.0 if is_unlocked else round(min((val / badge["target"]) * 100, 100), 1),
        }
        badges_out.append(entry)
        if slug in newly_set:
            newly_unlocked_out.append(entry)
    return newly_unlocked_out, badges_out
