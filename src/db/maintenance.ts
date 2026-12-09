import { ARTICLE_CACHE_MAX_AGE_MS, ARTICLE_CACHE_MAX_ROWS, READ_HISTORY_MAX_ROWS } from '@/config/constants';
import { db, serialWrite } from './client';

const LAST_PRUNE_KEY = 'last_prune_at_ms';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Keeps the cache bounded (docs/DATABASE.md §6). Saved articles are never pruned.
 * Runs at most once a day; cheap enough to call on every launch.
 */
export async function pruneIfDue(now = Date.now()): Promise<void> {
  const last = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', LAST_PRUNE_KEY);
  if (last && now - Number(last.value) < DAY_MS) return;

  const notSaved = `NOT EXISTS (SELECT 1 FROM saved_articles s WHERE s.edition = articles.edition AND s.slug = articles.slug)`;
  await serialWrite(() => db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM articles WHERE fetched_at_ms < ? AND ${notSaved}`, now - ARTICLE_CACHE_MAX_AGE_MS);
    await db.runAsync(
      `DELETE FROM articles WHERE ${notSaved} AND id NOT IN (
         SELECT id FROM articles ORDER BY fetched_at_ms DESC LIMIT ?)`,
      ARTICLE_CACHE_MAX_ROWS,
    );
    await db.runAsync(
      `DELETE FROM read_history WHERE rowid NOT IN (
         SELECT rowid FROM read_history ORDER BY read_at_ms DESC LIMIT ?)`,
      READ_HISTORY_MAX_ROWS,
    );
    await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', LAST_PRUNE_KEY, String(now));
  }));
}
