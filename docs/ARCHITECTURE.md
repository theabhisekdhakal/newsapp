# Architecture — News Portal Mobile App (React Native)

> Companion to `../backend/claude.md` (product brief), `../backend/ARCHITECTURE.md` (the API
> this app consumes) and `../frontend/ARCHITECTURE.md` (the web client). This document is the
> design for the **third client of the same API**: the React Native app for Android and iOS.
>
> Related docs in this folder: [FOLDER_STRUCTURE.md](FOLDER_STRUCTURE.md) ·
> [DATABASE.md](DATABASE.md) · [API_INTEGRATION.md](API_INTEGRATION.md) ·
> [SCREENS.md](SCREENS.md) · [BACKEND_CHANGES.md](BACKEND_CHANGES.md) ·
> [ROADMAP.md](ROADMAP.md)

---

## 1. What the app is

The mobile app of **Nepali Awaz**, the location-aware news portal for Nepal. Its job is the
same as the website's for readers:

```
Ward news → District news → Provincial news → National news → International news
```

plus breaking news, banner stories, categories, podcasts / radio / TV / video, photo of the
day, the Bikram Sambat (BS) calendar, daily rashifal, personal notes and notifications.

What the phone adds that the web can't do well:

| Capability | Why it matters here |
|---|---|
| Push notifications | Breaking news and comment replies reach the reader without opening the app |
| Offline reading | Saved articles, the last feed, the calendar and rashifal work on a weak/no connection — common outside the valley |
| Background audio | Radio and podcasts keep playing with the screen off, with lock-screen controls |
| Device location | One tap to set the reader's ward (GPS → nearest municipality), instead of four dropdowns |
| Camera / gallery (phase 2) | Field reporters file a story with photos straight from the phone |

---

## 2. Architectural style: a thick client of a headless API

The Django backend is **headless and presentation-free** (`backend/ARCHITECTURE.md` §5). It
returns raw JSON, ISO timestamps, both language fields, and base image URLs. The mobile app
owns *all* presentation, exactly like the web does — but unlike the web it has no server of its
own in between:

```
          ┌──────────────── Phone ────────────────┐
          │                                        │
          │  Screens (Expo Router)                 │
          │      │                                 │
          │  Feature hooks (TanStack Query)        │
          │      │            │                    │
          │  API client    Local DB (SQLite)       │
          │  (fetch + JWT) + kv-store + SecureStore│
          └──────┼─────────────────────────────────┘
                 │ HTTPS, Authorization: Bearer <access>
                 ▼
         CDN (Cloudflare) → Nginx → Django API /api/v1/  (same endpoints the web uses)
                                     │
                     PostgreSQL · Redis · Celery ──► Push provider (Expo / FCM / APNs)
```

**Companion API (`backend/`, decision 10).** Mobile-only features that would otherwise need
changes to the live Django backend — app config / force-update, push device registration, the
one-call location tree — live in a small separate Django service in `mobile-app/backend/`.
It sits *beside* the live API, never in front of it: the phone still calls Django directly for
everything else. It has its own database, only ever sends GET requests to the live API, and
identifies users by asking the live `/me/` (it never holds Django's signing key). In the app,
`apiFetch(path, { service: 'mobile' })` targets it. See `backend/README.md`.

Consequences of "no BFF":

1. **The phone calls Django directly.** CORS does not apply to native HTTP clients, so the
   backend needs no CORS change for the app. (It still needs one small set of additions —
   see [BACKEND_CHANGES.md](BACKEND_CHANGES.md).)
2. **The phone holds the JWTs.** They live in the OS keychain/keystore via
   `expo-secure-store`, never in AsyncStorage or the kv-store. This is the approach the backend brief
   specifies for mobile (`backend/claude.md` §10).
3. **The phone does the caching the Next.js server does for the web.** TanStack Query is the
   in-memory cache with per-endpoint stale times matching the web's revalidate table; SQLite
   and the kv-store make the useful parts survive an app restart and offline use.

### 2.1 Rules carried over unchanged from the backend and web

1. **One API, no mobile-only endpoints for the same data.** If a screen needs a smaller
   payload, that is a serializer discussion with the backend, not a workaround here.
2. **RBAC is never re-implemented.** The app hides buttons for UX; Django's permission classes
   are the boundary. A reporter screen that renders is not proof the user may use it — the
   API's 403 is.
3. **Formatting happens in one place.** Relative time, BS date conversion, Devanagari numerals,
   duration, and bilingual field choice live in `src/lib/format.ts` and nowhere else.
4. **Bilingual fields pass through untouched.** Types keep both `title` and `title_np`; the
   `pick()` helper chooses at render time.
5. **Business rules stay on the server.** The location-ranked ordering, comment moderation,
   the review flow, which ads are live — the app displays them, it does not decide them.

---

## 3. Technology choices

| Concern | Choice | Why |
|---|---|---|
| Framework | **React Native 0.88 via Expo SDK 58, TypeScript strict, React Compiler on** | One codebase for Android and iOS; EAS builds and OTA updates; the web team already writes React + TS |
| Workflow | **Expo Go first**, development build once a native-only module is added | Everything in phase 1 runs in Expo Go, so the app can be tried on a phone with no Android SDK. Track-player and Google Sign-In (later) need a dev build |
| Navigation | **Expo Router** (file-based, routes in `src/app/`) | Same mental model as the web's App Router; deep links come free from the file tree |
| Server state | **TanStack Query v5** | Caching, background refetch, infinite scroll, retry, offline-aware — replaces Next's fetch cache |
| Client state | **Zustand** (small stores) | Session, edition, ward, theme, player state — no boilerplate |
| Local database | **expo-sqlite** with versioned SQL migrations (`PRAGMA user_version`) | Offline articles, saved stories, read history; later notes outbox and location tree — see [DATABASE.md](DATABASE.md). No ORM: the schema is small and an ORM's codegen added tooling without much benefit |
| Key-value storage | **expo-sqlite/kv-store** (synchronous API) | Preferences read synchronously at startup; works in Expo Go, unlike MMKV |
| Secrets | **expo-secure-store** | JWT pairs in Keychain (iOS) / Keystore-backed storage (Android) |
| HTTP | Native `fetch` wrapped in `src/api/client.ts` | Mirrors the web's `apiFetch()`; no axios needed |
| Forms + validation | **react-hook-form + zod** | Login, register, comments, notes, feedback, reporter editor |
| Images | **expo-image** | Disk + memory cache, blurhash/placeholder, progressive load |
| Article body | `react-native-render-html` (if the body is HTML) or a paragraph renderer (if plain text) | The web's `ArticleBody` splits on paragraphs and interleaves `NewsImage`s — same rule here |
| Audio (radio, podcast) | **react-native-track-player** | Background playback, lock-screen + notification controls, HLS/Icecast streams |
| Video / TV | **expo-video** | HLS live streams, fullscreen, picture-in-picture |
| Push | **expo-notifications** (Expo push service; FCM/APNs underneath) | One token type for both platforms; can switch to raw FCM later |
| Location | **expo-location** | GPS → reverse geocode → ward suggestion |
| Google Sign-In | **@react-native-google-signin/google-signin** | Returns a Google ID token; the backend's `/auth/google/` already verifies those |
| i18n (UI strings) | Typed two-language dictionary (`src/i18n/strings.ts`) + `useT()` | Only two languages, chosen by the edition; a missing Nepali key is a compile error. No library needed |
| BS dates | **nepali-datetime** (pure JS, already used by the web) | AD ↔ BS conversion and Devanagari formatting on device |
| Styling | `StyleSheet` + a small theme module (tokens), light/dark | No runtime styling library to fight; tokens mirror the web's Tailwind palette |
| Lists | **@shopify/flash-list** | Long feeds without jank on low-end Android |
| Crash/error reporting | **Sentry** (`@sentry/react-native`) | Release health per build |
| Tests | Jest + React Native Testing Library; **Maestro** for E2E flows | |
| CI/CD | **EAS Build / Submit / Update** | Store builds and over-the-air JS updates per channel |

Not used, on purpose: Redux (Query + Zustand cover it), Realm/WatermelonDB (our offline needs
are a cache plus a small outbox, not multi-master sync), a WebView-wrapped website (no push,
no offline, poor scroll performance).

> **Note on the panchang library.** The web's `nepali-calendar-panchang` reads its data files
> with Node's `fs` and **cannot run in React Native**. Tithi/event/holiday comes from the
> backend's `/calendar/` endpoints; the extra panchang fields (yoga, karana, nakshatra,
> sunrise) need a backend endpoint — see [BACKEND_CHANGES.md](BACKEND_CHANGES.md) §5.

---

## 4. Layered structure

```
┌──────────────────────────────────────────────────────────────────┐
│ app/            Routes / screens (Expo Router). Thin: compose      │
│                 hooks + components, no fetch, no business logic.   │
├──────────────────────────────────────────────────────────────────┤
│ src/components/ Presentational components grouped by domain.       │
│                 Props in, JSX out. No API calls.                   │
├──────────────────────────────────────────────────────────────────┤
│ src/features/<domain>/   One folder per backend app:              │
│     types.ts   — mirror of that app's serializers                  │
│     api.ts     — endpoint functions (call src/api/client only)     │
│     hooks.ts   — useQuery / useMutation wrappers + query keys      │
│     repo.ts    — local-DB reads/writes for that domain (optional)  │
├──────────────────────────────────────────────────────────────────┤
│ src/api/        HTTP client, envelope unwrapping, errors,          │
│                 token refresh, QueryClient + persister             │
│ src/db/         SQLite connection, SQL migrations, maintenance     │
│ src/stores/     Zustand stores (session, preferences, player)      │
│ src/services/   Device integrations: push, player, location,      │
│                 deep links, sync/outbox, analytics                 │
│ src/lib/        Pure helpers: format, edition, bs-date, html       │
└──────────────────────────────────────────────────────────────────┘
```

Dependency rule: **arrows only point down.** A component never imports `src/api`; a feature
never imports a screen; `src/lib` imports nothing from the app. ESLint's
`import/no-restricted-paths` enforces it.

`src/features/` mirrors the backend's apps one-to-one (`locations`, `accounts`, `news`,
`media` ← `media_content`, `calendar` ← `calendar_app`, `ads`, `notifications`, `feedback`,
`notes`, plus `devices` once the backend adds it), exactly as the web does. When the API
contract for a domain changes, there is one folder to update in each client.

---

## 5. Editions and language

The portal is **two independently run editions**, not one site with a language toggle:
`en` (English) and `ne` (Nepali). Content, categories, accounts, ads, media and notifications
are all per edition; locations and the calendar are shared.

How the app models that:

- **Edition is chosen on first launch** (onboarding) and stored in the preferences store
  (kv-store). It can be switched in Settings. Default suggestion: `ne` if the device locale is
  Nepali, else `en`.
- **Every edition-scoped request carries `?edition=`** — the API 400s without it on lists, and
  a news slug is only unique within an edition. The API client adds it automatically for
  endpoints marked `editioned` in `src/api/endpoints.ts`.
- **UI chrome follows the edition** (Nepali edition → Nepali UI strings + Devanagari numerals),
  via i18next.
- **Accounts are per edition.** The same email can hold one account in each. The app keeps a
  token pair per edition in SecureStore (`auth.en`, `auth.ne`). Switching edition switches the
  active session; the other stays signed in.
- **Spelling.** Django spells Nepali `ne`; the web's URLs spell it `np`. The app uses `ne`
  everywhere internally; only the deep-link parser maps `np → ne` for web links
  (`https://nepaliawaz.com/np/news/<slug>`).
- **Changing edition clears edition-scoped caches** (TanStack Query keys all start with the
  edition, so it is a key change, not a manual wipe) but **not** saved articles — those are
  stored with their edition and filtered by it.

---

## 6. Authentication and session

### 6.1 Flows (all existing endpoints)

| Flow | Endpoint | Notes |
|---|---|---|
| Register | `POST /auth/register/` | Returns `{user, access, refresh}` — straight into a session, no second call |
| Email login | `POST /auth/login/` `{email, password, edition}` | Edition-aware; a superadmin's edition-less account also works here |
| Google | `POST /auth/google/` `{credential, edition}` | `credential` = ID token from native Google Sign-In, requested with the **web** client ID as `webClientId`, so its `aud` matches the backend's `GOOGLE_CLIENT_ID` |
| Refresh | `POST /auth/refresh/` `{refresh}` | **Rotates**: returns a new pair and blacklists the old refresh token |
| Logout | `POST /auth/logout/` `{refresh}` | Blacklists the refresh token; app also unregisters the push token for this account |
| Profile | `GET/PATCH /me/` | `ward` here is the reader's location preference |

Token lifetimes are the backend's: access 30 min, refresh 7 days (`SIMPLE_JWT`).

### 6.2 Storage

```
SecureStore   auth.en  = {"access": "...", "refresh": "..."}
              auth.ne  = {...}
kv-store      prefs.v1 = {edition, ward, theme, …}   (not secret)
```

The access token is also held in memory (the session store) so requests don't hit the keychain
each time.

### 6.3 Refresh — single flight

Because refresh tokens rotate and each works once, **two concurrent refreshes would log the
user out** (the second one presents a blacklisted token). `src/api/auth-refresh.ts` therefore:

1. Before a request, if the access token expires within 60 s, refresh first.
2. On a `401` from an authenticated request, refresh once and replay the request once.
3. All callers share **one in-flight refresh promise** per edition (a mutex). Whoever arrives
   while it runs awaits the same promise.
4. Persist the new pair to SecureStore **before** resolving, so a crash can't leave the old,
   already-blacklisted refresh token on disk.
5. A refresh that Django rejects (`401`) signs that edition out locally and routes to login
   only if the current screen requires auth. A network failure leaves the session untouched.
6. On app foreground (`AppState` → `active`) run step 1 proactively.

### 6.4 Roles in the app

| Role | Mobile scope |
|---|---|
| Reader | Everything in [SCREENS.md](SCREENS.md) phase 1 |
| Reporter (ward / district / national / international) | "Newsroom" tab: own articles by status (with the reviewer's note), compose/edit with a cover photo, save draft / submit for review, breaking headline and its details, delete; district/national reporters also get the review queue (approve / reject with a note) |
| Superadmin | Everything a reporter has, publishing directly (and archive / re-publish), plus an Admin hub: review queue across both editions, all articles, comment moderation, users (role, reporter level, activate/deactivate) and the enquiries inbox. Ads, categories, company details, photo of the day and creating reporter accounts stay on the web dashboard |

`features/accounts/roles.ts#capabilitiesOf` turns `/me/` (`role.name`,
`reporter_profile.level`) into `canWrite` / `canReview` / `isSuperadmin`; the tab bar, More
screen and `AdminOnly` read it. That is UX only — the server re-checks every request.
A superadmin signs in through the normal edition login (Django falls back to their
edition-less account); their lists mix both editions, so newsroom calls pass the
article's own `?edition=` while the token stays the session's.

---

## 7. Data flow and caching

### 7.1 Server state — TanStack Query

Every API read is a query; every write is a mutation. Query keys are built by factory functions
in each feature's `hooks.ts` and **always begin with the edition** for edition-scoped data:

```ts
newsKeys.feed(edition, wardId)          // ['ne', 'news', 'feed', 1043]
newsKeys.detail(edition, slug)          // ['ne', 'news', 'detail', 'budget-2083']
locationKeys.wards(municipalityId)      // ['locations', 'wards', 57]   (not editioned)
```

Stale times mirror the web's revalidate table (`frontend/ARCHITECTURE.md` §4) so both clients
put the same load on the backend:

| Data | staleTime | gcTime | Persisted to disk |
|---|---|---|---|
| Feed (`/news/`), breaking, banner | 60 s | 1 h | yes (first page) |
| Article detail | 5 min | 24 h | yes (also written to SQLite) |
| Categories | 1 h | 7 d | yes |
| Locations | 24 h | ∞ (reference data lives in SQLite) | SQLite |
| Media list/detail | 5 min | 24 h | yes |
| Calendar month, rashifal | until local midnight NPT | 7 d | SQLite |
| Ads per slot | 5 min | 1 h | yes |
| Photo of the day | 5 min | 24 h | yes |
| `/me/`, notifications, notes, comments | 0 (always revalidate) | 1 h | notes → SQLite; rest no |

Refetch triggers: app foreground, screen focus (`useFocusEffect` + `refetchOnWindowFocus`
mapped to `AppState`), network reconnect (`onlineManager` wired to NetInfo), pull-to-refresh.

### 7.2 Persisted state — three stores, three purposes

| Store | Holds | Why this one |
|---|---|---|
| **SecureStore** | JWT pairs | Hardware-backed, encrypted |
| **kv-store** (`expo-sqlite/kv-store`) | Preferences, feature flags | Synchronous reads at startup → no flash of default theme/edition |
| **SQLite** | Anything relational, queryable or user-authored: saved articles, followed stories, read history, notes + outbox, reporter drafts, location tree, calendar/rashifal, notifications | Survives cache eviction; filters/sorts locally; offline writes |

Full schema: [DATABASE.md](DATABASE.md).

### 7.3 Offline writes — the outbox

Writes that a reader may make offline go to the `outbox` table instead of failing:
creating/editing/deleting a note, posting a comment, liking a photo, sending feedback.
`src/services/sync/outbox.ts` drains it in order when connectivity returns (NetInfo) and on
foreground, with exponential backoff, and marks rows `failed` after 5 attempts or on a 4xx
(validation errors are shown to the user, not retried). Auth, reporter submissions and reviews
are **online-only** — they change server state other people act on.

---

## 8. Location — the defining feature

1. **Onboarding asks once.** Options: "Use my location" or "Choose manually" or "Skip"
   (national feed).
2. **Use my location:** `expo-location` foreground permission → coordinates → reverse geocode
   (on-device `Location.reverseGeocodeAsync`, falling back to Nominatim with a generic
   User-Agent) → match the municipality/district name against the **local** location tree in
   SQLite → prefill the picker at municipality level; the reader confirms the ward number
   (GPS can't know ward boundaries reliably). Coordinates are never sent to Django.
3. **Choose manually:** cascading Province → District → Municipality → Ward picker reading the
   SQLite location tree (searchable, works offline). The tree is fetched once
   (`page_size=100`, paginated through) and refreshed when older than 30 days.
4. **Storage:** the ward (id + names) in the kv-store always; if signed in, also `PATCH /me/ {ward}` so the
   web and other devices share it. On login, the server's `me.ward` wins if set.
5. **Feed request:** `GET /news/?edition=..&ward=<wardId>` — the server does the
   ward → district → province → national → international ranking. The app never reorders it.

---

## 9. Push notifications

The backend has a `Notification` model and inbox endpoints, but **no device-token model and no
push sender yet** — see [BACKEND_CHANGES.md](BACKEND_CHANGES.md) §1. Design once that lands:

```
App start / login ──► expo-notifications.getExpoPushTokenAsync()
                 ──► POST /devices/ {token, platform, edition, ward, app_version, locale}
Logout          ──► DELETE /devices/{token}/
Django event (publish breaking, comment approved, system msg)
      ──► create Notification row (inbox) ──► Celery task ──► Expo push API (batched, 100/req)
Tap notification ──► payload {type, edition, slug | id} ──► deep link router ──► screen
```

- Ask for permission **after** the reader has seen value (after onboarding, or when they tap
  "Follow" on a story), not on first launch — iOS allows one system prompt.
- Android channels: `breaking` (high importance), `news`, `comments`, `system`.
- Topic targeting (breaking for my district) is resolved server-side from the device row's
  `edition` + `ward`; the app does not subscribe to topics itself.
- Anonymous readers can receive breaking news: a device row may have no user.

---

## 10. Deep linking

Expo Router maps URLs to screens from the file tree. Supported entry points:

| Source | Example | Screen |
|---|---|---|
| Custom scheme | `nepaliawaz://news/budget-2083?edition=ne` | Article |
| Web link (App Links / Universal Links) | `https://nepaliawaz.com/np/news/budget-2083` | Article (edition `np → ne`) |
| Push payload | `{type:"news", edition:"ne", slug:"budget-2083"}` | Article |
| Share sheet | the app shares the **web** URL so non-app users can open it | — |

Web paths the app claims: `/{en|np}/news/*`, `/{en|np}/category/*`, `/{en|np}/media/*`,
`/{en|np}/rashifal/*`, `/{en|np}/calendar/*`, `/{en|np}/photo-of-the-day/*`. Everything else
opens in the browser. Requires `assetlinks.json` and `apple-app-site-association` served by the
web app — [BACKEND_CHANGES.md](BACKEND_CHANGES.md) §6.

---

## 11. Media playback

- **Radio and podcasts** run through `react-native-track-player` as a headless playback
  service registered at app start, so audio continues in the background and on the lock
  screen. A mini-player sits above the tab bar while something is playing (player store).
  Radio uses `stream_url`; podcasts use `file_url` and remember position per item (SQLite
  `media_progress`).
- **TV and video** use `expo-video` with HLS, fullscreen, and picture-in-picture on supported
  devices. Starting video pauses audio.
- Media list items come from `/media/?type=...&edition=...`; detail from `/media/{id}/`.

---

## 12. Ads

- `<AdSlot slot="home_top" />` queries `/ads/?slot=home_top&edition=..`; the server returns only
  live ads for that edition. The slot renders one ad (rotating if several), at the ad's
  `width × height` aspect ratio scaled to the screen width, or the slot's default box.
- Tap → `POST /ads/{id}/click/` (fire-and-forget, through the outbox if offline) → open
  `link_url` in an in-app browser (`expo-web-browser`).
- Slots used on mobile: `home_top`, `home_side` (rendered inline in the feed every N items on
  phones), `article_inline`, `article_bottom`.
- Impressions are not tracked by the API today — [BACKEND_CHANGES.md](BACKEND_CHANGES.md) §3.

---

## 13. Error handling and resilience

- **Envelope.** Every response is `{success: true, data}` or `{success: false, error}`; the
  client unwraps it and throws `ApiError {status, payload, message}` on failure.
  `apiErrorMessage(err)` turns DRF's field errors into the one line a form shows (same logic as
  the web).
- **Degrade, don't crash.** Each screen section renders independently: a failed ad or
  rashifal widget renders nothing, not an error page. Screens show cached data with an
  "Offline — showing saved copy" banner when the network is down.
- **Error boundaries** at the root and around each tab; Sentry captures with the edition,
  route and app version as tags (never tokens, emails or coordinates).
- **Timeouts.** 15 s per request (`AbortController`), retry twice with backoff for GETs only.
- **Force-update gate.** A minimum supported app version is read at startup
  ([BACKEND_CHANGES.md](BACKEND_CHANGES.md) §4) so a breaking API change never strands old
  installs. Until then, the API's `/api/v1/` versioning is the guarantee.

---

## 14. Security

| Concern | Measure |
|---|---|
| Token theft | SecureStore only; never logged, never in Sentry breadcrumbs, never in the kv-store |
| Transport | HTTPS only in release builds (`usesCleartextTraffic=false`; ATS on iOS). Dev builds allow the LAN API |
| Replay after logout | `/auth/logout/` blacklists the refresh token; local pair deleted; push token unregistered |
| Rooted/jailbroken devices | No special handling needed for a reader app; tokens are short-lived |
| Untrusted HTML in article bodies | Rendered with an allow-list of tags; links open externally; no script/iframe |
| Uploads (reporter) | Client resizes to ≤ 2048 px and re-encodes JPEG before upload; the server still validates type and size |
| Secrets in the bundle | None. Only public values (API base URL, Google web client ID, Sentry DSN) are in `app.config.ts` |
| Privacy | GPS coordinates stay on the device; analytics carry no personal data |

---

## 15. Performance targets

| Metric | Target (mid-range Android, 4G) |
|---|---|
| Cold start to first feed paint | < 2.5 s (cached feed rendered from local storage before network) |
| Article open (cached) | < 300 ms |
| Feed scroll | 60 fps on a 3 GB RAM device (FlashList, fixed-height cards, `expo-image` with `recyclingKey`) |
| JS bundle | < 6 MB; Hermes enabled |
| Image bytes | Request resized images once the CDN supports it; until then, `expo-image` downsamples |

---

## 16. Environments and release

| Environment | API base URL | EAS channel | Notes |
|---|---|---|---|
| development | `http://<LAN-IP>:8000/api/v1` + companion `http://<LAN-IP>:8100/api/v1` | `development` | Expo Go, cleartext allowed |
| APK testing (`eas.json` `preview`) | live `https://nepaliawaz.com/api/v1` + companion `https://mobile-api.nepaliawaz.com/api/v1` | — | Installable `.apk`; release builds refuse `http://`, so both must be HTTPS |
| staging | `https://staging-api.nepaliawaz.com/api/v1` | `preview` | Internal distribution (APK / TestFlight) |
| production | `https://api.nepaliawaz.com/api/v1` | `production` | Play Store / App Store |

Config comes from `app.config.ts` reading `APP_ENV` and exposing values through
`expo-constants` → `src/config/env.ts`. Native changes go through a store build; JS-only fixes
ship as EAS Updates to the matching runtime version.

---

## 17. Decisions log

| # | Decision | Alternatives considered | Reason |
|---|---|---|---|
| 1 | Expo + dev build | Bare React Native CLI | Faster builds/OTA; native modules still possible through config plugins |
| 2 | Call Django directly | Route through the Next.js server | The brief says "Mobile: App → API → Django"; no extra hop, no web dependency |
| 3 | TanStack Query + SQLite, not a sync engine | WatermelonDB, Realm | Server is the source of truth; we need a cache + small outbox, not bidirectional sync |
| 4 | One active edition, per-edition sessions | Both editions mixed in one feed | Matches the backend's account model and the web's behavior |
| 5 | Reader app first, then newsroom; the superadmin gets the quick decisions (review, moderation, user access, enquiries) on mobile, while dense setup forms (ads, categories, company details, new reporter accounts) stay on web | Full parity with web dashboards; no admin on mobile at all | Readers are the audience; approvals shouldn't wait for a desktop, but long configuration forms are better there |
| 6 | Expo push service | Direct FCM/APNs | One token format, one API call; swappable later without app changes beyond the token type |
| 7 | Expo Go-compatible stack for phase 1 (kv-store, not MMKV) | Dev build from day one | Lets anyone try the app on a phone without native tooling; the swap to a dev build is a config change when track-player arrives |
| 8 | Plain SQL migrations, articles stored as API JSON | Drizzle ORM with a column per field | Cache rows stay in step with the serializers automatically; only filter/sort columns are real columns |
| 10 | Companion API beside Django for mobile-only features | Add them to the live Django backend now; proxy all app traffic through a BFF | The live backend and web stay untouched while the app is tested; a full proxy would add a hop and a failure point for no gain. The apps mirror BACKEND_CHANGES.md, so they can move into the main backend later |
| 9 | No `Intl` in formatting | `Intl.DateTimeFormat` / `RelativeTimeFormat` | Hermes's time-zone and `ne` locale support varies by platform; Nepal time (+05:45) and Nepali words are computed by hand and unit-tested |
