import * as SecureStore from 'expo-secure-store';
import type { Edition } from './edition';

/** A JWT pair as `/auth/login/`, `/auth/register/` and `/auth/refresh/` return it. */
export interface TokenPair {
  access: string;
  refresh: string;
}

/** One pair per edition — accounts are per edition on the backend. */
const keyFor = (edition: Edition) => `auth.${edition}`;

export async function readTokens(edition: Edition): Promise<TokenPair | null> {
  try {
    const raw = await SecureStore.getItemAsync(keyFor(edition));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TokenPair>;
    return parsed.access && parsed.refresh ? { access: parsed.access, refresh: parsed.refresh } : null;
  } catch {
    return null;
  }
}

export async function writeTokens(edition: Edition, pair: TokenPair): Promise<void> {
  await SecureStore.setItemAsync(keyFor(edition), JSON.stringify(pair));
}

export async function clearTokens(edition: Edition): Promise<void> {
  await SecureStore.deleteItemAsync(keyFor(edition));
}
