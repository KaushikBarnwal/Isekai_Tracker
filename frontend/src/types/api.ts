export interface AuthStatus {
  authenticated: boolean;
  username: string | null;
}

export type ItemType = 'WEAPON' | 'ARMOR' | 'CONSUMABLE' | 'ARTIFACT' | 'ACCESSORY';

export interface Item {
  id: number;
  name: string;
  description: string;
  item_type: ItemType | string;
  rarity: string;
  hp_bonus: number;
  mana_bonus: number;
  exp_multiplier: number;
  image_url: string | null;
}

export interface InventoryItem {
  id: number;
  quantity: number;
  is_equipped: boolean;
  item: Item;
}

export interface ActiveBuffs {
  exp_multiplier: number;
  exp_buff_until: string | null;
  vitality_hp_bonus: number;
  vitality_mana_bonus: number;
  vitality_buff_until: string | null;
}

export interface PlayerStats {
  username: string;
  email: string;
  level: number;
  exp: number;
  exp_to_next_level: number;
  exp_progress_percentage: number;
  hp: number;
  current_hp: number;
  mana: number;
  character_class: string;
  avatar_emoji: string;
  current_location: string;
  world_region: string;
  google_fit_connected: boolean;
  current_streak: number;
  active_buffs: ActiveBuffs;
}

export interface DailyStepPoint {
  date: string;
  label: string;
  steps: number;
  goal_met: boolean;
}

export interface StepAnalyticsData {
  days: number;
  step_goal: number;
  current_streak: number;
  longest_streak: number;
  total_steps: number;
  period_average: number;
  goal_days_in_period: number;
  history: DailyStepPoint[];
}

export interface AchievementBadge {
  slug: string;
  title: string;
  description: string;
  category: 'STREAK' | 'LOOT' | 'STEPS' | 'EXPLORATION' | string;
  rarity: string;
  icon: string;
  reward_exp: number;
  unlocked: boolean;
  unlocked_at: string | null;
  progress: number;
  target: number;
  progress_percentage: number;
}

export interface AchievementsData {
  unlocked_count: number;
  total_count: number;
  newly_unlocked: AchievementBadge[];
  badges: AchievementBadge[];
}

export interface DailyMission {
  id: number;
  date: string;
  enemy_name: string;
  tier: 'SCOUT' | 'ELITE' | 'BOSS' | 'PEACEFUL' | string;
  target_steps: number;
  reward_exp: number;
  hp_penalty: number;
  status: 'ACTIVE' | 'VICTORY' | 'DEFEATED' | 'PEACEFUL' | string;
  progress_percentage: number;
}

export interface DashboardData {
  player: PlayerStats;
  today_steps: number;
  step_goal: number;
  step_progress_percentage: number;
  equipment: {
    weapon: InventoryItem | null;
    armor: InventoryItem | null;
    artifact: InventoryItem | null;
    consumable: InventoryItem | null;
  };
  recent_badges: AchievementBadge[];
  unlocked_badges_count: number;
  total_badges_count: number;
  newly_unlocked_badges: AchievementBadge[];
  today_mission: DailyMission | null;
}

export interface ToggleEquipResult {
  inventory_id: number;
  is_equipped: boolean;
  hp: number;
  mana: number;
}

export interface UseConsumableResult {
  inventory_id: number;
  remaining_quantity: number;
  removed: boolean;
  message: string;
  bonus_exp: number;
  leveled_up: boolean;
  new_level: number;
  hp: number;
  current_hp: number;
  mana: number;
  active_buffs: ActiveBuffs;
}

export interface DailyStory {
  id: number;
  date: string;
  content: string;
  memory_summary: string;
  image_url: string | null;
  level_at_time: number;
  world_region: string | null;
  location_name: string | null;
  steps_taken: number;
  exp_gained: number;
  found_item_name: string | null;
}

export interface StoryArc {
  region: string;
  location: string;
  stories: DailyStory[];
}

export interface RegionCount {
  region: string;
  count: number;
}

export interface ChroniclesPageData {
  total_stories: number;
  page: number;
  page_size: number;
  total_pages: number;
  regions: RegionCount[];
  arcs: StoryArc[];
}

export interface RegenerateImageResult {
  story_id: number;
  image_url: string;
  message: string;
}

export interface ProfileData {
  username: string;
  email: string;
  character_class: string;
  avatar_emoji: string;
  daily_step_goal: number;
  visual_description: string;
  ai_seed: number;
  world_region: string;
  current_location: string;
  level: number;
  exp: number;
  google_fit_connected: boolean;
  available_classes: string[];
  available_avatars: string[];
}

export interface ProfileUpdatePayload {
  character_class?: string;
  avatar_emoji?: string;
  daily_step_goal?: number;
  visual_description?: string;
  ai_seed?: number;
}

export interface SyncResult {
  synced: boolean;
  steps: number | null;
  message: string;
  needs_oauth: boolean;
}
