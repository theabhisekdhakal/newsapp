// Mirrors backend/news/serializers.py — NewsWriteSerializer and NewsReviewSerializer.
import type { NewsStatus, ScopeLevel } from '@/features/news/types';
import type { Edition } from '@/lib/edition';

/** NewsWriteSerializer (JSON fields). `cover_image` travels as a multipart file — see payload.ts. */
export interface NewsWritePayload {
  title?: string;
  title_np?: string;
  subheading?: string;
  subheading_np?: string;
  body?: string;
  body_np?: string;
  /** Only read on create, and only for a superadmin; a reporter's article takes their account's edition. */
  edition?: Edition;
  category?: number;
  ward?: number | null;
  scope_level?: ScopeLevel;
  status?: NewsStatus;
  is_breaking?: boolean;
  is_emergency?: boolean;
  is_banner?: boolean;
}

/** NewsReviewSerializer — body of POST /news/{slug}/review/. */
export interface ReviewDecision {
  decision: 'approved' | 'rejected';
  note: string;
}

export type { PickedImage } from '@/lib/pick-image';
