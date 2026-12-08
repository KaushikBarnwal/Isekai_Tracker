import type {
  AchievementsData,
  AuthStatus,
  ChroniclesPageData,
  DailyMission,
  DashboardData,
  InventoryItem,
  ProfileData,
  ProfileUpdatePayload,
  RegenerateImageResult,
  StepAnalyticsData,
  SyncResult,
  ToggleEquipResult,
  UseConsumableResult,
} from '../types/api';

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrfToken = getCookie('csrftoken');
    if (csrfToken) {
      headers.set('X-CSRFToken', csrfToken);
    }
  }
  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      detail = errData.detail || errData.message || detail;
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

export interface ChroniclesQueryParams {
  region?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export const apiClient = {
  getAuthMe: () => request<AuthStatus>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<AuthStatus>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (username: string, password: string, password_confirm: string, website = '') =>
    request<AuthStatus>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, password_confirm, website }),
    }),
  logout: () => request<AuthStatus>('/api/auth/logout', { method: 'POST' }),
  getDashboard: () => request<DashboardData>('/api/dashboard'),
  scoutMission: () => request<DailyMission>('/api/missions/scout', { method: 'POST' }),
  getAchievements: (category?: string) =>
    request<AchievementsData>(
      `/api/achievements${category && category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : ''}`
    ),
  getAnalytics: (days: 7 | 14 | 30 = 14) =>
    request<StepAnalyticsData>(`/api/analytics?days=${days}`),
  getInventory: () => request<InventoryItem[]>('/api/inventory'),
  toggleEquip: (inventoryId: number) =>
    request<ToggleEquipResult>(`/api/inventory/${inventoryId}/toggle-equip`, {
      method: 'POST',
    }),
  useConsumable: (inventoryId: number) =>
    request<UseConsumableResult>(`/api/inventory/${inventoryId}/use`, {
      method: 'POST',
    }),
  getChronicles: (params: ChroniclesQueryParams = {}) => {
    const query = new URLSearchParams();
    if (params.region) query.set('region', params.region);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.pageSize) query.set('page_size', String(params.pageSize));
    const qs = query.toString();
    return request<ChroniclesPageData>(`/api/chronicles${qs ? `?${qs}` : ''}`);
  },
  regenerateStoryImage: (storyId: number) =>
    request<RegenerateImageResult>(`/api/chronicles/${storyId}/regenerate-image`, {
      method: 'POST',
    }),
  getProfile: () => request<ProfileData>('/api/profile'),
  updateProfile: (payload: ProfileUpdatePayload) =>
    request<ProfileData>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  syncFit: () => request<SyncResult>('/api/sync', { method: 'POST' }),
  unsyncFit: () => request<SyncResult>('/api/unsync', { method: 'POST' }),
};
