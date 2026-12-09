import { apiFetch } from '@/api/client';
import type { Edition } from '@/lib/edition';
import type { TokenPair } from '@/lib/secure-storage';
import type { LoginPayload, MeUpdatePayload, RegisterPayload, RegisterResponse, User } from './types';

/** Edition-aware login: an account is (email, edition), not a bare email. */
export function login(edition: Edition, payload: LoginPayload): Promise<TokenPair> {
  return apiFetch('/auth/login/', { method: 'POST', body: { ...payload, edition }, edition });
}

/** Creates a reader account in the edition and answers with tokens straight away. */
export function register(edition: Edition, payload: RegisterPayload): Promise<RegisterResponse> {
  return apiFetch('/auth/register/', { method: 'POST', body: { ...payload, edition }, edition });
}

/** Blacklists the refresh token server-side. */
export function logout(edition: Edition, refresh: string): Promise<unknown> {
  return apiFetch('/auth/logout/', { method: 'POST', auth: 'required', body: { refresh }, edition });
}

export function getMe(edition: Edition, signal?: AbortSignal): Promise<User> {
  return apiFetch('/me/', { auth: 'required', edition, signal });
}

export function updateMe(edition: Edition, payload: MeUpdatePayload): Promise<User> {
  return apiFetch('/me/', { method: 'PATCH', auth: 'required', body: payload, edition });
}
