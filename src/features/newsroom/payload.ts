import type { NewsStatus, ScopeLevel } from '@/features/news/types';
import type { Edition } from '@/lib/edition';
import type { NewsWritePayload, PickedImage } from './types';

/** What the compose / edit form holds, in the edition's own language. */
export interface ArticleDraft {
  title: string;
  subheading: string;
  body: string;
  categoryId: number | null;
  scope: ScopeLevel;
  wardId: number | null;
  isBanner: boolean;
  /** A newly picked cover; null keeps the existing one on an edit. */
  cover: PickedImage | null;
}

export const EMPTY_DRAFT: ArticleDraft = {
  title: '',
  subheading: '',
  body: '',
  categoryId: null,
  scope: 'national',
  wardId: null,
  isBanner: false,
  cover: null,
};

/**
 * The form's text in the right fields. Same rule as the web dashboard
 * (frontend features/news/actions.ts): the Nepali edition's editor only asks for Nepali,
 * but Django's `title`/`body` are the required pair on every article, so they carry
 * the Nepali text too.
 */
export function toWritePayload(
  draft: ArticleDraft,
  edition: Edition,
  extra: { status?: NewsStatus; isBreaking?: boolean; isEmergency?: boolean; includeEdition?: boolean } = {},
): NewsWritePayload {
  const title = draft.title.trim();
  const subheading = draft.subheading.trim();
  const body = draft.body.trim();
  const text =
    edition === 'ne'
      ? { title, title_np: title, subheading, subheading_np: subheading, body, body_np: body }
      : { title, subheading, body };
  const payload: NewsWritePayload = {
    ...text,
    scope_level: draft.scope,
    ward: draft.wardId,
    is_banner: draft.isBanner,
  };
  if (draft.categoryId !== null) payload.category = draft.categoryId;
  if (extra.status) payload.status = extra.status;
  if (extra.isBreaking !== undefined) payload.is_breaking = extra.isBreaking;
  if (extra.isEmergency) payload.is_emergency = true;
  if (extra.includeEdition) payload.edition = edition;
  return payload;
}

/** A breaking headline: no body yet, goes live at once (the server decides who may). */
export function breakingPayload(
  draft: Pick<ArticleDraft, 'title' | 'categoryId' | 'scope' | 'wardId'>,
  edition: Edition,
): NewsWritePayload {
  const title = draft.title.trim();
  return {
    title,
    ...(edition === 'ne' ? { title_np: title } : {}),
    body: '',
    body_np: '',
    category: draft.categoryId ?? undefined,
    scope_level: draft.scope,
    ward: draft.wardId,
    status: 'published',
    is_breaking: true,
    edition,
  };
}

/**
 * JSON when there is no new photo; multipart otherwise. In multipart, a null ward is sent
 * as '' (DRF turns an empty related field into None) and booleans as 'true'/'false'.
 */
export function toRequestBody(payload: NewsWritePayload, cover: PickedImage | null): NewsWritePayload | FormData {
  if (!cover) return payload;
  const form = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    form.append(key, value === null ? '' : String(value));
  }
  // React Native's FormData takes a { uri, name, type } descriptor for a file.
  form.append('cover_image', { uri: cover.uri, name: cover.name, type: cover.mimeType } as unknown as Blob);
  return form;
}

/** Client-side checks that only save a round trip — the server validates everything again. */
export function missingFields(draft: ArticleDraft, opts: { needsBody: boolean }): ('title' | 'category' | 'body')[] {
  const missing: ('title' | 'category' | 'body')[] = [];
  if (!draft.title.trim()) missing.push('title');
  if (draft.categoryId === null) missing.push('category');
  if (opts.needsBody && !draft.body.trim()) missing.push('body');
  return missing;
}
