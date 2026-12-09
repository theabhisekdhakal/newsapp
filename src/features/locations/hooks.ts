import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import type { SavedWard } from '@/stores/preferences.store';
import { getReaderPlaceSnapshot, requestPreciseLocation, subscribeReaderPlace } from './place';
import * as sources from './sources';

/** Geography is near-static: cache for a day, keep for a week. Reads come from the offline
 * tree in SQLite once it has synced, the live API before that (see sources.ts). */
const LONG = { staleTime: 24 * 60 * 60_000, gcTime: 7 * 24 * 60 * 60_000 } as const;

export const locationKeys = {
  provinces: () => ['locations', 'provinces'] as const,
  districts: (province: number | 'all') => ['locations', 'districts', province] as const,
  municipalities: (district: number) => ['locations', 'municipalities', district] as const,
  wards: (municipality: number) => ['locations', 'wards', municipality] as const,
};

export function useProvinces() {
  return useQuery({ queryKey: locationKeys.provinces(), queryFn: ({ signal }) => sources.loadProvinces(signal), ...LONG });
}

export function useDistricts(province: number | null) {
  return useQuery({
    queryKey: locationKeys.districts(province ?? 0),
    queryFn: ({ signal }) => sources.loadDistricts(province ?? undefined, signal),
    enabled: province != null,
    ...LONG,
  });
}

export function useMunicipalities(district: number | null) {
  return useQuery({
    queryKey: locationKeys.municipalities(district ?? 0),
    queryFn: ({ signal }) => sources.loadMunicipalities(district as number, signal),
    enabled: district != null,
    ...LONG,
  });
}

export function useWards(municipality: number | null) {
  return useQuery({
    queryKey: locationKeys.wards(municipality ?? 0),
    queryFn: ({ signal }) => sources.loadWards(municipality as number, signal),
    enabled: municipality != null,
    ...LONG,
  });
}

/** A ward id with its names (e.g. an article's ward in the newsroom editor). */
export function useResolvedWard(wardId: number | null) {
  return useQuery({
    queryKey: ['locations', 'ward-chain', wardId ?? 0],
    queryFn: () => resolveWard(wardId as number),
    enabled: wardId != null,
    ...LONG,
  });
}

/** Walks a ward id up its chain — used after login when the server has a saved ward. */
export async function resolveWard(wardId: number): Promise<SavedWard> {
  const { ward, municipality, district, province } = await sources.loadWardChain(wardId);
  const named = (x: { id: number; name: string; name_np: string }) => ({ id: x.id, name: x.name, name_np: x.name_np });
  return {
    id: ward.id,
    wardNumber: ward.ward_number,
    municipality: named(municipality),
    district: named(district),
    province: named(province),
  };
}

/**
 * Live reader place (IP guess straight away, upgraded to GPS when granted) + Open-Meteo
 * weather, matching the web's `useReaderPlace()`.
 */
export function useReaderPlace() {
  const snap = useSyncExternalStore(subscribeReaderPlace, getReaderPlaceSnapshot, getReaderPlaceSnapshot);
  return { ...snap, requestPreciseLocation };
}
