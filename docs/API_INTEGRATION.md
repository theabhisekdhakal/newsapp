# API Integration — Mobile App

Every Django endpoint the app uses, which feature module wraps it, and how the app caches it.
Source of truth for shapes: the serializers in `../backend/<app>/serializers.py` and the live
schema at `/api/docs/` (Swagger). The web's equivalent list is `../frontend/API.md`.

---

## 1. Conventions

- **Base URL:** `env.API_BASE_URL`, e.g. `https://api.nepaliawaz.com/api/v1`. No trailing slash;
  every path below ends with `/` (Django requires it).
- **Envelope:** success `{ "success": true, "data": ... }`, error
  `{ "success": false, "error": ... }`. `apiFetch()` unwraps it.
- **Pagination:** `{ count, next, previous, results }`; `?page=&page_size=` (default 10, max 100).
  Infinite lists use `useInfiniteQuery` with `getNextPageParam = (last) => last.next ? page + 1 : undefined`.
- **Edition:** `?edition=en|ne` on every row marked **E**. Required by the API on lists, and a
  news slug is only unique within an edition.
- **Auth:** `Authorization: Bearer <access>` on rows marked **A** (required) or **a**
  (optional — the response differs when signed in).
- **Files:** writes carrying an image (`cover_image`, `images`, `avatar`) are
  `multipart/form-data`; everything else JSON.
- **Timestamps** are ISO-8601 UTC. **Dates** for rashifal and "today" are **Nepal-local**
  (`Asia/Kathmandu`, UTC+5:45) — compute with `lib/bs-date.ts#nepalToday()`, never the device's
  local date (readers abroad would get the wrong day).

---

## 2. Endpoints by feature

### `features/accounts`

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `register` | POST `/auth/register/` | | `{email, username?, password, full_name, full_name_np?, phone?, ward?, edition}` → `{user, access, refresh}` |
| `login` | POST `/auth/login/` | | `{email, password, edition}` → `{access, refresh}` |
| `googleLogin` | POST `/auth/google/` | | `{credential, edition}`; `credential` = ID token with the **web** client ID as audience |
| `refresh` | POST `/auth/refresh/` | | `{refresh}` → new `{access, refresh}` (rotation — old one is dead) |
| `logout` | POST `/auth/logout/` | A | `{refresh}` |
| `getMe` | GET `/me/` | A | `UserSerializer` incl. `role`, `ward`, `edition`, `reporter_profile` |
| `updateMe` | PATCH `/me/` | A | `full_name(_np)`, `phone`, `avatar` (multipart), `ward`, `bio` (reporters, ≤ 1000) |
| `getTeam` | GET `/team/` | E | Editor-in-chief first, then reporters by seniority; not paginated |
| `getTeamMember` | GET `/team/{id}/` | E | |

### `features/locations` (not edition-scoped)

| Function | Method & path | Notes |
|---|---|---|
| `listProvinces` | GET `/locations/provinces/` | |
| `listDistricts` | GET `/locations/districts/?province=` | |
| `listMunicipalities` | GET `/locations/municipalities/?district=` | |
| `listWards` | GET `/locations/wards/?municipality=` | |
| `getWard` … `getProvince` | GET `/locations/{wards,municipalities,districts,provinces}/{id}/` | Walk a ward up to its province |
| `syncLocationTree` | all four lists, `page_size=100`, following `next` | Writes the full tree into SQLite (`loc_*`). ≈ 70 requests for wards; run once, in the background, after onboarding. A single bulk endpoint would be better — see BACKEND_CHANGES §7 |

### `features/news`

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `getFeed` | GET `/news/?ward=&category=&scope_level=&search=&page=` | E a | **Location-ranked** by the server. Without `ward`, a signed-in reader's saved ward is used. Excludes breaking and banner stories |
| `getBreaking` | GET `/news/breaking/` | E | ≤ 3 newest breaking headlines; not paginated |
| `getBanner` | GET `/news/banner/` | E | ≤ 3 banner stories; not paginated |
| `getFollowed` | GET `/news/followed/?slugs=a,b` | E | ≤ 20 slugs; includes headline-only breaking stories; doesn't count a view |
| `getArticle` | GET `/news/{slug}/` | E a | Full detail; **each call increments `views`** — so don't refetch on every focus; use staleTime 5 min |
| `getCategories` | GET `/categories/` | E | Tree; header sections = `show_in_menu` by `menu_order` |
| `getTags` | GET `/tags/` | | |
| `getComments` | GET `/news/{slug}/comments/` | E | Approved only |
| `postComment` | POST `/news/{slug}/comments/` | E A | `{body}` → created **pending**; show "awaiting moderation" |
| *Phase 2 — reporters* | | | |
| `createArticle` | POST `/news/` | A | Multipart. `images` + `image_captions` for inline photos; slug auto-generated |
| `updateArticle` | PATCH `/news/{slug}/` | E A | `keep_images` (`"3,1"`) + `keep_image_captions` keep/reorder existing photos |
| `deleteArticle` | DELETE `/news/{slug}/` | E A | |
| `getMyArticles` | GET `/news/mine/` | A | Every status |
| `getReviewQueue` | GET `/news/review-queue/` | A | District / national reporters |
| `reviewArticle` | POST `/news/{slug}/review/` | E A | `{decision: 'approved'|'rejected', note}` |

### `features/media`

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `getMediaList` | GET `/media/?type=podcast|radio|tv|video` | E | |
| `getMedia` | GET `/media/{id}/` | E | `file_url` (on-demand) / `stream_url` (live) |
| `getPhotoToday` | GET `/photo-of-the-day/today/` | E a | `liked` depends on the token; 404 → none yet |
| `getPhotoArchive` | GET `/photo-of-the-day/` | E | Paginated |
| `getPhoto` | GET `/photo-of-the-day/{id}/` | E a | |
| `setPhotoLiked` | POST / DELETE `/photo-of-the-day/{id}/like/` | A | Idempotent → `{liked, like_count}`; optimistic update |
| `getPhotoComments` | GET `/photo-of-the-day/{id}/comments/` | | Unpaginated |
| `postPhotoComment` | POST `/photo-of-the-day/{id}/comments/` | A | Live immediately |

### `features/calendar`

| Function | Method & path | Notes |
|---|---|---|
| `getCalendarRange` | GET `/calendar/?from=YYYY-MM-DD&to=YYYY-MM-DD` | ≤ 62 days; one call per month grid; unpaginated |
| `getCalendarDay` | GET `/calendar/{bs_date}/` | 404 → no row; show computed BS date only |
| `getRashifal` | GET `/rashifal/?period=daily&date=<nepalToday>&sign=` | All 12 signs always exist for today |

### `features/ads`

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `getAds` | GET `/ads/?slot=` | E | Live ads only |
| `trackClick` | POST `/ads/{id}/click/` | | Fire-and-forget |

### `features/notifications`

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `getNotifications` | GET `/notifications/?is_read=&type=` | A | Own only, newest first |
| `markRead` | POST `/notifications/{id}/mark_read/` | A | |

### `features/notes`

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `listNotes` | GET `/notes/?date=` | A | Own notes, paginated |
| `getNote` | GET `/notes/{id}/` | A | |
| `createNote` | POST `/notes/` | A | `{title?, body, date?}` |
| `updateNote` | PATCH `/notes/{id}/` | A | |
| `deleteNote` | DELETE `/notes/{id}/` | A | 204 |

### `features/feedback`

| Function | Method & path | Notes |
|---|---|---|
| `submitFeedback` | POST `/feedback/` | `{name?, email?, message, edition}` |
| `submitEnquiry` | POST `/contact/` | `{name, email, phone?, subject, message, edition}` |
| `getCompanyDetails` | GET `/company-details/` | Branding + contact page; cached 1 h in the kv-store |

### `features/newsroom` (reporters and superadmin)

The token is the session's edition; the article's own edition goes in `?edition=` (a
superadmin's lists mix both). Bodies are built by `payload.ts` (Nepali edition: the text goes
in both `title` and `title_np`, as on the web).

| Function | Method & path | Notes |
|---|---|---|
| `getMyArticles` | GET `/news/mine/?status=&page=` | A. IsReporter |
| `getReviewQueue` | GET `/news/review-queue/` | A. IsDistrictReporter (district / national, superadmin) |
| `getArticleForNewsroom` | GET `/news/{slug}/?edition=` | A. Any status; includes pending `details_body` |
| `createArticle` | POST `/news/` | A. JSON, or multipart when a cover is attached |
| `updateArticle` | PATCH `/news/{slug}/?edition=` | A. Owner or superadmin; no `status` for a live breaking headline's details |
| `deleteArticle` | DELETE `/news/{slug}/?edition=` | A. 204 |
| `reviewArticle` | POST `/news/{slug}/review/?edition=` | A. `{decision, note}` |

### `features/admin` (superadmin only — IsSuperadmin)

| Function | Method & path | Notes |
|---|---|---|
| `getAllArticles` | GET `/news/all/?status=&edition=` | Both editions |
| `getModerationComments` | GET `/comments/?status=` | Every status |
| `moderateComment` | PATCH `/comments/{id}/` | `{status}` |
| `getUsers` / `getUser` | GET `/accounts/users/?role__name=&edition=&is_active=` · `/{id}/` | |
| `updateUser` | PATCH `/accounts/users/{id}/` | `{role?, is_active?, reporter_level?, bio?}`; not for your own role/active state |
| `getEnquiries` | GET `/enquiries/?is_read=` | |
| `setEnquiryRead` / `deleteEnquiry` | PATCH / DELETE `/enquiries/{id}/` | |

Web-only for now: ads, categories, company details, photo of the day, creating reporter
accounts (`POST /accounts/users/`, multipart with photo), deleting users.

### `features/team` · `features/calendar` (rashifal) · `features/notifications` · `features/feedback`

Implemented as listed above (`/team/`, `/rashifal/`, `/notifications/`, `/feedback/`,
`/contact/`, `/company-details/`).

### `features/devices` *(after the backend adds it — BACKEND_CHANGES §1)*

| Function | Method & path | Notes |
|---|---|---|
| `registerDevice` | POST `/devices/` | Upsert by token |
| `updateDevice` | PATCH `/devices/{token}/` | Edition, ward, per-type preferences |
| `unregisterDevice` | DELETE `/devices/{token}/` | On logout / notifications off |

---

## 2b. Companion API (`mobile-app/backend/`)

Called with `apiFetch(path, { service: 'mobile' })`; base URL `env.mobileApiBaseUrl`. Same
envelope; accepts the same bearer token (verified against the live `/me/`).

| Function | Method & path | Flags | Notes |
|---|---|---|---|
| `appconfig.getAppConfig` | GET `/app-config/` | | Min/latest version, `update_url`, maintenance message; cacheable 5 min. Drives `AppGate` + `AppNoticeBanner` |
| `devices.registerDevice` | POST `/devices/` | a | Upsert by push token; signed in attaches the user, signed out detaches |
| `devices.unregisterDevice` | POST `/devices/unregister/` | a | `{token}` → 204 |
| `locations.getLocationTree` | GET `/locations/tree/` | | All four levels in one response + `version`; `ETag`. Stored in SQLite by `syncLocationTreeIfDue()` |
| — | GET `/health/` | | Liveness |

---

## 3. Third-party services called from the device

| Service | Use | Notes |
|---|---|---|
| Open-Meteo `api.open-meteo.com/v1/forecast` | Weather on the Today card | Keyless; cache 15 min in the kv-store; round coordinates to 2 decimals |
| OS reverse geocoder (`expo-location`) | Place name for GPS → ward matching | On-device first |
| Nominatim `nominatim.openstreetmap.org/reverse` | Fallback geocoder, Nepali place name | Needs a User-Agent identifying the app (generic name, no personal data); ≤ 1 req/s; cache 24 h |
| Google Sign-In SDK | ID token | |
| Expo push service | Token issue (device side) | Sending is server-side |

The web's `/web-api/today` (BS date + panchang + weather + place) is a Next.js route, not
Django. The app computes BS date locally with `nepali-datetime` and gets tithi/event from
Django; full panchang needs BACKEND_CHANGES §5.

---

## 4. Client implementation sketch

```ts
// src/api/client.ts
export async function apiFetch<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = 'none', editioned = false, query = {}, signal } = opts;
  const edition = usePreferencesStore.getState().edition;
  const url = buildUrl(env.API_BASE_URL + path, editioned ? { ...query, edition } : query);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (auth !== 'none') {
    const token = await getValidAccessToken(edition);        // refreshes (single-flight) if near expiry
    if (token) headers.Authorization = `Bearer ${token}`;
    else if (auth === 'required') throw new AuthRequiredError();
  }
  const init = encodeBody(body, headers);                     // JSON or FormData
  const res = await fetchWithTimeout(url, { method, headers, ...init, signal }, 15_000);

  if (res.status === 401 && auth !== 'none' && !opts._retried) {
    await forceRefresh(edition);                               // shares the in-flight refresh
    return apiFetch<T>(path, { ...opts, _retried: true });
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !json.success) throw new ApiError(res.status, json.success ? json : json.error);
  return json.data;
}
```

```ts
// src/features/news/hooks.ts
export const newsKeys = {
  all: (e: Edition) => [e, 'news'] as const,
  feed: (e: Edition, ward: number | null, f: FeedFilters = {}) => [e, 'news', 'feed', ward, f] as const,
  detail: (e: Edition, slug: string) => [e, 'news', 'detail', slug] as const,
};

export function useFeed(filters: FeedFilters = {}) {
  const { edition, wardId } = usePreferencesStore();
  return useInfiniteQuery({
    queryKey: newsKeys.feed(edition, wardId, filters),
    queryFn: ({ pageParam, signal }) => newsApi.getFeed({ ...filters, ward: wardId, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last, _all, page) => (last.next ? page + 1 : undefined),
    staleTime: 60_000,
    select: (data) => { void newsRepo.upsertSummaries(edition, data.pages.flatMap(p => p.results)); return data; },
  });
}
```
