import type { ReporterLevel, User } from './types';

/**
 * What the signed-in account may see in the app, read from `/me/` (`role.name` and
 * `reporter_profile.level`). This only decides which screens and buttons to show — the
 * server re-checks every request (backend common/permissions.py), so a hidden button is UX,
 * never security (CLAUDE.md rule 6).
 */
export interface Capabilities {
  role: 'guest' | 'reader' | 'reporter' | 'superadmin';
  reporterLevel: ReporterLevel | null;
  /** Newsroom: own articles, compose, breaking headline (IsReporter / IsReporterOrReadOnly). */
  canWrite: boolean;
  /** Review queue (IsDistrictReporter): district and national reporters, and the superadmin. */
  canReview: boolean;
  /** Publishes directly, moderates comments, manages users and enquiries (IsSuperadmin). */
  isSuperadmin: boolean;
}

/** Mirrors accounts.models.ReporterProfile.REVIEWER_LEVELS. */
const REVIEWER_LEVELS: readonly ReporterLevel[] = ['district', 'national'];

export const GUEST: Capabilities = {
  role: 'guest',
  reporterLevel: null,
  canWrite: false,
  canReview: false,
  isSuperadmin: false,
};

export function capabilitiesOf(user: User | null | undefined): Capabilities {
  if (!user) return GUEST;
  const name = user.role?.name;
  if (name === 'superadmin') {
    return { role: 'superadmin', reporterLevel: null, canWrite: true, canReview: true, isSuperadmin: true };
  }
  if (name === 'reporter') {
    const level = user.reporter_profile?.level ?? 'ward';
    return {
      role: 'reporter',
      reporterLevel: level,
      canWrite: true,
      canReview: REVIEWER_LEVELS.includes(level),
      isSuperadmin: false,
    };
  }
  return { ...GUEST, role: 'reader' };
}
