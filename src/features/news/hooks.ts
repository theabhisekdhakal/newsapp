import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NetworkError } from '@/api/errors';
import { FEED_PAGE_SIZE } from '@/config/constants';
import type { Edition } from '@/lib/edition';
import { useEdition, usePreferencesStore } from '@/stores/preferences.store';
import * as api from './api';
import * as repo from './repo';
import type { CategoryTree, FeedFilters, NewsDetail, NewsListItem } from './types';

/** Query keys — edition first, so switching edition switches every cache entry. */
export const newsKeys = {
  all: (e: Edition) => [e, 'news'] as const,
  feed: (e: Edition, ward: number | null, f: FeedFilters) => [e, 'news', 'feed', ward, f] as const,
  breaking: (e: Edition) => [e, 'news', 'breaking'] as const,
  banner: (e: Edition) => [e, 'news', 'banner'] as const,
  detail: (e: Edition, slug: string) => [e, 'news', 'detail', slug] as const,
  comments: (e: Edition, slug: string) => [e, 'news', 'comments', slug] as const,
  categories: (e: Edition) => [e, 'categories'] as const,
  saved: (e: Edition) => ['local', e, 'saved'] as const,
  isSaved: (e: Edition, slug: string) => ['local', e, 'saved', slug] as const,
  history: (e: Edition) => ['local', e, 'history'] as const,
};

/** Writes what the API returned into the local cache without delaying the screen. */
function cacheSummaries(items: NewsListItem[]) {
  repo.upsertSummaries(items).catch(() => undefined);
}

/** Location-ranked feed with infinite scroll. Category/search screens pass filters. */
export function useFeed(filters: FeedFilters = {}, pageSize = FEED_PAGE_SIZE, enabled = true) {
  const edition = useEdition();
  const wardId = usePreferencesStore((s) => s.ward?.id ?? null);
  return useInfiniteQuery({
    queryKey: newsKeys.feed(edition, wardId, filters),
    queryFn: async ({ pageParam, signal }) => {
      const page = await api.getFeed({ ...filters, ward: wardId, page: pageParam, pageSize, signal });
      cacheSummaries(page.results);
      return page;
    },
    initialPageParam: 1,
    getNextPageParam: (last, _all, lastPage) => (last.next ? lastPage + 1 : undefined),
    staleTime: 60_000,
    enabled: enabled && (filters.search === undefined || filters.search.trim().length >= 2),
  });
}

export function useBreaking() {
  const edition = useEdition();
  return useQuery({
    queryKey: newsKeys.breaking(edition),
    queryFn: async ({ signal }) => {
      const items = await api.getBreaking(signal);
      cacheSummaries(items);
      return items;
    },
    staleTime: 60_000,
  });
}

export function useBanner() {
  const edition = useEdition();
  return useQuery({
    queryKey: newsKeys.banner(edition),
    queryFn: async ({ signal }) => {
      const items = await api.getBanner(signal);
      cacheSummaries(items);
      return items;
    },
    staleTime: 60_000,
  });
}

/**
 * One article. Network first (fresh view count, edits); falls back to the local copy
 * when offline, so saved and recently read stories open with no connection.
 */
export function useArticle(slug: string) {
  const edition = useEdition();
  return useQuery<NewsDetail>({
    queryKey: newsKeys.detail(edition, slug),
    queryFn: async ({ signal }) => {
      try {
        const detail = await api.getArticle(slug, signal);
        repo.upsertDetail(detail).catch(() => undefined);
        return detail;
      } catch (error) {
        if (error instanceof NetworkError) {
          const cached = await repo.getCachedDetail(edition, slug);
          if (cached) return cached;
        }
        throw error;
      }
    },
    // Each fetch counts a view server-side, so don't refetch on every focus.
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    enabled: slug.length > 0,
  });
}

/** A summary from the local cache, shown while the full article loads. */
export function useCachedSummary(slug: string) {
  const edition = useEdition();
  return useQuery({
    queryKey: ['local', edition, 'summary', slug],
    queryFn: () => repo.getCachedSummary(edition, slug),
    staleTime: Infinity,
  });
}

/** `forEdition` lets the superadmin edit the other edition's article with its own categories. */
export function useCategories(forEdition?: Edition) {
  const active = useEdition();
  const edition = forEdition ?? active;
  return useQuery<CategoryTree[]>({
    queryKey: newsKeys.categories(edition),
    queryFn: ({ signal }) => api.getCategories(signal, edition),
    staleTime: 60 * 60_000,
    gcTime: 7 * 24 * 60 * 60_000,
  });
}

export function useComments(slug: string) {
  const edition = useEdition();
  return useInfiniteQuery({
    queryKey: newsKeys.comments(edition, slug),
    queryFn: ({ pageParam, signal }) => api.getComments(slug, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last, _all, lastPage) => (last.next ? lastPage + 1 : undefined),
    staleTime: 0,
  });
}

export function usePostComment(slug: string) {
  return useMutation({ mutationFn: (body: string) => api.postComment(slug, body) });
}

// ── Device-only: saved and history ───────────────────────────────────────────

export function useSavedList() {
  const edition = useEdition();
  return useQuery({ queryKey: newsKeys.saved(edition), queryFn: () => repo.listSaved(edition), staleTime: 0 });
}

export function useIsSaved(slug: string) {
  const edition = useEdition();
  return useQuery({ queryKey: newsKeys.isSaved(edition, slug), queryFn: () => repo.isSaved(edition, slug), staleTime: 0 });
}

export function useToggleSaved() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ article, saved }: { article: NewsDetail; saved: boolean }) => {
      if (saved) await repo.unsaveArticle(edition, article.slug);
      else await repo.saveArticle(article);
      return !saved;
    },
    onSuccess: (nowSaved, { article }) => {
      queryClient.setQueryData(newsKeys.isSaved(edition, article.slug), nowSaved);
      queryClient.invalidateQueries({ queryKey: newsKeys.saved(edition) });
    },
  });
}

export function useHistory() {
  const edition = useEdition();
  return useQuery({ queryKey: newsKeys.history(edition), queryFn: () => repo.listHistory(edition), staleTime: 0 });
}

export function useClearHistory() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => repo.clearHistory(edition),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: newsKeys.history(edition) }),
  });
}

export function recordRead(edition: Edition, article: NewsDetail) {
  repo.recordRead(edition, article.slug, article.id).catch(() => undefined);
}
