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

const responseCache = new Map<string, unknown>();
const inFlightGets = new Map<string, Promise<unknown>>();

export function getCached<T>(path: string): T | undefined {
  return responseCache.get(path) as T | undefined;
}

export function invalidateCache(...prefixes: string[]): void {
  for (const key of responseCache.keys()) {
    if (prefixes.some((p) => key.startsWith(p))) {
      responseCache.delete(key);
    }
  }
}

export function clearApiCache(): void {
  responseCache.clear();
  inFlightGets.clear();
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  if (method === 'GET' && inFlightGets.has(path)) {
    return inFlightGets.get(path) as Promise<T>;
  }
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
  const exec = (async () => {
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
    const data = (await res.json()) as T;
    if (method === 'GET') {
      responseCache.set(path, data);
    }
    return data;
  })();
  if (method === 'GET') {
    inFlightGets.set(path, exec);
    try {
      return await exec;
    } finally {
      inFlightGets.delete(path);
    }
  }
  return exec;
}

export interface ChroniclesQueryParams {
  region?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export function buildChroniclesPath(params: ChroniclesQueryParams = {}): string {
  const query = new URLSearchParams();
  if (params.region) query.set('region', params.region);
  if (params.search) query.set('search', params.search);
  if (params.page) query.set('page', String(params.page));
  if (params.pageSize) query.set('page_size', String(params.pageSize));
  const qs = query.toString();
  return `/api/chronicles${qs ? `?${qs}` : ''}`;
}

export const apiClient = {
  getAuthMe: () => request<AuthStatus>('/api/auth/me'),
  login: async (username: string, password: string) => {
    clearApiCache();
    return request<AuthStatus>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  register: async (username: string, password: string, password_confirm: string, website = '') => {
    clearApiCache();
    return request<AuthStatus>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, password_confirm, website }),
    });
  },
  logout: async () => {
    clearApiCache();
    return request<AuthStatus>('/api/auth/logout', { method: 'POST' });
  },
  getDashboard: () => request<DashboardData>('/api/dashboard'),
  scoutMission: async () => {
    const res = await request<DailyMission>('/api/missions/scout', { method: 'POST' });
    invalidateCache('/api/dashboard');
    return res;
  },
  getAchievements: (category?: string) =>
    request<AchievementsData>(
      `/api/achievements${category && category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : ''}`
    ),
  getAnalytics: (days: 7 | 14 | 30 = 14) =>
    request<StepAnalyticsData>(`/api/analytics?days=${days}`),
  getInventory: () => request<InventoryItem[]>('/api/inventory'),
  toggleEquip: async (inventoryId: number) => {
    const res = await request<ToggleEquipResult>(`/api/inventory/${inventoryId}/toggle-equip`, {
      method: 'POST',
    });
    invalidateCache('/api/dashboard', '/api/inventory', '/api/achievements');
    return res;
  },
  useConsumable: async (inventoryId: number) => {
    const res = await request<UseConsumableResult>(`/api/inventory/${inventoryId}/use`, {
      method: 'POST',
    });
    invalidateCache('/api/dashboard', '/api/inventory', '/api/achievements');
    return res;
  },
  getChronicles: (params: ChroniclesQueryParams = {}) =>
    request<ChroniclesPageData>(buildChroniclesPath(params)),
  regenerateStoryImage: async (storyId: number) => {
    const res = await request<RegenerateImageResult>(`/api/chronicles/${storyId}/regenerate-image`, {
      method: 'POST',
    });
    invalidateCache('/api/chronicles');
    return res;
  },
  getProfile: () => request<ProfileData>('/api/profile'),
  updateProfile: async (payload: ProfileUpdatePayload) => {
    const res = await request<ProfileData>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    invalidateCache('/api/dashboard', '/api/profile', '/api/analytics');
    return res;
  },
  syncFit: async () => {
    const res = await request<SyncResult>('/api/sync', { method: 'POST' });
    invalidateCache('/api/dashboard', '/api/analytics');
    return res;
  },
  unsyncFit: async () => {
    const res = await request<SyncResult>('/api/unsync', { method: 'POST' });
    invalidateCache('/api/dashboard', '/api/analytics');
    return res;
  },
};
