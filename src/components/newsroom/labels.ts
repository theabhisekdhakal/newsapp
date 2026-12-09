import type { ReporterLevel, RoleName } from '@/features/accounts/types';
import type { CommentStatus, NewsStatus, ScopeLevel } from '@/features/news/types';
import type { StringKey } from '@/i18n';
import type { Edition } from '@/lib/edition';

/** Server enum value → UI string key. */

export const STATUS_LABEL: Record<NewsStatus, StringKey> = {
  draft: 'statusDraft',
  pending_review: 'statusPending',
  published: 'statusPublished',
  rejected: 'statusRejected',
  archived: 'statusArchived',
};

export const SCOPE_LABEL: Record<ScopeLevel, StringKey> = {
  ward: 'scopeWard',
  district: 'scopeDistrict',
  province: 'scopeProvince',
  national: 'scopeNational',
  international: 'scopeInternational',
};

export const SCOPES: ScopeLevel[] = ['ward', 'district', 'province', 'national', 'international'];

/** Scopes whose article must carry a ward (news/serializers.py LOCATION_SCOPES). */
export const LOCATION_SCOPES: readonly ScopeLevel[] = ['ward', 'district', 'province'];

export const ROLE_LABEL: Record<RoleName, StringKey> = {
  reader: 'roleReader',
  reporter: 'roleReporter',
  superadmin: 'roleSuperadmin',
};

export const LEVEL_LABEL: Record<ReporterLevel, StringKey> = {
  ward: 'scopeWard',
  district: 'scopeDistrict',
  national: 'scopeNational',
  international: 'scopeInternational',
};

export const COMMENT_STATUS_LABEL: Record<CommentStatus, StringKey> = {
  pending: 'commentStatusPending',
  approved: 'commentApproved',
  rejected: 'commentRejected',
};

export const EDITION_LABEL: Record<Edition, StringKey> = { en: 'editionEnglish', ne: 'editionNepali' };
