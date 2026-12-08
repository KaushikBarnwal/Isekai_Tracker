from django.contrib import admin
from .models import DailyMission, DailyStepLog

# Register your models here.
@admin.register(DailyStepLog)
class DailyStepLogAdmin(admin.ModelAdmin):
    list_display = ('user', 'date', 'steps', 'is_processed')
    list_filter = ('is_processed', 'date')

@admin.register(DailyMission)
class DailyMissionAdmin(admin.ModelAdmin):
    list_display = ('player', 'date', 'tier', 'enemy_name', 'target_steps', 'status', 'email_sent')
    list_filter = ('status', 'tier', 'date')
    search_fields = ('player__user__username', 'enemy_name')