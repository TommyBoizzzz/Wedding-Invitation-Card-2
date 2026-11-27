export interface WishRecord {
  id: number;
  sender_name: string;
  relationship: string;
  message: string;
  hearts: number;
  created_at: string;
}

export interface GuestRecord {
  id: number;
  name: string;
  honorific: string;
  phone: string;
  party_size: number;
  notes: string;
  created_at: string;
}

export const GUEST_HONORIFICS = [
  { label: 'គ្មាន (None)', value: '' },
  { label: 'ឯកឧត្តម', value: 'ឯកឧត្តម' },
  { label: 'លោកជំទាវ', value: 'លោកជំទាវ' },
  { label: 'លោកឧកញ៉ា', value: 'លោកឧកញ៉ា' },
  { label: 'លោក', value: 'លោក' },
  { label: 'លោកស្រី', value: 'លោកស្រី' },
  { label: 'កញ្ញា', value: 'កញ្ញា' },
  { label: 'បង', value: 'បង' },
  { label: 'ប្អូន', value: 'ប្អូន' },
  { label: 'សម្លាញ់', value: 'សម្លាញ់' },
  { label: 'មិត្ត', value: 'មិត្ត' },
] as const;

export function formatGuestName(guest: Pick<GuestRecord, 'name' | 'honorific'>): string {
  return [guest.honorific.trim(), guest.name.trim()].filter(Boolean).join(' ');
}

export interface AdminDatabaseExport {
  wishes: WishRecord[];
  guests: GuestRecord[];
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const WISHES_CACHE_KEY = 'wedding-wishes-cache-v1';
const WISHES_CACHE_TTL_MS = 60_000;
let wishesCache: WishRecord[] | null = null;
let wishesCacheExpiresAt = 0;
let wishesRequest: Promise<WishRecord[]> | null = null;

function readCachedWishes(): WishRecord[] | null {
  if (wishesCache) return wishesCache;
  if (typeof window === 'undefined') return null;

  try {
    const value = window.sessionStorage.getItem(WISHES_CACHE_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return null;
    wishesCache = parsed as WishRecord[];
    if (!wishesCacheExpiresAt) {
      wishesCacheExpiresAt = Date.now() + WISHES_CACHE_TTL_MS;
    }
    return wishesCache;
  } catch {
    return null;
  }
}

function writeCachedWishes(records: WishRecord[]): void {
  wishesCache = records;
  wishesCacheExpiresAt = Date.now() + WISHES_CACHE_TTL_MS;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(WISHES_CACHE_KEY, JSON.stringify(records));
    } catch {
      // Storage can be unavailable in privacy mode; the memory cache still works.
    }
  }
}

function clearCachedWishes(): void {
  wishesCache = null;
  wishesCacheExpiresAt = 0;
  wishesRequest = null;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(WISHES_CACHE_KEY);
    } catch {
      // Storage can be unavailable in privacy mode.
    }
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new ApiError(body?.error || `Request failed (${response.status})`, response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function getCachedWishes(): WishRecord[] | null {
  return readCachedWishes();
}

export async function getWishes(): Promise<WishRecord[]> {
  const cached = readCachedWishes();
  if (cached && Date.now() < wishesCacheExpiresAt) {
    return cached;
  }
  if (wishesRequest) return wishesRequest;

  wishesRequest = request<WishRecord[]>('/api/wishes')
    .then(records => {
      writeCachedWishes(records);
      return records;
    })
    .finally(() => {
      wishesRequest = null;
    });
  return wishesRequest;
}

export async function addWish(params: {
  sender_name: string;
  relationship: string;
  message: string;
}): Promise<boolean> {
  await request('/api/wishes', { method: 'POST', body: JSON.stringify(params) });
  clearCachedWishes();
  return true;
}

export async function incrementWishHearts(id: number): Promise<number> {
  const result = await request<{ hearts: number }>(`/api/wishes/${id}/heart`, { method: 'POST' });
  clearCachedWishes();
  return result.hearts;
}

export async function loginAdmin(pin: string): Promise<void> {
  await request('/api/admin/login', { method: 'POST', body: JSON.stringify({ pin }) });
}

export async function logoutAdmin(): Promise<void> {
  await request('/api/admin/logout', { method: 'POST' });
}

export async function getAdminDatabase(): Promise<AdminDatabaseExport> {
  return request('/api/admin/data');
}

export async function addGuest(params: {
  name: string;
  honorific: string;
  phone: string;
  party_size: number;
  notes: string;
}): Promise<number> {
  const result = await request<{ id: number }>('/api/admin/guests', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return result.id;
}

export async function updateGuest(
  id: number,
  params: { name: string; honorific: string; phone: string; party_size: number; notes: string },
): Promise<void> {
  await request(`/api/admin/guests/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(params),
  });
}

export async function getGuestById(id: number): Promise<{ id: number; name: string; honorific: string }> {
  return request(`/api/guests/${id}`);
}

export async function exportAdminDatabase(): Promise<AdminDatabaseExport> {
  return request('/api/admin/export');
}

export async function importLegacyDatabase(
  data: Pick<AdminDatabaseExport, 'wishes'> & { guests?: GuestRecord[] },
): Promise<void> {
  await request('/api/admin/import', { method: 'POST', body: JSON.stringify(data) });
  clearCachedWishes();
}

export async function deleteAdminRecord(type: 'wishes' | 'guests', id: number): Promise<void> {
  await request(`/api/admin/${type}/${id}`, { method: 'DELETE' });
  if (type === 'wishes') clearCachedWishes();
}

export async function deleteAllAdminData(): Promise<{ wishes: number }> {
  const result = await request<{ deleted: { wishes: number } }>('/api/admin/data', {
    method: 'DELETE',
  });
  clearCachedWishes();
  return result.deleted;
}
