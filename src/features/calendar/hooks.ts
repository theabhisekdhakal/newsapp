import { useQuery } from '@tanstack/react-query';
import { nepalTodayIso } from '@/lib/format';
import * as api from './api';
import type { RashifalPeriod } from './types';

/** Not edition-scoped: every reading carries both languages. Keyed by Nepal's date, not the device's. */
export function useRashifal(period: RashifalPeriod) {
  const date = nepalTodayIso();
  return useQuery({
    queryKey: ['rashifal', period, date],
    queryFn: async ({ signal }) => (await api.getRashifal({ period, date, signal })).results,
    staleTime: 30 * 60_000,
  });
}
