import { useQuery } from '@tanstack/react-query';
import { useEdition } from '@/stores/preferences.store';
import { getAds, type AdSlotName } from './api';

export function useAds(slot: AdSlotName) {
  const edition = useEdition();
  return useQuery({
    queryKey: [edition, 'ads', slot],
    queryFn: ({ signal }) => getAds(slot, signal),
    staleTime: 5 * 60_000,
    // An ad that fails to load simply isn't shown — never retry noisily.
    retry: false,
  });
}
