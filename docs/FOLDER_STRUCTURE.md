# Folder Structure — Mobile App

> The layout every contributor follows. Rules for *what may import what* are in
> [ARCHITECTURE.md](ARCHITECTURE.md) §4.

---

## 1. Top level

```
mobile-app/
├── src/
│   ├── app/                 # Routes = screens (Expo Router). Thin.
│   └── …                    # Everything that isn't a route (see §3)
├── assets/                  # Fonts, images, icons, splash, sounds
├── backend/                 # Companion API (Django) for mobile-only features — see backend/README.md
├── docs/                    # This documentation
├── e2e/                     # Maestro flows (end-to-end)
├── app.json                 # Expo config (name, scheme, bundle ids, plugins, permissions)
├── eas.json                 # EAS Build profiles (`preview` = installable APK)
├── metro.config.js          # Keeps Metro out of backend/
├── tsconfig.json            # strict; path alias "@/*" → "src/*"
├── eslint.config.js         # eslint-config-expo
├── package.json             # scripts + Jest config (preset jest-expo)
├── .env.example             # EXPO_PUBLIC_* values
├── CLAUDE.md                # Conventions for AI-assisted work in this repo
└── README.md
```

---

## 2. `src/app/` — routes

Expo Router turns this tree into the navigation graph and deep-link table. Groups in
parentheses don't appear in the URL.

Files marked ✅ exist; the rest are planned.

```
src/app/
├── _layout.tsx                ✅  # Root: providers (Query, theme, safe area, gesture), migrations +
│                                  #   token hydration before first render, splash
├── +not-found.tsx             ✅
├── +native-intent.tsx             # Rewrites incoming web URLs (/np/news/x → /news/x?edition=ne)
│
├── (onboarding)/
│   ├── _layout.tsx            ✅
│   ├── edition.tsx            ✅  # Choose Nepali / English edition
│   ├── location.tsx           ✅  # Use my location / pick ward / skip
│   └── notifications.tsx          # Soft-ask before the OS permission prompt
│
├── (tabs)/
│   ├── _layout.tsx            ✅  # Bottom tabs (+ mini-player later); redirects to onboarding
│   ├── index.tsx              ✅  # Home: breaking bar, banner, ranked feed, ads (photo of the day later)
│   ├── categories.tsx         ✅  # Category tree (menu sections first)
│   ├── search.tsx             ✅  # Search (`/news/?search=`) — a tab for now
│   ├── media.tsx                  # Podcast · Radio · TV · Video segments
│   ├── calendar.tsx               # BS month grid + today card + rashifal widget
│   ├── newsroom.tsx               # (phase 2) Reporter: my articles, drafts, review queue
│   └── more.tsx               ✅  # Account, location, saved, history, settings, sign out
│
├── news/
│   └── [slug]/
│       ├── index.tsx          ✅  # Article detail
│       └── comments.tsx       ✅  # Approved comments + composer
├── category/[slug].tsx        ✅  # Category feed with sub-category chips
├── trending.tsx                   # Most viewed (client-ranked until backend ordering exists)
├── media/[id].tsx                 # Media detail / player
├── photo-of-the-day/
│   ├── index.tsx                  # Archive
│   └── [id].tsx                   # One photo + likes + comments
├── calendar/[bsDate].tsx          # One day: tithi, event, holiday, notes, news about the day
├── rashifal/
│   ├── index.tsx                  # 12 signs, daily / weekly / monthly
│   └── [sign].tsx
├── team/
│   ├── index.tsx                  # "Our team"
│   └── [id].tsx                   # Reporter profile
│
├── (auth)/
│   ├── _layout.tsx            ✅  # Modal presentation
│   ├── login.tsx              ✅
│   └── register.tsx           ✅
│
├── me/
│   ├── index.tsx                  # Profile
│   ├── edit.tsx                   # Name, phone, avatar, (reporter) bio
│   ├── location.tsx           ✅  # Change ward
│   ├── saved.tsx              ✅  # Saved for offline
│   ├── followed.tsx               # Followed stories
│   ├── history.tsx            ✅  # Recently read
│   ├── notifications.tsx          # Inbox
│   └── notes/
│       ├── index.tsx
│       ├── new.tsx
│       └── [id].tsx
│
├── newsroom/                      # (phase 2) reporter-only stack
│   ├── new.tsx                    # Compose article (title, subheading, body, cover, photos, scope)
│   ├── breaking.tsx               # Headline-only breaking story
│   ├── [slug]/edit.tsx
│   └── review/
│       ├── index.tsx              # District/national reporter review queue
│       └── [slug].tsx             # Read + approve / reject with note
│
├── settings.tsx               ✅  # Edition, theme, text size (time format, notifications, data saver later)
├── about.tsx
├── contact.tsx                    # Enquiry form
├── feedback.tsx
├── privacy.tsx
└── terms.tsx
```

**Rule:** a route file imports hooks from `src/features/*` and components from
`src/components/*`, and wires them together. No `fetch`, no SQL, no formatting logic.

---

## 3. `src/` — application code

What exists today (✅) and what is planned. Unit tests sit next to the file they test.

```
src/
├── api/                          # Transport layer — the only code that calls fetch()
│   ├── client.ts             ✅  # apiFetch<T>(path, {method, body, query, auth, editioned, signal})
│   │                             #   → base URL, ?edition=, Bearer token, JSON / FormData, 401 → refresh + replay once
│   ├── http.ts               ✅  # fetchWithTimeout (15 s), readEnvelope (unwrap {success, data|error})
│   ├── errors.ts             ✅  # ApiError, NetworkError, AuthRequiredError, apiErrorMessage()
│   ├── auth-refresh.ts       ✅  # getAccessToken(): single-flight refresh per edition (rotation-safe)
│   └── query-client.ts       ✅  # QueryClient defaults; onlineManager ↔ NetInfo, focusManager ↔ AppState
│
├── features/                     # One folder per backend app (integration layer)
│   ├── accounts/             ✅  # types · api (login, register, logout, me) · hooks (useMe, useLogin, …)
│   ├── locations/            ✅  # types · api (paged lists, followed to the end) · hooks · device-location (GPS → district)
│   ├── news/                 ✅  # types · api · hooks (feed, breaking, banner, article, comments, saved, history)
│   │                             #   · repo (SQLite: article cache, saved, read history)
│   ├── ads/                  ✅  # api (live ads per slot, click) · hooks
│   ├── media/                    # MediaContent + PhotoOfTheDay (+ likes, comments)
│   ├── calendar/                 # CalendarDay, Rashifal
│   ├── notifications/            # Inbox, mark_read
│   ├── notes/                    # CRUD + outbox
│   ├── feedback/                 # Feedback, Enquiry, CompanyDetails (branding)
│   ├── devices/                  # Push token register/unregister (after backend adds /devices/)
│   └── newsroom/                 # (phase 2) reporter drafts + upload
│
├── components/                   # Presentational, grouped by domain (mirrors frontend/src/components)
│   ├── ui/                   ✅  # AppText, Button, TextField, ListRow, Segmented, Skeleton, States
│   │                             #   (Loading/Empty/Error), OfflineBanner
│   ├── news/                 ✅  # NewsCard (hero/row), FeedList (FlashList + inline ads), BreakingBar,
│   │                             #   BannerCarousel, ArticleBody, ScopeBadge, byline
│   ├── ads/                  ✅  # AdSlot
│   ├── locations/            ✅  # WardPicker (cascading, searchable), LocationSetup (GPS + picker)
│   ├── accounts/             ✅  # AuthForm
│   ├── media/  calendar/  notes/  team/  newsroom/     # later phases
│
├── db/                       ✅  # Local SQLite — see DATABASE.md
│   ├── client.ts                 # openDatabaseSync('nepaliawaz.db'); serialWrite() queue for writes
│   ├── migrations.ts             # Ordered SQL migrations tracked by PRAGMA user_version
│   └── maintenance.ts            # Daily pruning (cache caps; saved articles never pruned)
│
├── stores/                   ✅  # Zustand
│   ├── preferences.store.ts      # edition, ward (+ names), theme, textScale, onboardingDone — kv-store backed
│   └── session.store.ts          # JWT pairs per edition (memory + SecureStore)
│
├── hooks/                    ✅  # useDebounce, useSaveWard (device + account)
├── lib/                      ✅  # Pure helpers (unit-tested)
│   ├── format.ts                 # pick(), relativeTime, Nepal time, Devanagari digits, compactNumber
│   ├── article.ts                # toParagraphs, photoSlots (same as web), articleWebUrl
│   ├── edition.ts                # Edition = 'en' | 'ne'; web 'np' ↔ 'ne'
│   ├── storage.ts                # kv (expo-sqlite/kv-store) typed get/set
│   └── secure-storage.ts         # Token pairs per edition in SecureStore
├── i18n/                     ✅  # strings.ts (typed en/ne tables), index.ts (useT, translate)
├── theme/                    ✅  # index.tsx: palette (light/dark), spacing, radius, fontSize, AppThemeProvider
├── config/                   ✅  # env.ts (EXPO_PUBLIC_*), constants.ts (page sizes, limits)
├── types/                    ✅  # api.ts: ApiEnvelope<T>, Paginated<T>
└── services/                     # later: push, player, deeplinks, sync/outbox, monitoring
```

## 4. `assets/`

```
assets/
├── fonts/          # Mukta (Devanagari + Latin) or Noto Sans Devanagari; Inter for Latin UI
├── images/         # logo.png, logo-dark.png, placeholder-cover.png, onboarding art
├── icons/          # app icon, adaptive icon (Android), notification icon (white, transparent)
└── splash/         # splash image (light + dark)
```

---

## 5. Tests

Unit tests live **next to the file** they test (`format.ts` → `format.test.ts`). E2E flows
live in `e2e/`:

```
e2e/
├── onboarding.yaml       # first launch → edition → location → home
├── read-article.yaml     # feed → article → save → open offline
├── auth.yaml             # register, logout, login
└── notes-offline.yaml    # airplane mode → create note → reconnect → synced
```

---

## 6. Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Components | PascalCase file + named export | `NewsCard.tsx` → `export function NewsCard` |
| Hooks | `useX`, in the feature's `hooks.ts` | `useArticle(slug)` |
| Stores | `x.store.ts`, `useXStore` | `preferences.store.ts` |
| Types mirrored from Django | Same field names as the serializer, snake_case kept | `published_at`, `title_np` |
| Query keys | Factory per feature | `newsKeys.detail(edition, slug)` |
| DB tables | snake_case plural | `saved_articles` |
| Routes | kebab-case segments, `[param]` for dynamic | `photo-of-the-day/[id].tsx` |

Field names from the API are **not** camel-cased. Keeping snake_case means a type can be
checked against the serializer by eye, and the web's `types.ts` files can be copied over.
