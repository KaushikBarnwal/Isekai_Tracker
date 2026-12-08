# import math
from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from .fields import EncryptedTextField

# Create your models here.
class PlayerProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    # Stats
    level = models.PositiveIntegerField(default=1)
    exp = models.PositiveIntegerField(default=0)
    base_hp = models.PositiveIntegerField(default=100)
    current_hp = models.PositiveIntegerField(null=True, blank=True)
    base_mana = models.PositiveIntegerField(default=20)
    character_class = models.CharField(max_length=100, default="Novice")
    # OAuth Fields
    google_access_token = EncryptedTextField(null=True, blank=True)
    google_refresh_token = EncryptedTextField(null=True, blank=True)
    # Narrative & Visual DNA
    current_location = models.CharField(
        max_length=255, 
        default="The Humble Village of Starting"
    )
    visual_description = models.TextField(
        default="Male Isekai protagonist, messy black hair, sharp blue eyes, athletic build"
    )
    world_region = models.CharField(
        max_length=100,
        default="Greenleaf Kingdom"
    )
    ai_seed = models.IntegerField(default=42)
    daily_step_goal = models.PositiveIntegerField(default=10000)
    avatar_emoji = models.CharField(max_length=16, default="🧙‍♂️")
    # Temporary Consumable Buffs (24h duration)
    exp_multiplier_buff = models.FloatField(default=1.0)
    exp_multiplier_buff_until = models.DateTimeField(null=True, blank=True)
    vitality_buff_hp = models.PositiveIntegerField(default=0)
    vitality_buff_mana = models.PositiveIntegerField(default=0)
    vitality_buff_until = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.user.username} - Level {self.level} {self.character_class} ({self.current_location}, {self.world_region})"

    @property
    def active_exp_multiplier_buff(self):
        if self.exp_multiplier_buff_until and self.exp_multiplier_buff_until > timezone.now():
            return max(self.exp_multiplier_buff, 1.0)
        return 1.0

    @property
    def has_active_vitality_buff(self):
        return bool(self.vitality_buff_until and self.vitality_buff_until > timezone.now())

    @property
    def hp(self):
        equipped = self.inventory.filter(is_equipped=True).select_related('item')
        bonus = sum(inv.item.hp_bonus for inv in equipped)
        buff = self.vitality_buff_hp if self.has_active_vitality_buff else 0
        return self.base_hp + bonus + buff

    @property
    def mana(self):
        equipped = self.inventory.filter(is_equipped=True).select_related('item')
        bonus = sum(inv.item.mana_bonus for inv in equipped)
        buff = self.vitality_buff_mana if self.has_active_vitality_buff else 0
        return self.base_mana + bonus + buff

    @property
    def effective_current_hp(self):
        max_hp = self.hp
        if self.current_hp is None:
            return max_hp
        return min(self.current_hp, max_hp)

    def heal_hp(self, amount: int):
        if amount <= 0:
            return
        self.current_hp = min(self.hp, self.effective_current_hp + amount)

    def take_damage(self, amount: int):
        if amount <= 0:
            return
        self.current_hp = max(1, self.effective_current_hp - amount)

    @property
    def exp_to_next_level(self):
        import math
        from tracker.constants import BASE_XP_REQ, LEVEL_EXPONENT
        return math.floor(BASE_XP_REQ * (self.level ** LEVEL_EXPONENT))

    @property
    def exp_progress_percentage(self):
        req = self.exp_to_next_level
        if req == 0: return 100
        perc = (self.exp / req) * 100
        return min(max(perc, 0), 100)

class Item(models.Model):
    ITEM_TYPES = [
        ('WEAPON', 'Weapon'),
        ('ARMOR', 'Armor'),
        ('CONSUMABLE', 'Consumable'),
        ('ARTIFACT', 'Artifact'),
    ]
    name = models.CharField(max_length=100)
    description = models.TextField()
    item_type = models.CharField(max_length=20, choices=ITEM_TYPES)
    rarity = models.CharField(max_length=20, default="Common")
    # Stat Boosts
    hp_bonus = models.IntegerField(default=0)
    mana_bonus = models.IntegerField(default=0)
    exp_multiplier = models.FloatField(default=1.0)
    image_url = models.URLField(blank=True, null=True)
    
    def __str__(self):
        return f"{self.name} ({self.rarity})"

class InventoryItem(models.Model):
    player = models.ForeignKey('PlayerProfile', on_delete=models.CASCADE, related_name="inventory")
    item = models.ForeignKey(Item, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField(default=1)
    is_equipped = models.BooleanField(default=False)
    acquired_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.player.user.username}'s {self.item.name} (x{self.quantity})"

class PlayerAchievement(models.Model):
    player = models.ForeignKey('PlayerProfile', on_delete=models.CASCADE, related_name="achievements")
    slug = models.CharField(max_length=64)
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('player', 'slug')
        ordering = ['-unlocked_at']

    def __str__(self):
        return f"{self.player.user.username} unlocked {self.slug}"