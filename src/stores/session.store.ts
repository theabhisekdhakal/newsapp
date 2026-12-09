import { create } from 'zustand';
import { EDITIONS, type Edition } from '@/lib/edition';
import { clearTokens, readTokens, writeTokens, type TokenPair } from '@/lib/secure-storage';

/**
 * JWT pairs per edition, held in memory after being read once from SecureStore.
 * Writes go to SecureStore first, so a crash can never leave an already-rotated
 * (blacklisted) refresh token as the only copy on disk.
 */
interface SessionState {
  hydrated: boolean;
  tokens: Partial<Record<Edition, TokenPair>>;
  hydrate: () => Promise<void>;
  setTokens: (edition: Edition, pair: TokenPair | null) => Promise<void>;
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  hydrated: false,
  tokens: {},
  hydrate: async () => {
    const entries = await Promise.all(EDITIONS.map(async (e) => [e, await readTokens(e)] as const));
    const tokens: Partial<Record<Edition, TokenPair>> = {};
    for (const [e, pair] of entries) if (pair) tokens[e] = pair;
    set({ tokens, hydrated: true });
  },
  setTokens: async (edition, pair) => {
    if (pair) await writeTokens(edition, pair);
    else await clearTokens(edition);
    const tokens = { ...get().tokens };
    if (pair) tokens[edition] = pair;
    else delete tokens[edition];
    set({ tokens });
  },
}));

/** Whether the reader is signed in to the given edition. */
export function useIsSignedIn(edition: Edition): boolean {
  return useSessionStore((s) => Boolean(s.tokens[edition]));
}
