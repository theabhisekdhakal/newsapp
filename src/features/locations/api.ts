import { apiFetch } from '@/api/client';
import { LOCATION_PAGE_SIZE } from '@/config/constants';
import type { Paginated } from '@/types/api';
import type { District, LocationTree, Municipality, Province, Ward } from './types';

/** Follows `next` until every row is in — each list feeds a picker that must show all of them. */
async function listAll<T>(path: string, query: Record<string, number | undefined>, signal?: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const res = await apiFetch<Paginated<T>>(path, { query: { ...query, page, page_size: LOCATION_PAGE_SIZE }, signal });
    rows.push(...res.results);
    if (!res.next) return rows;
  }
}

export const listProvinces = (signal?: AbortSignal) => listAll<Province>('/locations/provinces/', {}, signal);
export const listDistricts = (province?: number, signal?: AbortSignal) =>
  listAll<District>('/locations/districts/', { province }, signal);
export const listMunicipalities = (district: number, signal?: AbortSignal) =>
  listAll<Municipality>('/locations/municipalities/', { district }, signal);
export const listWards = (municipality: number, signal?: AbortSignal) =>
  listAll<Ward>('/locations/wards/', { municipality }, signal);

export const getWard = (id: number) => apiFetch<Ward>(`/locations/wards/${id}/`);
export const getMunicipality = (id: number) => apiFetch<Municipality>(`/locations/municipalities/${id}/`);
export const getDistrict = (id: number) => apiFetch<District>(`/locations/districts/${id}/`);
export const getProvince = (id: number) => apiFetch<Province>(`/locations/provinces/${id}/`);

/** The whole hierarchy in one response, from the companion API (one call instead of ~80).
 * For the offline location sync (roadmap Phase 1 item 12). */
export const getLocationTree = (signal?: AbortSignal) =>
  apiFetch<LocationTree>('/locations/tree/', { service: 'mobile', signal });
