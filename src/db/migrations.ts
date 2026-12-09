import { db } from './client';

/**
 * Ordered schema migrations, tracked with SQLite's `PRAGMA user_version`.
 *
 * Rules (docs/DATABASE.md §6):
 * - Append a new entry; never edit one that has shipped.
 * - Cache tables (`articles`, …) may be dropped and rebuilt. User-owned tables
 *   (`saved_articles`, `read_history`, later `notes`, `outbox`) must be migrated, never dropped.
 *
 * Article rows keep the API payloads as JSON (`summary` from list endpoints, `detail`
 * from the detail endpoint) plus the few columns the app filters and sorts by. That
 * keeps the cache in step with the serializers without a column per field.
 */
const MIGRATIONS: string[] = [
  // 1 — article cache, saved articles, read history
  `
  CREATE TABLE articles (
    id            INTEGER PRIMARY KEY NOT NULL,
    edition       TEXT    NOT NULL,
    slug          TEXT    NOT NULL,
    published_at  TEXT,
    summary       TEXT    NOT NULL,
    detail        TEXT,
    fetched_at_ms INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX articles_edition_slug ON articles (edition, slug);
  CREATE INDEX articles_fetched ON articles (fetched_at_ms);

  CREATE TABLE saved_articles (
    edition     TEXT    NOT NULL,
    slug        TEXT    NOT NULL,
    article_id  INTEGER NOT NULL,
    saved_at_ms INTEGER NOT NULL,
    PRIMARY KEY (edition, slug)
  );
  CREATE INDEX saved_edition_time ON saved_articles (edition, saved_at_ms DESC);

  CREATE TABLE read_history (
    edition    TEXT    NOT NULL,
    slug       TEXT    NOT NULL,
    article_id INTEGER NOT NULL,
    read_at_ms INTEGER NOT NULL,
    PRIMARY KEY (edition, slug)
  );
  CREATE INDEX history_edition_time ON read_history (edition, read_at_ms DESC);

  CREATE TABLE meta (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // 2 — location tree for the offline ward picker (docs/DATABASE.md §2.1). A cache: the
  // whole tree is replaced on each sync, so the tables carry no foreign-key constraints.
  `
  CREATE TABLE loc_provinces (
    id      INTEGER PRIMARY KEY NOT NULL,
    name    TEXT NOT NULL,
    name_np TEXT NOT NULL,
    code    TEXT
  );

  CREATE TABLE loc_districts (
    id          INTEGER PRIMARY KEY NOT NULL,
    province_id INTEGER NOT NULL,
    name        TEXT NOT NULL,
    name_np     TEXT NOT NULL,
    code        TEXT
  );
  CREATE INDEX loc_districts_province ON loc_districts (province_id);

  CREATE TABLE loc_municipalities (
    id          INTEGER PRIMARY KEY NOT NULL,
    district_id INTEGER NOT NULL,
    name        TEXT NOT NULL,
    name_np     TEXT NOT NULL,
    code        TEXT,
    type        TEXT NOT NULL,
    total_wards INTEGER NOT NULL
  );
  CREATE INDEX loc_municipalities_district ON loc_municipalities (district_id);
  CREATE INDEX loc_municipalities_name ON loc_municipalities (name COLLATE NOCASE);

  CREATE TABLE loc_wards (
    id              INTEGER PRIMARY KEY NOT NULL,
    municipality_id INTEGER NOT NULL,
    ward_number     INTEGER NOT NULL
  );
  CREATE INDEX loc_wards_municipality ON loc_wards (municipality_id, ward_number);
  `,
];

/** Brings the database to the latest version. Safe to call on every launch. */
export async function runMigrations(): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
