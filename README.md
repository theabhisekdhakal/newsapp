# Nepali Awaz — Mobile App

React Native (Expo SDK 58) app for Android and iOS: the third client of the news portal's Django
API, alongside the Next.js website.

```
news-portal/
├── backend/      Django + DRF — the API (source of truth)
├── frontend/     Next.js — the website
└── mobile-app/   this app
```

**Status:** Phase 0 (foundation) is done; Phase 1 (reader MVP) is in progress. Onboarding,
the location-ranked home feed, articles, categories, search, comments, accounts, saved and
recently read stories, and settings all work. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Run it on your phone (no Android Studio needed)

1. **Start the backend** so your phone can reach it over Wi-Fi:

   ```bash
   cd ../backend
   # add your computer's LAN IP (e.g. 192.168.1.10) to ALLOWED_HOSTS in .env
   ./venv/Scripts/python manage.py runserver 0.0.0.0:8000
   ```

2. **Configure and start the app:**

   ```bash
   cd mobile-app
   cp .env.example .env    # set EXPO_PUBLIC_API_BASE_URL=http://<your-LAN-IP>:8000/api/v1
   npm install
   npx expo start
   ```

3. Install **Expo Go** from the Play Store / App Store, then scan the QR code (phone and
   computer on the same Wi-Fi). Restart `expo start` after changing `.env`.

## Commands

```bash
npx expo start          # dev server (Expo Go or a dev build)
npm run typecheck       # tsc --noEmit
npm run lint            # expo lint
npm test                # jest (unit tests live next to the code)
npx expo-doctor         # dependency / config health
```

## Documentation

| Doc | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Tech stack, layers, editions, auth, caching, offline, location, push, deep links, media, security |
| [docs/FOLDER_STRUCTURE.md](docs/FOLDER_STRUCTURE.md) | Every folder and what belongs in it (✅ = built) |
| [docs/DATABASE.md](docs/DATABASE.md) | Server data model, local SQLite schema, sync rules, storage, migrations |
| [docs/API_INTEGRATION.md](docs/API_INTEGRATION.md) | Every endpoint the app uses, by feature module |
| [docs/SCREENS.md](docs/SCREENS.md) | Navigation graph and screen inventory |
| [docs/BACKEND_CHANGES.md](docs/BACKEND_CHANGES.md) | What the backend must add for mobile-only features (push, etc.) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Build order and current status |
| [CLAUDE.md](CLAUDE.md) | Coding conventions for this repo |

## Stack

Expo SDK 58 · React Native 0.88 · TypeScript · Expo Router · TanStack Query · Zustand ·
expo-sqlite (+ kv-store) · SecureStore · expo-image · FlashList · expo-location · Jest.
Planned: expo-audio / track-player, expo-video, expo-notifications, Sentry, EAS.
