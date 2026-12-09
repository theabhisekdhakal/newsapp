import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Edition } from '@/lib/edition';
import { useEdition } from '@/stores/preferences.store';
import { useIsSignedIn } from '@/stores/session.store';
import * as api from './api';

export const notificationKeys = {
  list: (e: Edition) => [e, 'notifications'] as const,
};

export function useNotifications() {
  const edition = useEdition();
  const signedIn = useIsSignedIn(edition);
  return useInfiniteQuery({
    queryKey: notificationKeys.list(edition),
    queryFn: ({ pageParam, signal }) => api.getNotifications({ page: pageParam, signal }),
    initialPageParam: 1,
    getNextPageParam: (last, _all, page) => (last.next ? page + 1 : undefined),
    enabled: signedIn,
    staleTime: 30_000,
  });
}

export function useMarkNotificationRead() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list(edition) }),
  });
}
