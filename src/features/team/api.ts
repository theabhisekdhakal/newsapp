import { apiFetch } from '@/api/client';
import type { TeamMember } from './types';

/** GET /team/ — Editor-in-Chief first, then by seniority. Not paginated. */
export function getTeam(signal?: AbortSignal): Promise<TeamMember[]> {
  return apiFetch('/team/', { editioned: true, signal });
}

export function getTeamMember(id: number, signal?: AbortSignal): Promise<TeamMember> {
  return apiFetch(`/team/${id}/`, { editioned: true, signal });
}
