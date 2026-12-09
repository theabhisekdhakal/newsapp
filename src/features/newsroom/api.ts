import { apiFetch } from '@/api/client';
import type { NewsDetail, NewsListItem, NewsStatus } from '@/features/news/types';
import type { Edition } from '@/lib/edition';
import type { Paginated } from '@/types/api';
import type { NewsWritePayload, ReviewDecision } from './types';

/**
 * The newsroom endpoints on NewsViewSet (backend news/views.py). The token is always the
 * session's own edition; `articleEdition` goes in `?edition=` because a slug is only
 * unique within its edition, and a superadmin works across both.
 */

const slugPath = (slug: string) => `/news/${encodeURIComponent(slug)}/`;

/** GET /news/mine/ — the caller's own articles in every status (IsReporter). */
export function getMyArticles(params: { page: number; status?: NewsStatus; signal?: AbortSignal }): Promise<Paginated<NewsListItem>> {
  return apiFetch('/news/mine/', { auth: 'required', signal: params.signal, query: { page: params.page, status: params.status } });
}

/** GET /news/review-queue/ — submissions waiting on the caller (IsDistrictReporter). */
export function getReviewQueue(params: { page: number; signal?: AbortSignal }): Promise<Paginated<NewsListItem>> {
  return apiFetch('/news/review-queue/', { auth: 'required', signal: params.signal, query: { page: params.page } });
}

/** GET /news/{slug}/ signed in — any status for newsroom roles, with pending breaking details. */
export function getArticleForNewsroom(slug: string, articleEdition: Edition, signal?: AbortSignal): Promise<NewsDetail> {
  return apiFetch(slugPath(slug), { auth: 'required', signal, query: { edition: articleEdition } });
}

/** POST /news/ — JSON, or multipart when a cover photo is attached. Answers with the detail shape. */
export function createArticle(body: NewsWritePayload | FormData): Promise<NewsDetail> {
  return apiFetch('/news/', { method: 'POST', auth: 'required', body });
}

/** PATCH /news/{slug}/ — the owner, or a superadmin. */
export function updateArticle(slug: string, articleEdition: Edition, body: NewsWritePayload | FormData): Promise<NewsDetail> {
  return apiFetch(slugPath(slug), { method: 'PATCH', auth: 'required', body, query: { edition: articleEdition } });
}

/** DELETE /news/{slug}/ — 204. */
export function deleteArticle(slug: string, articleEdition: Edition): Promise<void> {
  return apiFetch(slugPath(slug), { method: 'DELETE', auth: 'required', query: { edition: articleEdition } });
}

/** POST /news/{slug}/review/ — approve (publish) or reject with a note. */
export function reviewArticle(slug: string, articleEdition: Edition, decision: ReviewDecision): Promise<NewsDetail> {
  return apiFetch(`${slugPath(slug)}review/`, {
    method: 'POST',
    auth: 'required',
    body: decision,
    query: { edition: articleEdition },
  });
}
