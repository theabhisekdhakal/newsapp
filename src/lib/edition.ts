/**
 * The two independently-run editions — mirrors backend `common.models.Edition`.
 * The app spells Nepali `ne` everywhere, exactly as Django does. Only web URLs
 * spell it `np` (`https://nepaliawaz.com/np/...`); cross that boundary with
 * `fromWebEdition` / `toWebEdition` and nowhere else.
 */
export type Edition = 'en' | 'ne';

export const EDITIONS: readonly Edition[] = ['en', 'ne'];

export function isEdition(value: unknown): value is Edition {
  return value === 'en' || value === 'ne';
}

export function fromWebEdition(value: string | undefined | null): Edition | null {
  if (value === 'np' || value === 'ne') return 'ne';
  if (value === 'en') return 'en';
  return null;
}

export function toWebEdition(edition: Edition): 'en' | 'np' {
  return edition === 'ne' ? 'np' : 'en';
}
