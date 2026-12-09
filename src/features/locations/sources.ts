import * as api from './api';
import * as repo from './repo';
import type { District, Municipality, Province, Ward } from './types';

/**
 * Location reads, local first: the SQLite copy of the tree when it has been synced, the live
 * API otherwise (first launch, or the companion API was unreachable). Same shapes either way.
 */
async function localFirst<T>(local: () => Promise<T | null>, remote: () => Promise<T>): Promise<T> {
  try {
    const rows = await local();
    if (rows !== null) return rows;
  } catch {
    // A local read failing is not the reader's problem — use the network.
  }
  return remote();
}

export const loadProvinces = (signal?: AbortSignal): Promise<Province[]> =>
  localFirst(repo.localProvinces, () => api.listProvinces(signal));

export const loadDistricts = (province?: number, signal?: AbortSignal): Promise<District[]> =>
  localFirst(() => repo.localDistricts(province), () => api.listDistricts(province, signal));

export const loadMunicipalities = (district: number, signal?: AbortSignal): Promise<Municipality[]> =>
  localFirst(() => repo.localMunicipalities(district), () => api.listMunicipalities(district, signal));

export const loadWards = (municipality: number, signal?: AbortSignal): Promise<Ward[]> =>
  localFirst(() => repo.localWards(municipality), () => api.listWards(municipality, signal));

/** A ward with its municipality, district and province: one local lookup, or four API calls. */
export const loadWardChain = (wardId: number) =>
  localFirst(
    () => repo.localWardChain(wardId),
    async () => {
      const ward = await api.getWard(wardId);
      const municipality = await api.getMunicipality(ward.municipality);
      const district = await api.getDistrict(municipality.district);
      const province = await api.getProvince(district.province);
      return { ward, municipality, district, province };
    },
  );
