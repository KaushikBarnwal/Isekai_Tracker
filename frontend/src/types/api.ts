export interface AuthStatus {
  authenticated: boolean;
  username: string | null;
}

export type ItemType = 'WEAPON' | 'ARMOR' | 'CONSUMABLE' | 'ARTIFACT';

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

export interface PlayerStats {
  username: string;
  email: string;
  level: number;
  exp: number;
  exp_to_next_level: number;
  exp_progress_percentage: number;
  hp: number;
  mana: number;
  character_class: string;
  current_location: string;
  world_region: string;
  google_fit_connected: boolean;
  current_streak: number;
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
}

export interface ToggleEquipResult {
  inventory_id: number;
  is_equipped: boolean;
  hp: number;
  mana: number;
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

export interface ProfileData {
  username: string;
  email: string;
  character_class: string;
  visual_description: string;
  ai_seed: number;
  world_region: string;
  current_location: string;
  level: number;
  exp: number;
  google_fit_connected: boolean;
}

export interface ProfileUpdatePayload {
  visual_description?: string;
  ai_seed?: number;
}

export interface SyncResult {
  synced: boolean;
  steps: number | null;
  message: string;
  needs_oauth: boolean;
}
