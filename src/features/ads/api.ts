import { apiFetch } from '@/api/client';
import type { Paginated } from '@/types/api';

export type AdSlotName = 'home_top' | 'home_side' | 'article_inline' | 'article_bottom';

/** AdvertisementSerializer (public fields the app uses). */
export interface Advertisement {
  id: number;
  slot: AdSlotName;
  image: string;
  /** Display size chosen by the superadmin; both null = the slot's default box. */
  width: number | null;
  height: number | null;
  link_url: string;
  advertiser: string;
}

/** Live ads for a slot — the server filters by active flag and date window. */
export async function getAds(slot: AdSlotName, signal?: AbortSignal): Promise<Advertisement[]> {
  const page = await apiFetch<Paginated<Advertisement>>('/ads/', { editioned: true, query: { slot }, signal });
  return page.results;
}

export function trackAdClick(id: number): Promise<unknown> {
  return apiFetch(`/ads/${id}/click/`, { method: 'POST' });
}
