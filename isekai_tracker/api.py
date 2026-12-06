from datetime import date
from typing import Optional
from django.shortcuts import get_object_or_404
from ninja import NinjaAPI, Schema
from ninja.security import SessionAuth
from players.models import PlayerProfile, InventoryItem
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


@api.get("/health", auth=None, tags=["System"])
def health_check(request):
    """Public health check endpoint."""
    return {"status": "ok"}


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
    today_log = DailyStepLog.objects.filter(user=request.user, date=date.today()).first()
    today_steps = today_log.steps if today_log else 0
    step_goal = 10000
    step_progress_percentage = min((today_steps / step_goal) * 100, 100)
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
        },
        "today_steps": today_steps,
        "step_goal": step_goal,
        "step_progress_percentage": step_progress_percentage,
        "equipment": equipment,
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
