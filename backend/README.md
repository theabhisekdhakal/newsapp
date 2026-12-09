# Mobile companion API

A small Django service for the **mobile-only** features, so the live Django backend
(`../../backend`) and the website never have to change while the app is being built and tested.

```
Phone ──► live Django API  (https://nepaliawaz.com/api/v1)         news, accounts, comments, locations
   └────► companion API    (https://mobile-api.nepaliawaz.com/api/v1)  app config, push devices, location tree
                │
                └── GET only ──► live Django API  (/me/ to identify users, /locations/* to copy the tree)
```

It sits **beside** the live API, not in front of it. Why not proxy every request through it?
That would add a second hop and a second point of failure to every news request, for nothing:
the app already talks to the live API correctly.

## What keeps the live server safe

| Risk | How it's avoided |
|---|---|
| Schema changes / migrations on the live DB | Own database (Postgres in its own compose project, SQLite locally) |
| Writing to the live API | Only `GET` requests are ever sent (`common/upstream.py`) |
| Leaking the live `SECRET_KEY` | Never needed: a user's token is checked by calling the live `/me/`, and the answer is cached 5 min under a hash of the token |
| Load on the live API | Location tree: rebuilt at most once a day (~80 GETs), served from this DB in between. `/me/` lookups cached |
| Port / container / volume clashes | Compose project `newsportal_mobile_api`, port `8100` bound to `127.0.0.1`, own volume |
| Downtime when deploying | Starting or rebuilding this stack doesn't restart the live containers |

## Endpoints (`/api/v1/`)

| Method & path | Auth | Purpose |
|---|---|---|
| GET `health/` | — | Liveness |
| GET `app-config/` | — | Min/latest app version, update link per platform, maintenance message (edit in `/admin/`) |
| POST `devices/` | optional | Register / update a push token (upsert). Signed in → linked to the user |
| POST `devices/unregister/` | optional | `{token}` → stop pushes |
| GET `locations/tree/` | — | Whole province → ward tree in one response, with `ETag` |

Responses use the same `{success, data | error}` envelope as the live API.

## Run locally

```bash
cd mobile-app/backend
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # macOS/Linux: .venv/bin/...
cp .env.example .env                                       # DEBUG=True, SQLite
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py createsuperuser             # for /admin/
.venv/Scripts/python manage.py runserver 0.0.0.0:8100
.venv/Scripts/python manage.py test
```

In `mobile-app/.env`, set `EXPO_PUBLIC_MOBILE_API_BASE_URL=http://<your-LAN-IP>:8100/api/v1`
and add that IP to `ALLOWED_HOSTS` here.

## Deploy on the server

```bash
cd mobile-app/backend
cp .env.example .env     # then set: DEBUG=False, a NEW SECRET_KEY, POSTGRES_PASSWORD,
                         # ALLOWED_HOSTS=mobile-api.nepaliawaz.com,
                         # CORE_API_BASE_URL=https://nepaliawaz.com/api/v1
docker compose up -d --build
docker compose exec web python manage.py createsuperuser
curl http://127.0.0.1:8100/api/v1/health/
```

Then give it an HTTPS address. The APK needs HTTPS: Android release builds block plain `http://`.

- **Host nginx / Cloudflare:** add the server block in `nginx/mobile-api.conf.example` for a
  new `mobile-api.` subdomain. This adds a new site and doesn't edit the live one.
- **If the live stack's Docker nginx owns ports 80/443:** either add that server block to it
  and reload it (`nginx -s reload` doesn't drop connections), or point a Cloudflare Tunnel at
  `127.0.0.1:8100`. A tunnel doesn't touch the live nginx at all.

Optional cron, to rebuild the location tree nightly instead of when a request finds it stale:
`docker compose exec -T web python manage.py refresh_location_tree`.

## Build an APK to test

From `mobile-app/` (needs a free Expo account):

```bash
npx eas-cli login
npx eas-cli init                                  # once: links the project
npx eas-cli build -p android --profile preview    # → download link / QR for the .apk
```

The `preview` profile in `../eas.json` points the app at the live API and the companion API.
Check both URLs there before building.

## Forcing testers onto a new APK

After building a new APK, in `/admin/` → *Mobile app config*:

- set **Update url android** to the new build's EAS download link;
- raise **Latest android** to the new version → testers on older builds see "A new version is
  available" on Home;
- raise **Min supported android** too → older builds are blocked by an "Update required" screen.

Bump `version` in `../app.json` for every APK you hand out, or the app can't tell builds apart.

## Moving into the main backend later

The apps (`appconfig`, `devices`, `locations` tree) follow `../docs/BACKEND_CHANGES.md` §1, §4
and §7. When the live backend is ready to take them, port them there, then switch the app's
calls from `service: 'mobile'` to the default.
