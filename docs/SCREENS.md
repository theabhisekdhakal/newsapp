# Screens and Navigation — Mobile App

Screen inventory, navigation graph and what each screen reads. Routes are files under `app/`
([FOLDER_STRUCTURE.md](FOLDER_STRUCTURE.md) §2).

---

## 1. Navigation graph

```
Root stack
├── (onboarding)  — shown until prefs.onboardingDone
│     edition → location → notifications soft-ask → (tabs)
│
├── (tabs)  — bottom tab bar, MiniPlayer docked above it while audio plays
│     ├── Home         index
│     ├── Categories   categories
│     ├── Media        media
│     ├── Calendar     calendar
│     ├── Newsroom     newsroom        (phase 2, reporters only)
│     └── More         more
│
├── Pushed screens (stack, from any tab)
│     news/[slug] · news/[slug]/comments · category/[slug] · search · trending
│     media/[id] · photo-of-the-day · photo-of-the-day/[id]
│     calendar/[bsDate] · rashifal · rashifal/[sign] · team · team/[id]
│     me/* · settings · about · contact · feedback · privacy · terms
│     newsroom/* (phase 2)
│
└── Modals
      (auth)/login · (auth)/register · location picker sheet · full-screen player
```

Auth-gated screens (`me/*`, comment composer, likes, notes, newsroom) push the login modal and
return to where the reader was after success.

---

## 2. Screen inventory — phase 1 (readers)

| Screen | Route | Data | Key interactions |
|---|---|---|---|
| Choose edition | `(onboarding)/edition` | — | नेपाली / English; sets UI language |
| Set location | `(onboarding)/location` | SQLite location tree; GPS | Use my location · pick ward · skip |
| Notifications ask | `(onboarding)/notifications` | — | Soft-ask, then OS prompt |
| **Home** | `(tabs)/index` | `/news/breaking/`, `/news/banner/`, `/news/?ward=` (infinite), `/ads/?slot=home_top`, `home_side`, `/photo-of-the-day/today/`, rashifal widget | Pull to refresh; location chip opens picker; ad every 6 cards |
| Categories | `(tabs)/categories` | `/categories/` | Menu sections first, then the rest; tap → category feed |
| Category feed | `category/[slug]` | `/news/?category=<id>` (includes children) | Sub-category chips |
| Search | `search` | `/news/?search=` (debounced 400 ms) | Recent searches (kv-store) |
| Trending | `trending` | `/news/?page_size=20` ranked by views client-side | |
| **Article** | `news/[slug]` | `/news/{slug}/`, `/ads/?slot=article_inline`, `article_bottom` | Save offline · follow · share (web URL) · text size · comments · author → team profile · tags · inline images with captions |
| Comments | `news/[slug]/comments` | `/news/{slug}/comments/` | Post (pending moderation notice) |
| **Media** | `(tabs)/media` | `/media/?type=` per segment | Podcast · Radio · TV · Video |
| Media detail | `media/[id]` | `/media/{id}/` | Play in mini/full player; video fullscreen/PiP; resume position |
| Photo of the day | `photo-of-the-day`, `/[id]` | archive, detail, comments | Like (optimistic), comment, pinch-zoom, share |
| **Calendar** | `(tabs)/calendar` | `/calendar/?from=&to=` per month; local BS conversion; weather | Swipe months; today card; holidays in red; notes dots |
| Day | `calendar/[bsDate]` | `/calendar/{bs_date}/`, notes for that AD date, news about the day's event | Add note for this day |
| Rashifal | `rashifal`, `rashifal/[sign]` | `/rashifal/?period=&date=` | Daily / weekly / monthly; remember "my sign" |
| Our team | `team`, `team/[id]` | `/team/`, `/team/{id}/` | |
| **More** | `(tabs)/more` | `/me/` (if signed in) | Entry list for everything below |
| Login / Register | `(auth)/*` | auth endpoints | Email + password, Google; edition shown |
| Profile | `me` | `/me/` | Edit, location, sign out |
| Edit profile | `me/edit` | PATCH `/me/` | Avatar from camera/gallery |
| Change location | `me/location` | SQLite tree; PATCH `/me/` | |
| Saved | `me/saved` | SQLite `saved_articles` | Works offline; swipe to remove |
| Followed | `me/followed` | SQLite slugs → `/news/followed/` | "Updated" badge |
| History | `me/history` | SQLite `read_history` | Clear |
| Notifications | `me/notifications` | `/notifications/` + SQLite mirror | Mark read; tap → deep link |
| Notes | `me/notes/*` | `/notes/` + SQLite + outbox | Create/edit offline; pin to date |
| Settings | `settings` | kv-store | Edition, theme (system/light/dark), text size, 12/24 h, data saver (no autoplay, smaller images), per-type push toggles |
| About / Privacy / Terms | static | `/company-details/` | |
| Contact | `contact` | POST `/contact/` | |
| Feedback | `feedback` | POST `/feedback/` | |

## 3. Phase 2 — newsroom (reporters)

| Screen | Route | Data | Notes |
|---|---|---|---|
| My articles | `(tabs)/newsroom` | `/news/mine/` + local drafts | Status chips: draft, pending review, published, rejected (with review note), archived |
| Compose | `newsroom/new` | local draft → POST `/news/` multipart | Title/subheading/body in the edition's language, category, scope + location fields, tags, cover (camera/gallery), up to 20 inline photos with captions; "Save draft" / "Submit for review" |
| Breaking headline | `newsroom/breaking` | POST `/news/` `{is_breaking: true}`, empty body | Details added later go to review |
| Edit | `newsroom/[slug]/edit` | `/news/{slug}/`, PATCH | `keep_images` reorder |
| Review queue | `newsroom/review` | `/news/review-queue/` | District & national reporters only |
| Review article | `newsroom/review/[slug]` | `/news/{slug}/`, POST `/review/` | Approve / reject with a note |

## 4. Shared UI states

Every data-backed section implements four states: **loading** (skeleton matching the final
layout), **content**, **empty** (`EmptyState` with a next action), **error** (`ErrorState` with
retry; or silent hide for non-essential widgets like ads and weather). When offline with cached
data, show content plus the `OfflineBanner`.
