# CLAUDE.md — Mobile App

React Native (Expo SDK 58) client of the Django API in `../backend`. Read
`docs/ARCHITECTURE.md` before structural changes; `docs/FOLDER_STRUCTURE.md` says where code
goes. Expo changes its APIs every SDK — check the versioned docs
(`https://docs.expo.dev/versions/v58.0.0/`) rather than memory, and add packages with
`npx expo install`, never plain `npm install`, so versions match the SDK.

## Rules

1. **Layers point down only:** `src/app/` (routes) → `src/components/` + `src/features/*/hooks` →
   `src/features/*/api` and `repo` → `src/api/`, `src/db/`. Components never import `src/api` or
   `src/db`. Route files contain no `fetch`, SQL, or formatting logic.
2. **Every HTTP call goes through `apiFetch()`** in `src/api/client.ts` — `service: 'mobile'` for
   the companion API in `backend/` (mobile-only features; never writes to the live API). Exceptions: the
   third-party services in `docs/API_INTEGRATION.md` §3, and `/auth/refresh/` (only in
   `src/api/auth-refresh.ts`).
3. **Types mirror serializers.** `src/features/<domain>/types.ts` keeps Django's snake_case
   field names; comment which serializer each type mirrors.
4. **Edition everywhere.** Edition-scoped query keys start with the edition; editioned
   endpoints pass `editioned: true`. The Nepali edition is `ne` internally, never `np` (only
   web URLs use `np` — `src/lib/edition.ts`).
5. **Bilingual fields are picked at render time** with `pick()` from `src/lib/format.ts`. Relative
   time, Nepal time, Devanagari numerals and counts are formatted only there — and without
   `Intl`, whose Hermes support varies.
6. **No business rules on the client.** Don't reorder the feed, decide who may review, or filter
   ads by date — the server does. Hiding a button is UX, not security.
7. **Tokens live only in SecureStore** (and in memory). Never log them, never put them in the
   kv-store, Sentry, or the query cache.
8. **Refresh is single-flight.** Refresh tokens rotate; a second concurrent refresh signs the
   user out. Only `getAccessToken()` refreshes.
9. **Local DB changes are a new entry appended to `MIGRATIONS`** in `src/db/migrations.ts`. Never
   edit a shipped entry. Never drop user-owned tables (`saved_articles`, `read_history`, later
   `notes`, `outbox`, `newsroom_*`) without migrating their data. Write through `serialWrite()`.
10. **Every data-backed section has loading, empty, error and offline states.**
11. **UI strings come from `src/i18n/strings.ts`** via `useT()`, not literals.
12. **Stay Expo Go-compatible** until the roadmap moves to a dev build; a package with native
    code outside Expo Go needs that decision first.
13. **Before declaring work done:** `npm run typecheck`, `npm run lint`, `npm test`.

## Commands

Companion API (`backend/`): `.venv/Scripts/python manage.py test`; see `backend/README.md`.

```bash
npx expo start          # Metro; scan with Expo Go
npm run typecheck
npm run lint
npm test
npx expo-doctor
```
