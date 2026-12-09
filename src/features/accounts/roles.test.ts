import { capabilitiesOf, GUEST } from './roles';
import type { ReporterLevel, User } from './types';

function user(role: 'reader' | 'reporter' | 'superadmin' | null, level?: ReporterLevel): User {
  return {
    id: 1,
    email: 'a@b.c',
    username: 'a',
    full_name: '',
    full_name_np: '',
    phone: '',
    avatar: null,
    role: role ? { id: 1, name: role } : null,
    ward: null,
    edition: role === 'superadmin' ? null : 'en',
    is_active: true,
    date_joined: '2026-01-01T00:00:00Z',
    reporter_profile: level ? { bio: '', designation: '', photo: null, social_links: {}, level } : null,
  };
}

describe('capabilitiesOf', () => {
  it('treats a missing user as a guest', () => {
    expect(capabilitiesOf(undefined)).toEqual(GUEST);
  });

  it('gives a reader (or a role-less account) nothing extra', () => {
    expect(capabilitiesOf(user('reader'))).toMatchObject({ role: 'reader', canWrite: false, canReview: false });
    expect(capabilitiesOf(user(null))).toMatchObject({ role: 'reader', canWrite: false });
  });

  it('lets every reporter write but only district/national reporters review', () => {
    expect(capabilitiesOf(user('reporter', 'ward'))).toMatchObject({ canWrite: true, canReview: false });
    expect(capabilitiesOf(user('reporter', 'international'))).toMatchObject({ canWrite: true, canReview: false });
    expect(capabilitiesOf(user('reporter', 'district'))).toMatchObject({ canWrite: true, canReview: true });
    expect(capabilitiesOf(user('reporter', 'national'))).toMatchObject({ canWrite: true, canReview: true });
  });

  it('defaults a reporter without a profile to ward level', () => {
    expect(capabilitiesOf(user('reporter'))).toMatchObject({ reporterLevel: 'ward', canReview: false });
  });

  it('gives the superadmin everything', () => {
    expect(capabilitiesOf(user('superadmin'))).toEqual({
      role: 'superadmin',
      reporterLevel: null,
      canWrite: true,
      canReview: true,
      isSuperadmin: true,
    });
  });
});
