import Storage from 'expo-sqlite/kv-store';

/**
 * Synchronous key-value storage for non-secret data (preferences, small snapshots).
 * Backed by `expo-sqlite/kv-store`, which works in Expo Go. Tokens never go here —
 * they live in SecureStore (`secure-storage.ts`).
 */
export const kv = {
  getString(key: string): string | null {
    return Storage.getItemSync(key);
  },
  setString(key: string, value: string): void {
    Storage.setItemSync(key, value);
  },
  remove(key: string): void {
    Storage.removeItemSync(key);
  },
  getJSON<T>(key: string): T | null {
    const raw = Storage.getItemSync(key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  setJSON(key: string, value: unknown): void {
    Storage.setItemSync(key, JSON.stringify(value));
  },
};
