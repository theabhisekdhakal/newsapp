import { create } from 'zustand';
import { kv } from '@/lib/storage';
import type { Edition } from '@/lib/edition';

export type ThemePreference = 'system' | 'light' | 'dark';

/** The reader's chosen ward, with names so it can be shown without a lookup. */
export interface SavedWard {
  id: number;
  wardNumber: number;
  municipality: { id: number; name: string; name_np: string };
  district: { id: number; name: string; name_np: string };
  province: { id: number; name: string; name_np: string };
}

interface PreferencesState {
  /** Null until the reader picks one during onboarding. */
  edition: Edition | null;
  ward: SavedWard | null;
  theme: ThemePreference;
  /** Multiplier for article text, 0.9–1.4. */
  textScale: number;
  onboardingDone: boolean;
  setEdition: (edition: Edition) => void;
  setWard: (ward: SavedWard | null) => void;
  setTheme: (theme: ThemePreference) => void;
  setTextScale: (scale: number) => void;
  completeOnboarding: () => void;
}

const KEY = 'prefs.v1';
type Persisted = Pick<PreferencesState, 'edition' | 'ward' | 'theme' | 'textScale' | 'onboardingDone'>;

const defaults: Persisted = { edition: null, ward: null, theme: 'system', textScale: 1, onboardingDone: false };

/** Read synchronously at startup, so the first frame already has the right edition/theme. */
const initial: Persisted = { ...defaults, ...(kv.getJSON<Partial<Persisted>>(KEY) ?? {}) };

export const usePreferencesStore = create<PreferencesState>()((set, get) => {
  const persist = (patch: Partial<Persisted>) => {
    set(patch);
    const { edition, ward, theme, textScale, onboardingDone } = get();
    kv.setJSON(KEY, { edition, ward, theme, textScale, onboardingDone });
  };
  return {
    ...initial,
    setEdition: (edition) => persist({ edition }),
    setWard: (ward) => persist({ ward }),
    setTheme: (theme) => persist({ theme }),
    setTextScale: (textScale) => persist({ textScale: Math.min(1.4, Math.max(0.9, textScale)) }),
    completeOnboarding: () => persist({ onboardingDone: true }),
  };
});

/** The active edition. Before onboarding finishes, Nepali — the primary edition. */
export function useEdition(): Edition {
  return usePreferencesStore((s) => s.edition ?? 'ne');
}

export function currentEdition(): Edition {
  return usePreferencesStore.getState().edition ?? 'ne';
}
