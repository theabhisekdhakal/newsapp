# Database Design — Mobile App

The app touches **two databases**:

| | Where | Owner | Role |
|---|---|---|---|
| **Server DB** | PostgreSQL behind Django | Backend | **Source of truth** for all content, accounts and user data |
| **Local DB** | SQLite on the phone (`nepaliawaz.db`) | This app | Offline cache, device-only data, and a queue of pending writes |

The local DB never invents server state. Every row in it is either a **copy** of something the
API returned, **device-only** data the server doesn't store (saved-for-offline, read history,
player positions), or a **pending write** waiting to be sent.

Contents:
1. [Server data model (what the app reads and writes)](#1-server-data-model)
2. [Local SQLite schema](#2-local-sqlite-schema)
3. [Proposed server additions for mobile](#3-proposed-server-additions)
4. [Sync rules](#4-sync-rules)
5. [Storage outside SQLite](#5-storage-outside-sqlite)
6. [Migrations and maintenance](#6-migrations-and-maintenance)

---

## 1. Server data model

Taken from the Django models in `../backend/*/models.py`. Every table also has `created_at`
and `updated_at` (`common.TimeStampedModel`). `edition` is `en` | `ne`.

```mermaid
erDiagram
    PROVINCE ||--o{ DISTRICT : has
    DISTRICT ||--o{ MUNICIPALITY : has
    MUNICIPALITY ||--o{ WARD : has
    ROLE ||--o{ USER : assigns
    WARD |o--o{ USER : "location preference"
    USER ||--o| REPORTER_PROFILE : "has (reporters)"
    USER ||--o{ NEWS : authors
    USER |o--o{ NEWS : reviews
    CATEGORY |o--o{ CATEGORY : parent
    CATEGORY ||--o{ NEWS : files
    WARD |o--o{ NEWS : "scoped to"
    NEWS }o--o{ TAG : tagged
    NEWS ||--o{ NEWS_IMAGE : has
    NEWS ||--o{ COMMENT : has
    USER ||--o{ COMMENT : writes
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ NOTE : owns
    WARD |o--o{ ADVERTISEMENT : targets
    PHOTO_OF_THE_DAY ||--o{ PHOTO_COMMENT : has
    USER ||--o{ PHOTO_COMMENT : writes
    USER }o--o{ PHOTO_OF_THE_DAY : likes

    USER {
        bigint id PK
        string email "unique per edition"
        string edition "null = superadmin"
        string login_key UK "email::edition"
        string full_name
        string full_name_np
        string phone
        image avatar
        fk role_id
        fk ward_id
    }
    REPORTER_PROFILE {
        fk user_id UK
        string level "ward|district|national|international"
        string designation
        text bio
        image photo
        json social_links
    }
    NEWS {
        bigint id PK
        string edition
        string slug "unique per edition"
        string title
        string title_np
        string subheading
        string subheading_np
        text body
        text body_np
        image cover_image
        string scope_level "ward|district|province|national|international"
        string status "draft|pending_review|published|rejected|archived"
        bool is_breaking
        bool is_banner
        bool is_emergency
        datetime published_at
        int views
        string details_status
    }
    CATEGORY {
        bigint id PK
        string edition
        string slug "unique per edition"
        string name
        string name_np
        fk parent_id
        bool show_in_menu
        int menu_order
    }
    COMMENT {
        bigint id PK
        text body
        string status "pending|approved|rejected"
    }
    MEDIA_CONTENT {
        bigint id PK
        string edition
        string type "podcast|radio|tv|video"
        string title
        string title_np
        url file_url
        url stream_url
        int duration "seconds"
        image thumbnail
        datetime published_at
    }
    CALENDAR_DAY {
        bigint id PK
        string bs_date UK "2082-05-18"
        date ad_date
        string tithi
        string event
        bool is_holiday
    }
    RASHIFAL {
        bigint id PK
        string sign "mesh..meen"
        string period "daily|weekly|monthly"
        date date
        text prediction_np
        text prediction_en
    }
    ADVERTISEMENT {
        bigint id PK
        string edition
        string slot "home_top|home_side|article_inline|article_bottom"
        image image
        int width
        int height
        url link_url
        date start_date
        date end_date
    }
    NOTIFICATION {
        bigint id PK
        string edition
        string type "news|comment|system|ad"
        string title
        text message
        bool is_read
    }
    NOTE {
        bigint id PK
        string title
        text body
        date date "AD, optional"
    }
```

Also on the server, not shown: `Tag`, `NewsImage(caption, caption_np, order)`,
`PhotoOfTheDay(image, location, location_np, published_at)`, `Feedback`, `Enquiry`, and the
single-row `CompanyDetails` (site name, logos, tagline, social links).

### 1.1 What the mobile app does with each server table

| Server table | Mobile reads | Mobile writes | Cached locally in |
|---|---|---|---|
| Province / District / Municipality / Ward | ✅ full tree | — | `loc_*` tables |
| User / Role / ReporterProfile | `/me/`, `/team/` | `PATCH /me/`, register | query cache |
| Category | ✅ tree per edition | — | `categories` |
| News (+ Tag, NewsImage) | feed, breaking, banner, followed, detail | (phase 2) reporter create/update/submit, review | `articles` |
| Comment | approved per article | create (pending) | — (always fresh) / `outbox` |
| MediaContent | list, detail | — | query cache; `media_progress` |
| PhotoOfTheDay / PhotoComment | today, archive, detail, comments | like/unlike, comment | query cache / `outbox` |
| CalendarDay | month range, day | — | `calendar_days` |
| Rashifal | per date / period | — | `rashifal` |
| Advertisement | live ads per slot | click | query cache / `outbox` |
| Notification | inbox | mark read | `notifications` |
| Note | own notes | create / update / delete | `notes` + `outbox` |
| Feedback / Enquiry | — | create | `outbox` |
| CompanyDetails | branding, contact | — | kv-store (planned) |

---

## 2. Local SQLite schema

Engine: `expo-sqlite`, plain SQL. Schema lives in `src/db/migrations.ts` (versioned with
`PRAGMA user_version`); on open: `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`. All
writes go through `serialWrite()` (`src/db/client.ts`) so overlapping transactions from queries
finishing together can't collide on the single connection.

**Status:** schema version 1 is built — `articles`, `saved_articles`, `read_history`, `meta`
(§2.2, §2.3, §2.8). The other tables below are the design for later phases.

Conventions:
- **Server ids are kept as-is** (`server_id`) so rows can be matched to API responses. Rows
  created offline before the server knows them use a `local_id` (UUID v4) as their key.
- **Timestamps** are ISO-8601 strings in UTC (as the API returns them), except `*_at_ms`
  bookkeeping columns, which are integer epoch milliseconds for cheap comparisons.
- **Edition** is a column wherever the server data is edition-scoped.
- **JSON columns** hold API payloads or nested objects the app only displays and never queries
  by. Only columns used to filter, join or sort are real columns.

```mermaid
erDiagram
    LOC_PROVINCES ||--o{ LOC_DISTRICTS : has
    LOC_DISTRICTS ||--o{ LOC_MUNICIPALITIES : has
    LOC_MUNICIPALITIES ||--o{ LOC_WARDS : has
    CATEGORIES ||--o{ ARTICLES : files
    ARTICLES ||--o| SAVED_ARTICLES : "saved offline"
    ARTICLES ||--o{ READ_HISTORY : read
    NOTES ||--o{ OUTBOX : "pending ops"
    NEWSROOM_DRAFTS ||--o{ NEWSROOM_DRAFT_IMAGES : has
```

### 2.1 Location reference data

Nepal's hierarchy: 7 provinces, 77 districts, ~753 municipalities, ~6,743 wards — a few hundred
KB. Stored in full so the ward picker and GPS matching work offline.

| Table | Columns | Keys / indexes |
|---|---|---|
| `loc_provinces` | `id` int, `name`, `name_np`, `code` | PK `id` |
| `loc_districts` | `id`, `province_id` → provinces, `name`, `name_np`, `code` | PK `id`; idx `province_id` |
| `loc_municipalities` | `id`, `district_id` → districts, `name`, `name_np`, `type`, `total_wards` | PK `id`; idx `district_id`; idx `name COLLATE NOCASE` |
| `loc_wards` | `id`, `municipality_id` → municipalities, `ward_number` | PK `id`; unique (`municipality_id`, `ward_number`) |

✅ Migration 2. Filled by `features/locations/sync.ts` from the companion API's
`/locations/tree/`. The last sync time is `meta.locations_synced_at_ms`; the stored tree's
version is `meta.locations_version` (its presence means the tree is complete).

### 2.2 Content cache

**`categories`** — the category tree per edition.

| Column | Type | Notes |
|---|---|---|
| `id` | int | Server id, PK |
| `edition` | text | `en` / `ne` |
| `slug` | text | unique with `edition` |
| `name`, `name_np` | text | |
| `parent_id` | int, null | self reference |
| `show_in_menu` | int (bool) | |
| `menu_order` | int | |

Index: (`edition`, `show_in_menu`, `menu_order`).

**`articles`** ✅ — every article the app has shown in a list or opened. Stores the API payloads
as JSON, so the cache always has exactly the serializer's fields with no column-by-column
mapping to keep in step.

| Column | Type | Notes |
|---|---|---|
| `id` | int | Server id, PK |
| `edition` | text | `en` / `ne` |
| `slug` | text | unique with `edition` |
| `published_at` | text, null | ISO — for sorting |
| `summary` | json | `NewsListSerializer` payload. From list endpoints; derived from the detail when only that was fetched |
| `detail` | json, null | `NewsDetailSerializer` payload once the article was opened |
| `fetched_at_ms` | int | Last time the server confirmed this row — drives pruning |

Indexes: unique (`edition`, `slug`); (`fetched_at_ms`). Upserts go `ON CONFLICT(id) DO UPDATE`
(never `INSERT OR REPLACE`, which would delete the row and lose a stored `detail`); a different
id holding the same (`edition`, `slug`) is removed first.

The feed **order** is not stored here — the server ranks by location, and the query cache keeps
the ordered id list per page. `articles` is the row store those lists point into.

### 2.3 Device-only reader data

These have **no server equivalent today** (the web keeps followed slugs in a cookie and has no
saved/history at all).

**`saved_articles`** ✅ — "Save for offline". Saving stores the full detail in `articles`; a saved
article is never pruned. Joined to `articles` on (`edition`, `slug`) rather than by foreign key,
so replacing an article row never cascades into the reader's saved list. (Prefetching images to
disk is planned.)

| Column | Type | Notes |
|---|---|---|
| `edition` | text | PK part |
| `slug` | text | PK part |
| `article_id` | int | Server id at save time |
| `saved_at_ms` | int | |

PK (`edition`, `slug`). Index (`edition`, `saved_at_ms` DESC).

**`followed_stories`** — stories the reader follows for updates (the web's "Follow story").
Mirrors the backend limit: **max 20 per edition**, refreshed through
`GET /news/followed/?slugs=a,b,c`.

| Column | Type | Notes |
|---|---|---|
| `edition` | text | PK part |
| `slug` | text | PK part |
| `followed_at_ms` | int | |
| `last_seen_updated_at` | text, null | Server `updated_at` the reader last saw — newer = "updated" badge |

**`read_history`** ✅ — "Recently read". Capped at 500 rows.

| Column | Type | Notes |
|---|---|---|
| `edition`, `slug` | text | PK — re-reading updates the row |
| `article_id` | int | |
| `read_at_ms` | int | |

Index (`edition`, `read_at_ms` DESC). (Scroll-depth `progress` is planned.)

**`media_progress`** — podcast/video resume position.

| Column | Type | Notes |
|---|---|---|
| `media_id` | int | PK |
| `position_sec` | int | |
| `duration_sec` | int, null | |
| `completed` | int (bool) | |
| `updated_at_ms` | int | |

### 2.4 Calendar and rashifal

**`calendar_days`** — server `CalendarDay` rows, fetched a month at a time
(`/calendar/?from=&to=`, ≤ 62 days).

| Column | Type | Notes |
|---|---|---|
| `bs_date` | text | PK, `2082-05-18` |
| `ad_date` | text | `YYYY-MM-DD`; unique index |
| `tithi` | text | Nepali |
| `event` | text | |
| `is_holiday` | int (bool) | |
| `fetched_at_ms` | int | |

**`rashifal`**

| Column | Type | Notes |
|---|---|---|
| `sign` | text | PK part |
| `period` | text | PK part — daily / weekly / monthly |
| `date` | text | PK part, Nepal-local date |
| `prediction_np` | text | |
| `prediction_en` | text | |
| `source` | text | `freehoroscopeapi` / `api_ninjas` / `generator` |
| `fetched_at_ms` | int | |

Rashifal text for English may be replaced server-side during the day (generator → live API), so
today's rows are refetched when stale (5 min) even though they exist locally.

### 2.5 User-owned synced data

**`notes`** — local mirror of the reader's notes, editable offline.

| Column | Type | Notes |
|---|---|---|
| `local_id` | text | PK (UUID); stable across sync |
| `server_id` | int, null | Null until the create is synced; unique |
| `user_id` | int | Notes belong to one account; switching account hides others |
| `title` | text | |
| `body` | text | |
| `date` | text, null | AD date pinning it to a calendar day |
| `server_updated_at` | text, null | Last server `updated_at` seen |
| `local_updated_at_ms` | int | |
| `sync_state` | text | `synced` / `pending_create` / `pending_update` / `pending_delete` / `conflict` |

Indexes: (`user_id`, `date`); (`user_id`, `local_updated_at_ms` DESC).

**`notifications`** — inbox mirror for the badge count and offline viewing.

| Column | Type | Notes |
|---|---|---|
| `id` | int | Server id, PK |
| `user_id` | int | |
| `edition` | text | |
| `type` | text | news / comment / system / ad |
| `title`, `message` | text | |
| `is_read` | int (bool) | Optimistically set on open |
| `created_at` | text | |
| `payload` | json, null | Deep-link data from the push (slug/id), once the backend sends it |

Index (`user_id`, `edition`, `is_read`, `created_at` DESC).

### 2.6 Outbox — pending writes

One row per write made while offline (or that failed transiently). Drained in `id` order.

| Column | Type | Notes |
|---|---|---|
| `id` | int | autoincrement PK — the order of execution |
| `op` | text | `note.create` · `note.update` · `note.delete` · `comment.create` · `photo.like` · `photo.unlike` · `photo.comment` · `ad.click` · `feedback.create` · `enquiry.create` |
| `edition` | text, null | For editioned endpoints |
| `user_id` | int, null | Ops for a signed-out account are dropped, not sent under another |
| `entity_local_id` | text, null | e.g. the note's `local_id`, so later ops can be collapsed |
| `payload` | json | Request body |
| `attempts` | int | |
| `next_attempt_at_ms` | int | Backoff: 5 s · 30 s · 2 min · 10 min · 1 h |
| `status` | text | `queued` / `in_flight` / `failed` |
| `last_error` | text, null | |
| `created_at_ms` | int | |

Collapsing rules applied when enqueuing: an `update` after a not-yet-sent `create` merges into
the create; a `delete` of a never-synced note removes both rows; `like` followed by `unlike`
cancels out.

### 2.7 Newsroom drafts (phase 2 — reporters)

Lets a field reporter write with no signal and submit later. **Submission itself is online-only**
(`POST /news/` multipart), started by the reporter.

**`newsroom_drafts`**

| Column | Type | Notes |
|---|---|---|
| `local_id` | text | PK (UUID) |
| `server_slug` | text, null | Set once created on the server |
| `user_id` | int | |
| `edition` | text | The reporter's edition |
| `title`, `title_np`, `subheading`, `subheading_np` | text | |
| `body`, `body_np` | text | |
| `category_id` | int, null | |
| `scope_level` | text | |
| `ward_id` | int, null | |
| `tag_ids` | json | |
| `is_breaking`, `is_banner` | int (bool) | Same rules as the web form (banner needs cover; not both) |
| `cover_uri` | text, null | Local file URI (copied into the app's document dir) |
| `upload_state` | text | `local` / `uploading` / `uploaded` / `error` |
| `updated_at_ms` | int | |

**`newsroom_draft_images`** — inline photos (max 20, as on the server).

| Column | Type | Notes |
|---|---|---|
| `id` | int | autoincrement PK |
| `draft_local_id` | text | → drafts ON DELETE CASCADE |
| `uri` | text | Local file URI |
| `caption`, `caption_np` | text | |
| `order` | int | |

### 2.8 `meta`

Key/value bookkeeping that belongs with the data it describes (so it is wiped with the DB):

| key | example |
|---|---|
| `schema_version` | `4` |
| `locations_synced_at_ms` | `1764400000000` |
| `last_prune_at_ms` | … |

### 2.9 Where the schema lives

`src/db/migrations.ts` holds the ordered SQL; `runMigrations()` runs at startup (before the
first screen) and applies every entry above the database's `user_version`, each in its own
transaction. Domain access goes through each feature's `repo.ts` (e.g.
`src/features/news/repo.ts`), never raw SQL in components or screens.

---

## 3. Proposed server additions

Mobile features that need new server tables. Detail and endpoints in
[BACKEND_CHANGES.md](BACKEND_CHANGES.md).

**`devices.Device`** — push targets (required for push notifications).

| Field | Type | Notes |
|---|---|---|
| `id` | PK | |
| `user` | FK → User, null | Null = anonymous reader (still gets breaking news) |
| `token` | CharField(255), unique | Expo push token (`ExponentPushToken[...]`) or FCM token |
| `provider` | choices `expo` / `fcm` / `apns` | |
| `platform` | choices `android` / `ios` | |
| `edition` | `en` / `ne` | Which edition's pushes it wants |
| `ward` | FK → Ward, null | For local breaking-news targeting |
| `app_version` | CharField(20) | |
| `locale` | CharField(10) | |
| `push_breaking`, `push_news`, `push_comments` | Bool, default True | Per-device notification preferences |
| `is_active` | Bool | Set False when the provider reports the token invalid |
| `last_seen_at` | DateTime | Updated on each app start |

Indexes: (`edition`, `is_active`), (`ward`), (`user`).

**`Notification.data`** — add `JSONField(default=dict)` so an inbox row carries its deep-link
target (`{"slug": "...", "edition": "ne"}`), matching the push payload.

**`common.AppConfig`** (single row, like `CompanyDetails`) — `min_supported_version_android`,
`min_supported_version_ios`, `latest_version`, `maintenance_message(_np)`.

**Optional, later:** `news.Bookmark(user, news)` to sync saved articles across devices and
the web. Until then `saved_articles` is device-only by design.

---

## 4. Sync rules

| Data | Direction | Strategy | Conflict rule |
|---|---|---|---|
| Location tree | server → device | Full download, replace on refresh (> 30 days) | Server wins |
| Categories | server → device | Replace the edition's rows on each fetch | Server wins |
| Articles | server → device | Upsert by (`edition`, `slug`) from every list/detail response | Server wins; a 404 on detail deletes the row unless saved (then marked "no longer available") |
| Calendar / rashifal | server → device | Upsert by natural key | Server wins |
| Notifications | server → device; read-state device → server | Upsert; `mark_read` sent immediately (outbox if offline) | `is_read = true` wins |
| Notes | both ways | Outbox for writes; pull `GET /notes/` on open and reconcile by `server_id` | **Last write wins by timestamp**, but a server row edited elsewhere while a local edit is pending becomes `conflict`: both versions kept, the user picks |
| Followed stories | device → server read | Device holds the slug list; server returns current state | — |
| Saved, history, media progress | device only | — | — |
| Reporter drafts | device → server on submit | Online-only multipart create/update | Server response replaces draft; draft deleted after success |

---

## 5. Storage outside SQLite

| Store | Keys | Contents |
|---|---|---|
| **SecureStore** | `auth.en`, `auth.ne` | `{access, refresh, userId}` JSON |
| **kv-store** (`expo-sqlite/kv-store`) ✅ | `prefs.v1` | `{edition, ward (id + names), theme, textScale, onboardingDone}` — read synchronously at startup |
| **kv-store** (planned) | `branding`, `me.<edition>`, `rq-cache` | Company details; last `/me/` for instant render; dehydrated query cache |
| **File system** | `documentDirectory/newsroom/` | Reporter draft photos |
| **expo-image disk cache** | managed | Cover and inline images; saved articles' images pinned by prefetch |

---

## 6. Migrations and maintenance

- **Schema changes** are a new entry appended to `MIGRATIONS` in `src/db/migrations.ts`,
  applied at startup by `runMigrations()` before any screen renders. Never edit an entry that
  has shipped; add a new one.
- **Cache tables are disposable.** If a migration fails, the app may drop and recreate
  `articles`, `categories`, `calendar_days`, `rashifal`, `loc_*` and refetch. It must
  **never** drop `notes`, `outbox`, `saved_articles`, `followed_stories` or `newsroom_*`
  without migrating them.
- **Pruning** (`src/db/maintenance.ts`, at most once a day on foreground):
  - `articles` not saved, not followed and `fetched_at_ms` older than 14 days → delete
  - `articles` beyond 2,000 rows → delete oldest unsaved
  - `read_history` beyond 500 rows → delete oldest
  - `calendar_days` older than 13 months before today → delete
  - `rashifal` older than 7 days → delete
  - `outbox` rows `failed` for more than 30 days → delete
- **Sign-out** deletes that account's `notes`, `notifications` and its `outbox` rows. Content
  caches stay.
- **Edition switch** deletes nothing; queries filter by edition.
