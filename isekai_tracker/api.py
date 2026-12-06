from datetime import date, timedelta
import os
from typing import Optional
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import UserCreationForm
from django.core.cache import cache
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils.timezone import localdate
from ninja import NinjaAPI, Schema
from ninja.errors import HttpError
from ninja.security import SessionAuth
from players.models import PlayerProfile, InventoryItem
from tracker.fit_service import FitService
from tracker.models import DailyStepLog
from quests.models import DailyStory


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


class PlayerStatsSchema(Schema):
    username: str
    email: str
    level: int
    exp: int
    exp_to_next_level: int
    exp_progress_percentage: float
    hp: int
    mana: int
    character_class: str
    current_location: str
    world_region: str
    google_fit_connected: bool
    current_streak: int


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


def _compute_streak_summary(user, step_goal: int = 10000):
    """Compute current streak, longest streak, and lifetime total steps for a user."""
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


class DashboardSchema(Schema):
    player: PlayerStatsSchema
    today_steps: int
    step_goal: int
    step_progress_percentage: float
    equipment: dict[str, Optional[InventoryItemSchema]]


class ToggleEquipOutSchema(Schema):
    inventory_id: int
    is_equipped: bool
    hp: int
    mana: int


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
    visual_description: str
    ai_seed: int
    world_region: str
    current_location: str
    level: int
    exp: int
    google_fit_connected: bool


class ProfileUpdateSchema(Schema):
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
    """Authenticate a user via Django session."""
    _enforce_rate_limit(request, "login", limit=12, window_seconds=300)
    user = authenticate(request, username=payload.username, password=payload.password)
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
    equipped_qs = InventoryItem.objects.filter(
        player=player,
        is_equipped=True,
    ).select_related("item")
    equipment = {
        "weapon": equipped_qs.filter(item__item_type="WEAPON").first(),
        "armor": equipped_qs.filter(item__item_type="ARMOR").first(),
        "artifact": equipped_qs.filter(item__item_type="ARTIFACT").first(),
        "consumable": equipped_qs.filter(item__item_type="CONSUMABLE").first(),
    }
    today = localdate()
    today_log = DailyStepLog.objects.filter(user=request.user, date=today).first()
    today_steps = today_log.steps if today_log else 0
    step_goal = 10000
    step_progress_percentage = min((today_steps / step_goal) * 100, 100)
    current_streak, _, _, _ = _compute_streak_summary(request.user, step_goal=step_goal)
    return {
        "player": {
            "username": request.user.username,
            "email": request.user.email,
            "level": player.level,
            "exp": player.exp,
            "exp_to_next_level": player.exp_to_next_level,
            "exp_progress_percentage": player.exp_progress_percentage,
            "hp": player.hp,
            "mana": player.mana,
            "character_class": player.character_class,
            "current_location": player.current_location,
            "world_region": player.world_region,
            "google_fit_connected": bool(player.google_refresh_token),
            "current_streak": current_streak,
        },
        "today_steps": today_steps,
        "step_goal": step_goal,
        "step_progress_percentage": step_progress_percentage,
        "equipment": equipment,
    }


@api.get("/analytics", response=StepAnalyticsSchema, tags=["Analytics"])
def get_analytics(request, days: int = 14):
    """Return streak metrics and daily step chart history for the last 7, 14, or 30 days."""
    allowed_days = days if days in (7, 14, 30) else 14
    step_goal = 10000
    current_streak, longest_streak, total_steps, steps_by_date = _compute_streak_summary(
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


@api.get("/chronicles", response=list[StoryArcSchema], tags=["Chronicles"])
def list_chronicles(request):
    """Return the player's adventure log grouped by world region (newest first)."""
    stories = DailyStory.objects.filter(player__user=request.user).order_by("date")
    arcs: dict[str, dict] = {}
    for story in stories:
        region = story.world_region or "Unknown Realm"
        if region not in arcs:
            arcs[region] = {
                "region": region,
                "location": story.location_name or "Uncharted Lands",
                "stories": [],
            }
        arcs[region]["stories"].append(story)
    return list(reversed(list(arcs.values())))


@api.get("/profile", response=ProfileOutSchema, tags=["Profile"])
def get_profile(request):
    """Return editable hero profile and narrative DNA."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    return {
        "username": request.user.username,
        "email": request.user.email,
        "character_class": player.character_class,
        "visual_description": player.visual_description,
        "ai_seed": player.ai_seed,
        "world_region": player.world_region,
        "current_location": player.current_location,
        "level": player.level,
        "exp": player.exp,
        "google_fit_connected": bool(player.google_refresh_token),
    }


@api.patch("/profile", response=ProfileOutSchema, tags=["Profile"])
def update_profile(request, payload: ProfileUpdateSchema):
    """Update player visual description and AI seed."""
    player, _ = PlayerProfile.objects.get_or_create(user=request.user)
    update_fields = []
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
