import { env } from '@/config/env';
import { TOKEN_REFRESH_MARGIN_MS } from '@/config/constants';
import type { Edition } from '@/lib/edition';
import type { TokenPair } from '@/lib/secure-storage';
import { useSessionStore } from '@/stores/session.store';
import { ApiError } from './errors';
import { fetchWithTimeout, readEnvelope } from './http';

/**
 * Access-token supply with single-flight refresh (docs/ARCHITECTURE.md §6.3).
 *
 * Django rotates refresh tokens and blacklists the old one, so two refreshes racing
 * with the same token would sign the reader out. Every caller therefore shares one
 * in-flight refresh per edition. This file is the only code that calls /auth/refresh/.
 */

const inFlight: Partial<Record<Edition, Promise<string | null>>> = {};

function base64UrlDecode(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  return globalThis.atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
}

/** Expiry of a JWT in epoch ms, or null if it can't be read. */
export function jwtExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(base64UrlDecode(token.split('.')[1] ?? '')) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function expiresSoon(token: string): boolean {
  const exp = jwtExpiry(token);
  return exp === null || exp - Date.now() < TOKEN_REFRESH_MARGIN_MS;
}

function refresh(edition: Edition): Promise<string | null> {
  const existing = inFlight[edition];
  if (existing) return existing;

  const run = (async () => {
    const { tokens, setTokens } = useSessionStore.getState();
    const pair = tokens[edition];
    if (!pair) return null;
    try {
      const res = await fetchWithTimeout(`${env.apiBaseUrl}/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refresh: pair.refresh }),
      });
      const data = await readEnvelope<Partial<TokenPair>>(res);
      if (!data?.access) return pair.access;
      await setTokens(edition, { access: data.access, refresh: data.refresh ?? pair.refresh });
      return data.access;
    } catch (error) {
      // Django rejected the refresh token: that session is over.
      if (error instanceof ApiError && (error.status === 401 || error.status === 400)) {
        await setTokens(edition, null);
        return null;
      }
      // Offline or server trouble: keep the session; the caller's request decides.
      return pair.access;
    } finally {
      delete inFlight[edition];
    }
  })();

  inFlight[edition] = run;
  return run;
}

/** A usable access token for the edition, refreshing first if it is about to expire.
 * `force` refreshes regardless (after a 401). Null = not signed in. */
export async function getAccessToken(edition: Edition, force = false): Promise<string | null> {
  const pair = useSessionStore.getState().tokens[edition];
  if (!pair) return null;
  if (!force && !expiresSoon(pair.access)) return pair.access;
  return refresh(edition);
}
