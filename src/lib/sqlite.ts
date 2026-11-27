export interface WishRecord {
  id: number;
  sender_name: string;
  relationship: string;
  message: string;
  hearts: number;
  created_at: string;
}

export interface GiftRecord {
  id: number;
  sender_name: string;
  bank: 'ABA' | 'ACLEDA';
  amount?: number;
  currency: 'USD' | 'KHR';
  wish_message: string;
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
  gifts: GiftRecord[];
  wishes: WishRecord[];
  guests: GuestRecord[];
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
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

export async function getWishes(): Promise<WishRecord[]> {
  return request('/api/wishes');
}

export async function addWish(params: {
  sender_name: string;
  relationship: string;
  message: string;
}): Promise<boolean> {
  await request('/api/wishes', { method: 'POST', body: JSON.stringify(params) });
  return true;
}

export async function incrementWishHearts(id: number): Promise<number> {
  const result = await request<{ hearts: number }>(`/api/wishes/${id}/heart`, { method: 'POST' });
  return result.hearts;
}

export async function addGift(params: {
  sender_name: string;
  bank: 'ABA' | 'ACLEDA';
  amount?: number;
  currency: 'USD' | 'KHR';
  wish_message?: string;
}): Promise<boolean> {
  await request('/api/gifts', { method: 'POST', body: JSON.stringify({
    ...params,
    wish_message: params.wish_message ?? '',
  }) });
  return true;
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
  data: Omit<AdminDatabaseExport, 'guests'> & { guests?: GuestRecord[] },
): Promise<void> {
  await request('/api/admin/import', { method: 'POST', body: JSON.stringify(data) });
}

export async function deleteAdminRecord(type: 'gifts' | 'wishes' | 'guests', id: number): Promise<void> {
  await request(`/api/admin/${type}/${id}`, { method: 'DELETE' });
}

export async function deleteAllAdminData(): Promise<{ gifts: number; wishes: number }> {
  const result = await request<{ deleted: { gifts: number; wishes: number } }>('/api/admin/data', {
    method: 'DELETE',
  });
  return result.deleted;
}
