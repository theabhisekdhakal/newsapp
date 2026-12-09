import { translate } from '@/i18n';
import type { Edition } from '@/lib/edition';
import { pick } from '@/lib/format';
import type { AuthorSummary } from '@/features/news/types';

/** Same rule as the web's `authorDisplayName`: a superadmin's story — or an author with
 * no name — is credited to the site; otherwise to the reporter in the edition's language. */
export function authorName(author: AuthorSummary, edition: Edition): string {
  if (author.is_superadmin) return translate(edition, 'appName');
  return pick(author.full_name, author.full_name_np, edition) || translate(edition, 'appName');
}
