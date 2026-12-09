import { useCallback } from 'react';
import type { Edition } from '@/lib/edition';
import { localDigits } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { STRINGS, type StringKey } from './strings';

export type { StringKey };

/** `{name}` placeholders are filled from `vars`; numbers use the edition's digits. */
export function translate(edition: Edition, key: StringKey, vars?: Record<string, string | number>): string {
  let text: string = STRINGS[edition][key];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replace(`{${name}}`, typeof value === 'number' ? localDigits(value, edition) : value);
    }
  }
  return text;
}

/** `const t = useT(); t('signIn')` — re-renders when the edition changes. */
export function useT() {
  const edition = useEdition();
  return useCallback((key: StringKey, vars?: Record<string, string | number>) => translate(edition, key, vars), [edition]);
}
