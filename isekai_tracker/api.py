from datetime import date, datetime, timedelta
import math
import os
from typing import Optional
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django.core.cache import cache
from django.db.models import Count, Q
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.timezone import localdate
from ninja import NinjaAPI, Schema
from ninja.errors import HttpError
from ninja.security import SessionAuth
from players.models import PlayerAchievement, PlayerProfile, InventoryItem
from tracker.achievements import ACHIEVEMENTS, compute_streak_summary, evaluate_achievements
from tracker.fit_service import FitService
from tracker.missions import spawn_mission_for_player
from tracker.models import DailyMission, DailyStepLog
from tracker.services import apply_exp_and_level_ups
from quests.generator import regenerate_story_image
from quests.models import DailyStory


HERO_CLASSES = [
    "Novice",
    "Shadow Strider",
    "Arcane Ranger",
    "Iron Vanguard",
    "Blade Dancer",
    "Chrono Mage",
    "Dawn Paladin",
]

HERO_AVATARS = ["🧙‍♂️", "⚔️", "🏹", "🛡️", "🧝‍♀️", "🐉", "🦊", "⚡"]


api = NinjaAPI(
    title="Isekai Tracker API",
    version="1.0.0",
    auth=SessionAuth(),
    description="JSON API for Isekai Tracker, running alongside server-rendered templates.",
)


class ItemSchema(Schema):
    id: int
    name: str
    description: str
    item_type: str
    rarity: str
    hp_bonus: int
    mana_bonus: int
    exp_multiplier: float
    image_url: Optional[str] = None


class InventoryItemSchema(Schema):
    id: int
    quantity: int
    is_equipped: bool
    item: ItemSchema


class ActiveBuffsSchema(Schema):
    exp_multiplier: float
    exp_buff_until: Optional[datetime] = None
    vitality_hp_bonus: int
    vitality_mana_bonus: int
    vitality_buff_until: Optional[datetime] = None


class PlayerStatsSchema(Schema):
    username: str
    email: str
    level: int
    exp: int
    exp_to_next_level: int
    exp_progress_percentage: float
    hp: int
    current_hp: int
    mana: int
    character_class: str
    avatar_emoji: str
    current_location: str
    world_region: str
    google_fit_connected: bool
    current_streak: int
    active_buffs: ActiveBuffsSchema


def _serialize_active_buffs(player: PlayerProfile) -> dict:
    has_exp = player.active_exp_multiplier_buff > 1.0
    has_vit = player.has_active_vitality_buff
    return {
        "exp_multiplier": player.active_exp_multiplier_buff if has_exp else 1.0,
        "exp_buff_until": player.exp_multiplier_buff_until if has_exp else None,
        "vitality_hp_bonus": player.vitality_buff_hp if has_vit else 0,
        "vitality_mana_bonus": player.vitality_buff_mana if has_vit else 0,
        "vitality_buff_until": player.vitality_buff_until if has_vit else None,
    }


class DailyStepPointSchema(Schema):
    date: str
    label: str
    steps: int
    goal_met: bool


class StepAnalyticsSchema(Schema):
    days: int
    step_goal: int
    current_streak: int
    longest_streak: int
    total_steps: int
    period_average: int
    goal_days_in_period: int
    history: list[DailyStepPointSchema]


class AchievementBadgeSchema(Schema):
    slug: str
    title: str
    description: str
    category: str
    rarity: str
    icon: str
    reward_exp: int
    unlocked: bool
    unlocked_at: Optional[datetime] = None
    progress: int
    target: int
    progress_percentage: float


class AchievementsResponseSchema(Schema):
    unlocked_count: int
    total_count: int
    newly_unlocked: list[AchievementBadgeSchema]
    badges: list[AchievementBadgeSchema]


class DailyMissionSchema(Schema):
    id: int
    date: str
    enemy_name: str
    tier: str
    target_steps: int
    reward_exp: int
    hp_penalty: int
    status: str
    progress_percentage: float


def _serialize_mission(mission: Optional[DailyMission], today_steps: int) -> Optional[dict]:
    if not mission:
        return None
    pct = 100.0
    if mission.target_steps > 0:
        pct = round(min((today_steps / mission.target_steps) * 100, 100), 1)
    return {
        "id": mission.id,
        "date": mission.date.isoformat(),
        "enemy_name": mission.enemy_name,
        "tier": mission.tier,
        "target_steps": mission.target_steps,
        "reward_exp": mission.reward_exp,
        "hp_penalty": mission.hp_penalty,
        "status": mission.status,
        "progress_percentage": pct,
    }


class DashboardSchema(Schema):
    player: PlayerStatsSchema
    today_steps: int
    step_goal: int
    step_progress_percentage: float
    equipment: dict[str, Optional[InventoryItemSchema]]
    recent_badges: list[AchievementBadgeSchema]
    unlocked_badges_count: int
    total_badges_count: int
    newly_unlocked_badges: list[AchievementBadgeSchema]
    today_mission: Optional[DailyMissionSchema] = None


class ToggleEquipOutSchema(Schema):
    inventory_id: int
    is_equipped: bool
    hp: int
    mana: int


class UseConsumableOutSchema(Schema):
    inventory_id: int
    remaining_quantity: int
    removed: bool
    message: str
    bonus_exp: int
    leveled_up: bool
    new_level: int
    hp: int
    current_hp: int
    mana: int
    active_buffs: ActiveBuffsSchema


class StorySchema(Schema):
    id: int
    date: date
    content: str
    memory_summary: str
    image_url: Optional[str] = None
    level_at_time: int
    world_region: Optional[str] = None
    location_name: Optional[str] = None
    steps_taken: int
    exp_gained: int
    found_item_name: Optional[str] = None


class StoryArcSchema(Schema):
    region: str
    location: str
    stories: list[StorySchema]


class RegionCountSchema(Schema):
    region: str
    count: int


class ChroniclesPageSchema(Schema):
    total_stories: int
    page: int
    page_size: int
    total_pages: int
    regions: list[RegionCountSchema]
    arcs: list[StoryArcSchema]


class RegenerateImageOutSchema(Schema):
    story_id: int
    image_url: str
    message: str


class AuthStatusSchema(Schema):
    authenticated: bool
    username: Optional[str] = None


class LoginInSchema(Schema):
    username: str
    password: str


class RegisterInSchema(Schema):
    username: str
    password: str
    password_confirm: str
    website: Optional[str] = ""


def _enforce_rate_limit(request, action: str, limit: int = 10, window_seconds: int = 300):
    """Simple per-IP rate limiter to protect auth endpoints from brute-force and spam."""
    forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR", "")
    client_ip = forwarded_for.split(",")[0].strip() if forwarded_for else request.META.get("REMOTE_ADDR", "unknown")
    cache_key = f"ratelimit:{action}:{client_ip}"
    attempts = cache.get(cache_key, 0)
    if attempts >= limit:
        raise HttpError(429, "Too many attempts. Please wait a few minutes and try again.")
    cache.set(cache_key, attempts + 1, timeout=window_seconds)


class SyncOutSchema(Schema):
    synced: bool
    steps: Optional[int] = None
    message: str
    needs_oauth: bool = False


class ProfileOutSchema(Schema):
    username: str
    email: str
    character_class: str
    avatar_emoji: str
    daily_step_goal: int
    visual_description: str
    ai_seed: int
    world_region: str
    current_location: str
    level: int
    exp: int
    google_fit_connected: bool
    available_classes: list[str]
    available_avatars: list[str]


class ProfileUpdateSchema(Schema):
    character_class: Optional[str] = None
    avatar_emoji: Optional[str] = None
    daily_step_goal: Optional[int] = None
    visual_description: Optional[str] = None
    ai_seed: Optional[int] = None


@api.get("/health", auth=None, tags=["System"])
def health_check(request):
    """Public health check endpoint."""
    return {"status": "ok"}


@api.get("/auth/me", auth=None, response=AuthStatusSchema, tags=["Auth"])
def auth_me(request):
    """Return current session authentication status and ensure CSRF cookie is set."""
    get_token(request)
    if request.user.is_authenticated:
        return {"authenticated": True, "username": request.user.username}
    return {"authenticated": False, "username": None}


@api.post("/auth/login", auth=None, response=AuthStatusSchema, tags=["Auth"])
def auth_login(request, payload: LoginInSchema):
    """Authenticate a user via Django session (case-insensitive username lookup)."""
    _enforce_rate_limit(request, "login", limit=12, window_seconds=300)
    clean_username = payload.username.strip()
    matched_user = User.objects.filter(username__iexact=clean_username).first()
    lookup_username = matched_user.username if matched_user else clean_username
    user = authenticate(request, username=lookup_username, password=payload.password)
    if user is None:
        raise HttpError(401, "Invalid username or password.")
    login(request, user)
    return {"authenticated": True, "username": user.username}


@api.post("/auth/register", auth=None, response=AuthStatusSchema, tags=["Auth"])
def auth_register(request, payload: RegisterInSchema):
    """Register a new hero account and start an authenticated session."""
    _enforce_rate_limit(request, "register", limit=8, window_seconds=300)
    if payload.website and payload.website.strip():
        raise HttpError(400, "Unable to complete registration.")
    form = UserCreationForm(
        data={
            "username": payload.username,
            "password1": payload.password,
            "password2": payload.password_confirm,
        }
    )
    if not form.is_valid():
        errors = []
        for field_errors in form.errors.values():
            errors.extend(field_errors)
        raise HttpError(400, " ".join(errors) or "Invalid registration details.")
    user = form.save()
    PlayerProfile.objects.get_or_create(user=user)
    login(request, user)
    return {"authenticated": True, "username": user.username}


@api.post("/auth/logout", response=AuthStatusSchema, tags=["Auth"])
def auth_logout(request):
    """Log out the current user."""
    logout(request)
    return {"authenticated": False, "username": None}


@api.get("/dashboard", response=DashboardSchema, tags=["Player"])
def get_dashboard(request):
    """Return current player stats, today's step progress, and equipped gear."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    equipped_list = list(
        InventoryItem.objects.filter(player=player, is_equipped=True).select_related("item")
    )
    equipment = {"weapon": None, "armor": None, "artifact": None, "consumable": None}
    hp_bonus = 0
    mana_bonus = 0
    for inv in equipped_list:
        hp_bonus += inv.item.hp_bonus
        mana_bonus += inv.item.mana_bonus
        slot_key = inv.item.item_type.lower()
        if slot_key in equipment and equipment[slot_key] is None:
            equipment[slot_key] = inv
    vit_hp = player.vitality_buff_hp if player.has_active_vitality_buff else 0
    vit_mana = player.vitality_buff_mana if player.has_active_vitality_buff else 0
    max_hp = player.base_hp + hp_bonus + vit_hp
    max_mana = player.base_mana + mana_bonus + vit_mana
    current_hp = max_hp if player.current_hp is None else min(player.current_hp, max_hp)
    today = localdate()
    today_log = DailyStepLog.objects.filter(user=request.user, date=today).first()
    today_steps = today_log.steps if today_log else 0
    step_goal = max(player.daily_step_goal or 10000, 1000)
    step_progress_percentage = min((today_steps / step_goal) * 100, 100)
    current_streak, _, _, _ = compute_streak_summary(request.user, step_goal=step_goal)
    ach_map = {a["slug"]: a for a in ACHIEVEMENTS}
    unlocked_rows = list(PlayerAchievement.objects.filter(player=player).order_by("-unlocked_at"))
    recent_badges = []
    for row in unlocked_rows[:3]:
        meta = ach_map.get(row.slug)
        if meta:
            recent_badges.append(
                {
                    "slug": meta["slug"],
                    "title": meta["title"],
                    "description": meta["description"],
                    "category": meta["category"],
                    "rarity": meta["rarity"],
                    "icon": meta["icon"],
                    "reward_exp": meta["reward_exp"],
                    "unlocked": True,
                    "unlocked_at": row.unlocked_at,
                    "progress": meta["target"],
                    "target": meta["target"],
                    "progress_percentage": 100.0,
                }
            )
    today_mission = DailyMission.objects.filter(player=player, date=today).first()
    return {
        "player": {
            "username": request.user.username,
            "email": request.user.email,
            "level": player.level,
            "exp": player.exp,
            "exp_to_next_level": player.exp_to_next_level,
            "exp_progress_percentage": player.exp_progress_percentage,
            "hp": max_hp,
            "current_hp": current_hp,
            "mana": max_mana,
            "character_class": player.character_class,
            "avatar_emoji": player.avatar_emoji or "🧙‍♂️",
            "current_location": player.current_location,
            "world_region": player.world_region,
            "google_fit_connected": bool(player.google_refresh_token),
            "current_streak": current_streak,
            "active_buffs": _serialize_active_buffs(player),
        },
        "today_steps": today_steps,
        "step_goal": step_goal,
        "step_progress_percentage": step_progress_percentage,
        "equipment": equipment,
        "recent_badges": recent_badges,
        "unlocked_badges_count": len(unlocked_rows),
        "total_badges_count": len(ACHIEVEMENTS),
        "newly_unlocked_badges": [],
        "today_mission": _serialize_mission(today_mission, today_steps),
    }


@api.post("/missions/scout", response=DailyMissionSchema, tags=["Missions"])
def scout_today_mission(request):
    """Roll today's DailyMission for the authenticated player (idempotent once per day)."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    today = localdate()
    mission, _ = spawn_mission_for_player(player, target_date=today, send_email=False)
    today_log = DailyStepLog.objects.filter(user=request.user, date=today).first()
    today_steps = today_log.steps if today_log else 0
    return _serialize_mission(mission, today_steps)


@api.get("/achievements", response=AchievementsResponseSchema, tags=["Achievements"])
def list_achievements(request, category: Optional[str] = None):
    """Evaluate and return all achievement badges with live progress."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    newly_unlocked, all_badges = evaluate_achievements(player, apply_rewards=True)
    unlocked_count = sum(1 for b in all_badges if b["unlocked"])
    badges = all_badges
    if category and category.strip().upper() != "ALL":
        cat = category.strip().upper()
        badges = [b for b in all_badges if b["category"] == cat]
    return {
        "unlocked_count": unlocked_count,
        "total_count": len(all_badges),
        "newly_unlocked": newly_unlocked,
        "badges": badges,
    }


@api.get("/analytics", response=StepAnalyticsSchema, tags=["Analytics"])
def get_analytics(request, days: int = 14):
    """Return streak metrics and daily step chart history for the last 7, 14, or 30 days."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    allowed_days = days if days in (7, 14, 30) else 14
    step_goal = max(player.daily_step_goal or 10000, 1000)
    current_streak, longest_streak, total_steps, steps_by_date = compute_streak_summary(
        request.user, step_goal=step_goal
    )
    today = localdate()
    start_date = today - timedelta(days=allowed_days - 1)
    history = []
    period_total = 0
    goal_days_in_period = 0
    for offset in range(allowed_days):
        day = start_date + timedelta(days=offset)
        day_steps = steps_by_date.get(day, 0)
        goal_met = day_steps >= step_goal
        period_total += day_steps
        if goal_met:
            goal_days_in_period += 1
        label = day.strftime("%a") if allowed_days == 7 else day.strftime("%b %d").replace(" 0", " ")
        history.append(
            {
                "date": day.isoformat(),
                "label": label,
                "steps": day_steps,
                "goal_met": goal_met,
            }
        )
    period_average = round(period_total / allowed_days) if allowed_days else 0
    return {
        "days": allowed_days,
        "step_goal": step_goal,
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "total_steps": total_steps,
        "period_average": period_average,
        "goal_days_in_period": goal_days_in_period,
        "history": history,
    }


@api.get("/inventory", response=list[InventoryItemSchema], tags=["Inventory"])
def list_inventory(request):
    """Return all items owned by the authenticated player."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    return InventoryItem.objects.filter(player=player).select_related("item").order_by("-acquired_at")


@api.post("/inventory/{inventory_id}/toggle-equip", response=ToggleEquipOutSchema, tags=["Inventory"])
def api_toggle_equip(request, inventory_id: int):
    """Equip or unequip an inventory item, replacing any other equipped item of the same type."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    inv_item = get_object_or_404(InventoryItem, id=inventory_id, player=player)
    if inv_item.is_equipped:
        inv_item.is_equipped = False
        inv_item.save()
    else:
        InventoryItem.objects.filter(
            player=player,
            is_equipped=True,
            item__item_type=inv_item.item.item_type,
        ).update(is_equipped=False)
        inv_item.is_equipped = True
        inv_item.save()
    return {
        "inventory_id": inv_item.id,
        "is_equipped": inv_item.is_equipped,
        "hp": player.hp,
        "mana": player.mana,
    }


@api.post("/inventory/{inventory_id}/use", response=UseConsumableOutSchema, tags=["Inventory"])
def api_use_consumable(request, inventory_id: int):
    """Consume one unit of a CONSUMABLE item, apply buffs/EXP, and decrement quantity."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    inv_item = get_object_or_404(InventoryItem.objects.select_related("item"), id=inventory_id, player=player)
    item = inv_item.item

    if item.item_type != "CONSUMABLE":
        raise HttpError(400, "Only consumable items can be used.")

    now = timezone.now()
    effects = []
    bonus_exp = 0
    levels_gained = []

    if item.exp_multiplier > 1.0:
        player.exp_multiplier_buff = max(player.active_exp_multiplier_buff, item.exp_multiplier)
        player.exp_multiplier_buff_until = now + timedelta(hours=24)
        pct = round((player.exp_multiplier_buff - 1.0) * 100)
        effects.append(f"+{pct}% EXP boost for 24h")

    if item.hp_bonus > 0 or item.mana_bonus > 0:
        if item.hp_bonus > 0:
            player.vitality_buff_hp = max(
                player.vitality_buff_hp if player.has_active_vitality_buff else 0,
                item.hp_bonus,
            )
            player.heal_hp(item.hp_bonus)
            effects.append(f"healed +{item.hp_bonus} HP & 24h Vitality Surge")
        if item.mana_bonus > 0:
            player.vitality_buff_mana = max(
                player.vitality_buff_mana if player.has_active_vitality_buff else 0,
                item.mana_bonus,
            )
            effects.append(f"+{item.mana_bonus} MP for 24h")
        player.vitality_buff_until = now + timedelta(hours=24)

        bonus_exp = max(5, (item.hp_bonus + item.mana_bonus) // 4)
        levels_gained = apply_exp_and_level_ups(player, bonus_exp)
        effects.append(f"+{bonus_exp} instant EXP")

    player.save()

    inv_item.quantity -= 1
    removed = False
    if inv_item.quantity <= 0:
        inv_item.delete()
        remaining = 0
        removed = True
    else:
        inv_item.save(update_fields=["quantity"])
        remaining = inv_item.quantity

    effect_summary = ", ".join(effects) if effects else "Vitality restored"
    level_note = f" Level Up! Reached Lv. {player.level}!" if levels_gained else ""
    return {
        "inventory_id": inventory_id,
        "remaining_quantity": remaining,
        "removed": removed,
        "message": f"Used {item.name}: {effect_summary}.{level_note}",
        "bonus_exp": bonus_exp,
        "leveled_up": bool(levels_gained),
        "new_level": player.level,
        "hp": player.hp,
        "current_hp": player.effective_current_hp,
        "mana": player.mana,
        "active_buffs": _serialize_active_buffs(player),
    }


@api.get("/chronicles", response=ChroniclesPageSchema, tags=["Chronicles"])
def list_chronicles(
    request,
    region: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    page_size: int = 6,
):
    """Return paginated and filterable adventure chronicles grouped by world region."""
    base_qs = DailyStory.objects.filter(player__user=request.user)

    raw_regions = (
        base_qs.values("world_region")
        .annotate(count=Count("id"))
        .order_by("-count", "world_region")
    )
    regions = [
        {"region": row["world_region"] or "Unknown Realm", "count": row["count"]}
        for row in raw_regions
    ]

    qs = base_qs
    if region and region.strip():
        clean_region = region.strip()
        if clean_region == "Unknown Realm":
            qs = qs.filter(Q(world_region__isnull=True) | Q(world_region=""))
        else:
            qs = qs.filter(world_region=clean_region)

    if search and search.strip():
        term = search.strip()
        qs = qs.filter(
            Q(memory_summary__icontains=term)
            | Q(content__icontains=term)
            | Q(found_item_name__icontains=term)
            | Q(location_name__icontains=term)
        )

    qs = qs.order_by("-date", "-id")
    total_stories = qs.count()
    safe_size = max(1, min(page_size, 24))
    total_pages = max(1, math.ceil(total_stories / safe_size))
    safe_page = max(1, min(page, total_pages))

    offset = (safe_page - 1) * safe_size
    page_stories = list(qs[offset : offset + safe_size])

    arcs: dict[str, dict] = {}
    for story in page_stories:
        reg = story.world_region or "Unknown Realm"
        if reg not in arcs:
            arcs[reg] = {
                "region": reg,
                "location": story.location_name or "Uncharted Lands",
                "stories": [],
            }
        arcs[reg]["stories"].append(story)

    return {
        "total_stories": total_stories,
        "page": safe_page,
        "page_size": safe_size,
        "total_pages": total_pages,
        "regions": regions,
        "arcs": list(arcs.values()),
    }


@api.post("/chronicles/{story_id}/regenerate-image", response=RegenerateImageOutSchema, tags=["Chronicles"])
def api_regenerate_story_image(request, story_id: int):
    """Re-roll or recover the illustration for a specific chronicle chapter."""
    _enforce_rate_limit(request, "regen_image", limit=10, window_seconds=300)
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    story = get_object_or_404(DailyStory, id=story_id, player=player)
    new_url = regenerate_story_image(story)
    if not new_url:
        raise HttpError(502, "Scene generation timed out or was rate-limited. Please try again shortly.")
    return {
        "story_id": story.id,
        "image_url": new_url,
        "message": "Chronicle scene painted and saved!",
    }


@api.get("/profile", response=ProfileOutSchema, tags=["Profile"])
def get_profile(request):
    """Return editable hero profile and narrative DNA."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    return {
        "username": request.user.username,
        "email": request.user.email,
        "character_class": player.character_class,
        "avatar_emoji": player.avatar_emoji or "🧙‍♂️",
        "daily_step_goal": player.daily_step_goal or 10000,
        "visual_description": player.visual_description,
        "ai_seed": player.ai_seed,
        "world_region": player.world_region,
        "current_location": player.current_location,
        "level": player.level,
        "exp": player.exp,
        "google_fit_connected": bool(player.google_refresh_token),
        "available_classes": HERO_CLASSES,
        "available_avatars": HERO_AVATARS,
    }


@api.patch("/profile", response=ProfileOutSchema, tags=["Profile"])
def update_profile(request, payload: ProfileUpdateSchema):
    """Update player customization, daily step goal, visual description, and AI seed."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    update_fields = []
    if payload.character_class is not None:
        chosen_class = payload.character_class.strip()
        if chosen_class not in HERO_CLASSES:
            raise HttpError(400, "Invalid character class selection.")
        player.character_class = chosen_class
        update_fields.append("character_class")
    if payload.avatar_emoji is not None:
        chosen_avatar = payload.avatar_emoji.strip()
        if chosen_avatar not in HERO_AVATARS:
            raise HttpError(400, "Invalid hero avatar selection.")
        player.avatar_emoji = chosen_avatar
        update_fields.append("avatar_emoji")
    if payload.daily_step_goal is not None:
        if payload.daily_step_goal < 1000 or payload.daily_step_goal > 50000:
            raise HttpError(400, "Daily step goal must be between 1,000 and 50,000.")
        player.daily_step_goal = payload.daily_step_goal
        update_fields.append("daily_step_goal")
    if payload.visual_description is not None:
        player.visual_description = payload.visual_description.strip()
        update_fields.append("visual_description")
    if payload.ai_seed is not None:
        player.ai_seed = payload.ai_seed
        update_fields.append("ai_seed")
    if update_fields:
        player.save(update_fields=update_fields)
    return get_profile(request)


@api.post("/sync", response=SyncOutSchema, tags=["Fit"])
def api_sync_google_fit(request):
    """Sync today's Google Fit step snapshot for the authenticated hero."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    if not player.google_refresh_token:
        return {
            "synced": False,
            "message": "Google Fit is not linked yet.",
            "needs_oauth": True,
        }
    creds_dict = {
        "token": player.google_access_token,
        "refresh_token": player.google_refresh_token,
        "token_uri": "https://oauth2.googleapis.com/token",
        "client_id": os.getenv("GOOGLE_CLIENT_ID"),
        "client_secret": os.getenv("GOOGLE_CLIENT_SECRET"),
    }
    try:
        real_steps, updated_creds = FitService.get_steps(creds_dict)
    except Exception as e:
        if "invalid_grant" in str(e):
            player.google_access_token = None
            player.google_refresh_token = None
            player.save(update_fields=["google_access_token", "google_refresh_token"])
        raise HttpError(502, f"Connection to Google Fit lost ({str(e)}). Please re-link your account.")
    if updated_creds:
        updated = False
        if updated_creds.get("token") != player.google_access_token:
            player.google_access_token = updated_creds["token"]
            updated = True
        if updated_creds.get("refresh_token") and updated_creds.get("refresh_token") != player.google_refresh_token:
            player.google_refresh_token = updated_creds["refresh_token"]
            updated = True
        if updated:
            player.save(update_fields=["google_access_token", "google_refresh_token"])
    step_log, _ = DailyStepLog.objects.get_or_create(
        user=request.user,
        date=date.today(),
        defaults={"steps": real_steps, "is_processed": False},
    )
    if not step_log.is_processed:
        step_log.steps = real_steps
        step_log.save()
        return {
            "synced": True,
            "steps": real_steps,
            "message": f"Synced {real_steps} steps! The cron will process your rewards at midnight. ⚔️",
            "needs_oauth": False,
        }
    return {
        "synced": True,
        "steps": step_log.steps,
        "message": "Today's deeds are already written in the stars.",
        "needs_oauth": False,
    }


@api.post("/unsync", response=SyncOutSchema, tags=["Fit"])
def api_unsync_google_fit(request):
    """Disconnect Google Fit tokens for the authenticated hero."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    player.google_access_token = None
    player.google_refresh_token = None
    player.save(update_fields=["google_access_token", "google_refresh_token"])
    return {
        "synced": False,
        "message": "Google Fit disconnected successfully. Take a rest, hero!",
        "needs_oauth": False,
    }
