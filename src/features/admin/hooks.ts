import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCapabilities } from '@/features/accounts/hooks';
import type { CommentStatus, NewsStatus } from '@/features/news/types';
import type { Edition } from '@/lib/edition';
import { useEdition } from '@/stores/preferences.store';
import * as api from './api';
import type { AdminUserUpdate, UserFilters } from './types';

/** Keys start with the session edition (whose token is used), then 'admin'. */
export const adminKeys = {
  all: (e: Edition) => [e, 'admin'] as const,
  articles: (e: Edition, status: NewsStatus | null) => [e, 'admin', 'articles', status] as const,
  comments: (e: Edition, status: CommentStatus) => [e, 'admin', 'comments', status] as const,
  users: (e: Edition, filters: UserFilters) => [e, 'admin', 'users', filters] as const,
  user: (e: Edition, id: number) => [e, 'admin', 'user', id] as const,
  enquiries: (e: Edition, isRead: boolean | null) => [e, 'admin', 'enquiries', isRead] as const,
};

const nextPage = (last: { next: string | null }, _all: unknown, page: number) => (last.next ? page + 1 : undefined);

/** Only fetch once /me/ says superadmin — anyone else would just get 403s. */
function useAdminEnabled(): boolean {
  return useCapabilities().isSuperadmin;
}

export function useAllArticles(status: NewsStatus | null) {
  const edition = useEdition();
  const enabled = useAdminEnabled();
  return useInfiniteQuery({
    queryKey: adminKeys.articles(edition, status),
    queryFn: ({ pageParam, signal }) => api.getAllArticles({ page: pageParam, status: status ?? undefined, signal }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled,
    staleTime: 0,
  });
}

export function useModerationComments(status: CommentStatus) {
  const edition = useEdition();
  const enabled = useAdminEnabled();
  return useInfiniteQuery({
    queryKey: adminKeys.comments(edition, status),
    queryFn: ({ pageParam, signal }) => api.getModerationComments({ page: pageParam, status, signal }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled,
    staleTime: 0,
  });
}

export function useModerateComment() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: CommentStatus }) => api.moderateComment(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [edition, 'admin', 'comments'] });
      // An approved comment now shows on the article in either edition.
      queryClient.invalidateQueries({ predicate: (q) => q.queryKey[2] === 'comments' && q.queryKey[1] === 'news' });
    },
  });
}

export function useUsers(filters: UserFilters) {
  const edition = useEdition();
  const enabled = useAdminEnabled();
  return useInfiniteQuery({
    queryKey: adminKeys.users(edition, filters),
    queryFn: ({ pageParam, signal }) => api.getUsers({ page: pageParam, filters, signal }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled,
    staleTime: 0,
  });
}

export function useAdminUser(id: number) {
  const edition = useEdition();
  const enabled = useAdminEnabled();
  return useQuery({
    queryKey: adminKeys.user(edition, id),
    queryFn: ({ signal }) => api.getUser(id, signal),
    enabled: enabled && id > 0,
    staleTime: 0,
  });
}

export function useUpdateUser(id: number) {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AdminUserUpdate) => api.updateUser(id, payload),
    onSuccess: (user) => {
      queryClient.setQueryData(adminKeys.user(edition, id), user);
      queryClient.invalidateQueries({ queryKey: [edition, 'admin', 'users'] });
    },
  });
}

export function useEnquiries(isRead: boolean | null) {
  const edition = useEdition();
  const enabled = useAdminEnabled();
  return useInfiniteQuery({
    queryKey: adminKeys.enquiries(edition, isRead),
    queryFn: ({ pageParam, signal }) => api.getEnquiries({ page: pageParam, isRead: isRead ?? undefined, signal }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled,
    staleTime: 0,
  });
}

export function useSetEnquiryRead() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isRead }: { id: number; isRead: boolean }) => api.setEnquiryRead(id, isRead),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [edition, 'admin', 'enquiries'] }),
  });
}

export function useDeleteEnquiry() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteEnquiry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [edition, 'admin', 'enquiries'] }),
  });
}
