import { apiFetch } from '@/api/client';
import type { Paginated } from '@/types/api';
import type { Rashifal, RashifalPeriod } from './types';

/** GET /rashifal/?period=&date= — today's 12 readings always exist (the server fills gaps). */
export function getRashifal(params: { period: RashifalPeriod; date: string; signal?: AbortSignal }): Promise<Paginated<Rashifal>> {
  return apiFetch('/rashifal/', {
    signal: params.signal,
    query: { period: params.period, date: params.date, page_size: 12 },
  });
}
