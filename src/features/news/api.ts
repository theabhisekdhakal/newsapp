import { apiFetch } from '@/api/client';
import type { Edition } from '@/lib/edition';
import type { Paginated } from '@/types/api';
import type { CategoryTree, Comment, FeedFilters, NewsDetail, NewsListItem } from './types';

interface Paging {
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

/**
 * The location-ranked feed. The server orders it ward → district → province →
 * national → international (backend news/selectors.py); the app never reorders it.
 * Without `ward`, a signed-in reader's saved ward is used. Breaking and banner
 * stories are left out — they have their own endpoints.
 */
export function getFeed(params: FeedFilters & Paging & { ward?: number | null }): Promise<Paginated<NewsListItem>> {
  return apiFetch('/news/', {
    auth: 'optional',
    editioned: true,
    signal: params.signal,
    query: {
      ward: params.ward,
      category: params.category,
      scope_level: params.scope_level,
      search: params.search,
      page: params.page,
      page_size: params.pageSize,
    },
  });
}

/** The edition's breaking bar — at most 3 headlines, not paginated. */
export function getBreaking(signal?: AbortSignal): Promise<NewsListItem[]> {
  return apiFetch('/news/breaking/', { editioned: true, signal });
}

/** The homepage banner — at most 3 stories, not paginated. */
export function getBanner(signal?: AbortSignal): Promise<NewsListItem[]> {
  return apiFetch('/news/banner/', { editioned: true, signal });
}

/** Full article. Each call counts a view on the server — don't refetch needlessly. */
export function getArticle(slug: string, signal?: AbortSignal): Promise<NewsDetail> {
  return apiFetch(`/news/${encodeURIComponent(slug)}/`, { auth: 'optional', editioned: true, signal });
}

/** Category tree for the edition (top level + children). Not paginated. Defaults to the active edition. */
export function getCategories(signal?: AbortSignal, edition?: Edition): Promise<CategoryTree[]> {
  return apiFetch('/categories/', { editioned: true, edition, signal });
}

/** Approved comments only. */
export function getComments(slug: string, page = 1, signal?: AbortSignal): Promise<Paginated<Comment>> {
  return apiFetch(`/news/${encodeURIComponent(slug)}/comments/`, { editioned: true, signal, query: { page } });
}

/** Created as `pending` — invisible until a superadmin approves it. */
export function postComment(slug: string, body: string): Promise<Comment> {
  return apiFetch(`/news/${encodeURIComponent(slug)}/comments/`, {
    method: 'POST',
    auth: 'required',
    editioned: true,
    body: { body },
  });
}
