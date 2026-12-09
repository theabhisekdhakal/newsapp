import { db, serialWrite } from '@/db/client';
import type { Edition } from '@/lib/edition';
import type { NewsDetail, NewsListItem } from './types';

/** Local-DB access for articles (docs/DATABASE.md §2.2–2.3). */

interface ArticleRow {
  id: number;
  edition: string;
  slug: string;
  summary: string;
  detail: string | null;
}

function parse<T>(json: string | null): T | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

/** A detail payload reduced to the list shape, so saved/offline rows render as cards. */
function toSummary(d: NewsDetail): NewsListItem {
  return {
    id: d.id,
    title: d.title,
    title_np: d.title_np,
    subheading: d.subheading,
    subheading_np: d.subheading_np,
    slug: d.slug,
    cover_image: d.cover_image,
    edition: d.edition,
    category: d.category,
    author: d.author,
    ward: d.ward,
    scope_level: d.scope_level,
    status: d.status,
    published_at: d.published_at,
    views: d.views,
    is_breaking: d.is_breaking,
    breaking_at: d.breaking_at,
    is_emergency: d.is_emergency,
    is_banner: d.is_banner,
    banner_at: d.banner_at,
    excerpt: d.body.slice(0, 160),
    excerpt_np: d.body_np.slice(0, 160),
    details_status: d.details_status,
  };
}

/** Removes a row that holds this (edition, slug) under a different id — a story whose
 * slug moved to a new article — so the unique index never blocks an upsert. */
async function clearSlugClash(edition: Edition, slug: string, id: number) {
  await db.runAsync('DELETE FROM articles WHERE edition = ? AND slug = ? AND id <> ?', edition, slug, id);
}

/** Upserts list summaries; keeps any detail already stored. */
export async function upsertSummaries(items: NewsListItem[]): Promise<void> {
  if (items.length === 0) return;
  const now = Date.now();
  await serialWrite(() => db.withTransactionAsync(async () => {
    for (const item of items) {
      await clearSlugClash(item.edition, item.slug, item.id);
      await db.runAsync(
        `INSERT INTO articles (id, edition, slug, published_at, summary, detail, fetched_at_ms)
         VALUES (?, ?, ?, ?, ?, NULL, ?)
         ON CONFLICT(id) DO UPDATE SET
           edition = excluded.edition, slug = excluded.slug, published_at = excluded.published_at,
           summary = excluded.summary, fetched_at_ms = excluded.fetched_at_ms`,
        item.id, item.edition, item.slug, item.published_at, JSON.stringify(item), now,
      );
    }
  }));
}

export function upsertDetail(detail: NewsDetail): Promise<void> {
  return serialWrite(() => writeDetail(detail));
}

async function writeDetail(detail: NewsDetail): Promise<void> {
  await clearSlugClash(detail.edition, detail.slug, detail.id);
  await db.runAsync(
    `INSERT INTO articles (id, edition, slug, published_at, summary, detail, fetched_at_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       edition = excluded.edition, slug = excluded.slug, published_at = excluded.published_at,
       summary = excluded.summary, detail = excluded.detail, fetched_at_ms = excluded.fetched_at_ms`,
    detail.id, detail.edition, detail.slug, detail.published_at,
    JSON.stringify(toSummary(detail)), JSON.stringify(detail), Date.now(),
  );
}

export async function getCachedDetail(edition: Edition, slug: string): Promise<NewsDetail | null> {
  const row = await db.getFirstAsync<Pick<ArticleRow, 'detail'>>(
    'SELECT detail FROM articles WHERE edition = ? AND slug = ?', edition, slug,
  );
  return parse<NewsDetail>(row?.detail ?? null);
}

export async function getCachedSummary(edition: Edition, slug: string): Promise<NewsListItem | null> {
  const row = await db.getFirstAsync<Pick<ArticleRow, 'summary'>>(
    'SELECT summary FROM articles WHERE edition = ? AND slug = ?', edition, slug,
  );
  return parse<NewsListItem>(row?.summary ?? null);
}

// ── Saved for offline ────────────────────────────────────────────────────────

export function saveArticle(detail: NewsDetail): Promise<void> {
  return serialWrite(async () => {
    await writeDetail(detail);
    await db.runAsync(
      'INSERT OR REPLACE INTO saved_articles (edition, slug, article_id, saved_at_ms) VALUES (?, ?, ?, ?)',
      detail.edition, detail.slug, detail.id, Date.now(),
    );
  });
}

export async function unsaveArticle(edition: Edition, slug: string): Promise<void> {
  await serialWrite(() => db.runAsync('DELETE FROM saved_articles WHERE edition = ? AND slug = ?', edition, slug));
}

export async function isSaved(edition: Edition, slug: string): Promise<boolean> {
  const row = await db.getFirstAsync('SELECT 1 FROM saved_articles WHERE edition = ? AND slug = ?', edition, slug);
  return row != null;
}

export async function listSaved(edition: Edition): Promise<NewsListItem[]> {
  const rows = await db.getAllAsync<Pick<ArticleRow, 'summary'>>(
    `SELECT a.summary FROM saved_articles s
       JOIN articles a ON a.edition = s.edition AND a.slug = s.slug
      WHERE s.edition = ? ORDER BY s.saved_at_ms DESC`,
    edition,
  );
  return rows.map((r) => parse<NewsListItem>(r.summary)).filter((x): x is NewsListItem => x != null);
}

// ── Read history ─────────────────────────────────────────────────────────────

export async function recordRead(edition: Edition, slug: string, articleId: number): Promise<void> {
  await serialWrite(() => db.runAsync(
    'INSERT OR REPLACE INTO read_history (edition, slug, article_id, read_at_ms) VALUES (?, ?, ?, ?)',
    edition, slug, articleId, Date.now(),
  ));
}

export async function listHistory(edition: Edition, limit = 100): Promise<NewsListItem[]> {
  const rows = await db.getAllAsync<Pick<ArticleRow, 'summary'>>(
    `SELECT a.summary FROM read_history h
       JOIN articles a ON a.edition = h.edition AND a.slug = h.slug
      WHERE h.edition = ? ORDER BY h.read_at_ms DESC LIMIT ?`,
    edition, limit,
  );
  return rows.map((r) => parse<NewsListItem>(r.summary)).filter((x): x is NewsListItem => x != null);
}

export async function clearHistory(edition: Edition): Promise<void> {
  await serialWrite(() => db.runAsync('DELETE FROM read_history WHERE edition = ?', edition));
}
