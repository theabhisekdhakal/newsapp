import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Edition } from '@/lib/edition';
import { useEdition } from '@/stores/preferences.store';
import { useIsSignedIn, useSessionStore } from '@/stores/session.store';
import * as api from './api';
import { capabilitiesOf, type Capabilities } from './roles';
import type { LoginPayload, MeUpdatePayload, RegisterPayload } from './types';

export const accountKeys = {
  me: (e: Edition) => [e, 'me'] as const,
};

/** The signed-in user for the active edition; disabled when signed out. */
export function useMe() {
  const edition = useEdition();
  const signedIn = useIsSignedIn(edition);
  return useQuery({
    queryKey: accountKeys.me(edition),
    queryFn: ({ signal }) => api.getMe(edition, signal),
    enabled: signedIn,
    staleTime: 0,
  });
}

/** Role-based capabilities of the signed-in account (guest while signed out or loading). */
export function useCapabilities(): Capabilities {
  const me = useMe();
  return capabilitiesOf(me.data);
}

export function useLogin() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: LoginPayload) => {
      const tokens = await api.login(edition, payload);
      await useSessionStore.getState().setTokens(edition, tokens);
      return api.getMe(edition);
    },
    onSuccess: (user) => {
      queryClient.setQueryData(accountKeys.me(edition), user);
      // Signed-in responses differ (feed defaults to the saved ward).
      queryClient.invalidateQueries({ queryKey: [edition, 'news'] });
    },
  });
}

export function useRegister() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RegisterPayload) => {
      const { user, access, refresh } = await api.register(edition, payload);
      await useSessionStore.getState().setTokens(edition, { access, refresh });
      return user;
    },
    onSuccess: (user) => queryClient.setQueryData(accountKeys.me(edition), user),
  });
}

/** Signs out of the active edition. The server call is best-effort: the local session
 * ends even when offline. */
export function useLogout() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const pair = useSessionStore.getState().tokens[edition];
      if (pair) await api.logout(edition, pair.refresh).catch(() => undefined);
      await useSessionStore.getState().setTokens(edition, null);
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: accountKeys.me(edition) });
      // Account-private data must not outlive the session.
      for (const scope of ['newsroom', 'admin', 'notifications']) queryClient.removeQueries({ queryKey: [edition, scope] });
      queryClient.invalidateQueries({ queryKey: [edition, 'news'] });
    },
  });
}

export function useUpdateMe() {
  const edition = useEdition();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MeUpdatePayload) => api.updateMe(edition, payload),
    onSuccess: (user) => queryClient.setQueryData(accountKeys.me(edition), user),
  });
}
