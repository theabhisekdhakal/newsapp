import { useQuery } from '@tanstack/react-query';
import type { Edition } from '@/lib/edition';
import { useEdition } from '@/stores/preferences.store';
import * as api from './api';

export const teamKeys = {
  list: (e: Edition) => [e, 'team'] as const,
  member: (e: Edition, id: number) => [e, 'team', id] as const,
};

export function useTeam() {
  const edition = useEdition();
  return useQuery({ queryKey: teamKeys.list(edition), queryFn: ({ signal }) => api.getTeam(signal), staleTime: 60 * 60_000 });
}

export function useTeamMember(id: number) {
  const edition = useEdition();
  return useQuery({
    queryKey: teamKeys.member(edition, id),
    queryFn: ({ signal }) => api.getTeamMember(id, signal),
    enabled: id > 0,
    staleTime: 60 * 60_000,
  });
}
