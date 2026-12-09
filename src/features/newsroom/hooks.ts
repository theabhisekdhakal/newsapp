import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { newsKeys } from '@/features/news/hooks';
import type { NewsDetail, NewsStatus } from '@/features/news/types';
import type { Edition } from '@/lib/edition';
import { useEdition } from '@/stores/preferences.store';
import { useIsSignedIn } from '@/stores/session.store';
import * as api from './api';
import type { NewsWritePayload, ReviewDecision } from './types';

/** Keys start with the session edition; the token (and so the account) is per edition. */
export const newsroomKeys = {
  all: (e: Edition) => [e, 'newsroom'] as const,
  mine: (e: Edition, status: NewsStatus | null) => [e, 'newsroom', 'mine', status] as const,
  queue: (e: Edition) => [e, 'newsroom', 'queue'] as const,
  article: (e: Edition, articleEdition: Edition, slug: string) => [e, 'newsroom', 'article', articleEdition, slug] as const,
};

const nextPage = (last: { next: string | null }, _all: unknown, page: number) => (last.next ? page + 1 : undefined);

export function useMyArticles(status: NewsStatus | null) {
  const edition = useEdition();
  const signedIn = useIsSignedIn(edition);
  return useInfiniteQuery({
    queryKey: newsroomKeys.mine(edition, status),
    queryFn: ({ pageParam, signal }) => api.getMyArticles({ page: pageParam, status: status ?? undefined, signal }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: signedIn,
    staleTime: 0,
  });
}

export function useReviewQueue(enabled = true) {
  const edition = useEdition();
  const signedIn = useIsSignedIn(edition);
  return useInfiniteQuery({
    queryKey: newsroomKeys.queue(edition),
    queryFn: ({ pageParam, signal }) => api.getReviewQueue({ page: pageParam, signal }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: signedIn && enabled,
    staleTime: 0,
  });
}

/** An article in any status, as the newsroom sees it (never from the reader's offline cache). */
export function useNewsroomArticle(slug: string, articleEdition: Edition) {
  const edition = useEdition();
  return useQuery<NewsDetail>({
    queryKey: newsroomKeys.article(edition, articleEdition, slug),
    queryFn: ({ signal }) => api.getArticleForNewsroom(slug, articleEdition, signal),
    enabled: slug.length > 0,
    staleTime: 0,
  });
}

/** After any write: the newsroom lists, and the reader-facing feeds of the article's edition. */
function useInvalidateAfterWrite() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return (articleEdition: Edition) => {
    queryClient.invalidateQueries({ queryKey: newsroomKeys.all(edition) });
    queryClient.invalidateQueries({ queryKey: [edition, 'admin'] });
    queryClient.invalidateQueries({ queryKey: newsKeys.all(articleEdition) });
  };
}

export function useCreateArticle() {
  const invalidate = useInvalidateAfterWrite();
  return useMutation({
    mutationFn: (body: NewsWritePayload | FormData) => api.createArticle(body),
    onSuccess: (article) => invalidate(article.edition),
  });
}

export function useUpdateArticle(slug: string, articleEdition: Edition) {
  const edition = useEdition();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateAfterWrite();
  return useMutation({
    mutationFn: (body: NewsWritePayload | FormData) => api.updateArticle(slug, articleEdition, body),
    onSuccess: (article) => {
      queryClient.setQueryData(newsroomKeys.article(edition, articleEdition, slug), article);
      invalidate(articleEdition);
    },
  });
}

export function useDeleteArticle(slug: string, articleEdition: Edition) {
  const invalidate = useInvalidateAfterWrite();
  return useMutation({
    mutationFn: () => api.deleteArticle(slug, articleEdition),
    onSuccess: () => invalidate(articleEdition),
  });
}

export function useReviewArticle(slug: string, articleEdition: Edition) {
  const invalidate = useInvalidateAfterWrite();
  return useMutation({
    mutationFn: (decision: ReviewDecision) => api.reviewArticle(slug, articleEdition, decision),
    onSuccess: () => invalidate(articleEdition),
  });
}
