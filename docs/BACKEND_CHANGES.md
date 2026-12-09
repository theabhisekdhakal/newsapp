# Backend Changes Needed for Mobile

The app works against today's API for reading, accounts, comments, notes, media, calendar and
rashifal. These additions are needed for the mobile-only features, in priority order. Each one
follows the backend's own rules (modular monolith, one API for both clients, RBAC server-side).

| # | Change | Needed for | Priority | Blocks |
|---|---|---|---|---|
| 1 | `devices` app + push sending | Push notifications | **High** | Phase 3 |
| 2 | `Notification.data` JSON field | Tapping an inbox item / push opens the right screen | High | Phase 3 |
| 3 | Ad impression endpoint | Advertiser reporting from app traffic | Medium | — |
| 4 | App config endpoint (min version) | Force-update gate | Medium | Store launch |
| 5 | Panchang endpoint | Full Today card (yoga, karana, nakshatra, sunrise) | Medium | — |
| 6 | App Links / Universal Links files | Web links open in the app | Medium | Store launch |
| 7 | Bulk location tree endpoint | Fast first-run location sync | Low | — |
| 8 | `?ordering=-views` on `/news/` | Real trending list | Low | — |
| 9 | Throttling for mobile traffic | Abuse protection | Medium | Store launch |
| 10 | Bookmarks (optional) | Saved articles synced across devices | Later | — |

> **Hosted in the companion API for now.** So the live backend isn't changed while the app is
> being tested, §1 (device registration — sending comes with Phase 3), §4 (app config) and §7
> (location tree) are implemented in `mobile-app/backend/` instead. Differences: device
> tokens go in the request body (`POST /devices/` upsert, `POST /devices/unregister/`) rather
> than the URL, and `user_id` / `ward_id` are plain ids, not foreign keys. The rest still need
> the live backend.

---

## 1. `devices` app — push targets

New app `devices` (depends on `accounts`, `locations`; nothing depends on it).

Model: see [DATABASE.md](DATABASE.md) §3 (`Device`).

Endpoints:

| Method | Path | Auth | Body / behavior |
|---|---|---|---|
| POST | `/api/v1/devices/` | optional | `{token, provider, platform, edition, ward?, app_version, locale}` — **upsert by token**; attaches `request.user` when authenticated, clears it when not (a device that signed out) |
| PATCH | `/api/v1/devices/{token}/` | optional | `edition`, `ward`, `push_breaking`, `push_news`, `push_comments` |
| DELETE | `/api/v1/devices/{token}/` | optional | Deactivate |

Because tokens are unguessable, possession of the token is the authorization for PATCH/DELETE
on an anonymous device. A signed-in user may only modify their own devices.

Sending (Celery task `devices.tasks.send_push(notification_ids | audience)`):

- **Breaking published** (`News.is_breaking` saved as published) → all active devices of that
  edition with `push_breaking=True`. A `ward`/`district`/`province` scoped story narrows to
  devices whose ward is inside that area.
- **Comment approved** → the comment author's devices (`push_comments`).
- **System notification created** → the user's devices.
- Expo push API: batches of 100, `channelId` per type, payload
  `{type, edition, slug | id}`. Read the receipts; mark `DeviceNotRegistered` tokens
  `is_active=False`.
- Each push also creates the `Notification` inbox row for signed-in users.

Settings: `EXPO_ACCESS_TOKEN` (env). No other secrets.

## 2. `Notification.data`

Add `data = models.JSONField(default=dict, blank=True)` and include it in
`NotificationSerializer.fields` (read-only). Example: `{"slug": "budget-2083", "edition": "ne"}`.
Additive — the web ignores the new field.

## 3. Ad impressions

The model has an `impressions` counter but no endpoint increments it. Add
`POST /api/v1/ads/{id}/impression/` (AllowAny, same as `click`), or a batch
`POST /api/v1/ads/impressions/ {ids: [..]}` so the app can report once per screen view.
Throttle per IP. The web can adopt the same endpoint.

## 4. App config

`GET /api/v1/app-config/` (public, cacheable 5 min):

```json
{
  "min_supported_version": { "android": "1.0.0", "ios": "1.0.0" },
  "latest_version": { "android": "1.2.0", "ios": "1.2.0" },
  "maintenance_message": "", "maintenance_message_np": ""
}
```

Backed by a single-row model edited by the superadmin (like `CompanyDetails`).

## 5. Panchang for the Today card

The web computes panchang in Node (`nepali-calendar-panchang`, which reads data files via `fs`)
inside a Next.js route — React Native can't run it. Options, in order of preference:

1. **Extend `CalendarDay`** with `yoga`, `karana`, `nakshatra`, `sunrise`, `sunset` and fill
   them in the existing seed/management command. The app already fetches month ranges.
2. Have the app call the web's `GET /web-api/today` route. Works today with no backend change,
   but makes the app depend on the Next.js deployment — acceptable for an MVP only.

## 6. App Links and Universal Links

Served by the **web** app (it owns the domain):

- `https://nepaliawaz.com/.well-known/assetlinks.json` — Android package name + release
  signing-key SHA-256 (from EAS credentials).
- `https://nepaliawaz.com/.well-known/apple-app-site-association` — team ID + bundle ID,
  paths `/en/news/*`, `/np/news/*`, `/*/category/*`, `/*/media/*`, `/*/rashifal/*`,
  `/*/calendar/*`, `/*/photo-of-the-day/*`. Served as `application/json`, no redirect.

## 7. Bulk location tree

`GET /api/v1/locations/tree/` returning the whole hierarchy in one compact response (arrays, no
envelope bloat beyond the standard one), cached at the CDN for a day, with an `ETag`. Replaces
~80 paginated calls on first run.

## 8. Trending ordering

Add `OrderingFilter` with `ordering_fields = ['views', 'published_at']` on `NewsViewSet`, used
only when `?ordering=` is passed (the default location-ranked order is untouched). Both clients
then drop their client-side `rankByViews`.

## 9. Throttling

Add DRF throttles (`AnonRateThrottle`, `UserRateThrottle`, plus a scoped throttle for
`auth/login`, `auth/register`, `comments`, `feedback`, `contact`). Mobile traffic comes from
carrier NAT — many readers share one IP — so anonymous read limits should be generous (or read
endpoints exempt and left to the CDN) and strict only on writes and auth.

## 10. Bookmarks (optional, later)

`news.Bookmark(user, news, created_at)`, unique together; `GET/POST/DELETE /api/v1/bookmarks/`.
Lets saved articles follow the reader to the web and a new phone. Until then saved articles are
device-only.

---

### Not needed

- **CORS** — native apps aren't subject to it; `django-cors-headers` stays unnecessary.
- **A mobile-specific feed or article endpoint** — the existing list/detail serializers fit.
- **Changes to Google login** — the native SDK issues an ID token for the web client ID, which
  `/auth/google/` already verifies.
