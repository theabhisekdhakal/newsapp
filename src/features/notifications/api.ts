import { apiFetch } from '@/api/client';
import type { Paginated } from '@/types/api';
import type { AppNotification } from './types';

/** GET /notifications/ — the signed-in user's own, newest first. */
export function getNotifications(params: { page: number; signal?: AbortSignal }): Promise<Paginated<AppNotification>> {
  return apiFetch('/notifications/', { auth: 'required', signal: params.signal, query: { page: params.page } });
}

/** POST /notifications/{id}/mark_read/ */
export function markRead(id: number): Promise<AppNotification> {
  return apiFetch(`/notifications/${id}/mark_read/`, { method: 'POST', auth: 'required' });
}
