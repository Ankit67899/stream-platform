# Backend Build Prompt — Movie & Web Series Streaming Platform

> Copy everything below this line and give it to your backend developer/agent. It is a
> complete, self-contained specification. It intentionally contains **no implementation
> code** — only the contract, schema, rules and acceptance criteria the backend must satisfy.

---

## 0. YOUR ROLE

You are a senior full-stack backend engineer. Build the **complete backend** for a modern,
responsive movie and web-series streaming platform inspired by Netflix and Amazon Prime.

A separate agent is building the **frontend** (React + Tailwind CSS + hls.js) as a responsive
web app that works on Android phones, iPhones, tablets and desktop. Your API is the contract
that frontend depends on, so it must be mobile-friendly: permissive-but-scoped CORS,
paginated list endpoints, small JSON payloads, and no giant base64 blobs in responses.

Deliver a **working, runnable backend**, not a mock. All endpoints must function against a
real database, and the security rules below are mandatory, not optional.

---

## 1. HARD CONSTRAINTS — READ FIRST

1. **Legal content only.** Only host/serve content the owner owns or is licensed to
   distribute. Seed the database with **legally authorized open demo media** (see §11).
   Never add scraped, pirated, or copyright-infringing sources.
2. **No secret leakage.** Never commit or return storage credentials, API secrets, service
   role keys, or private signed-URL keys to the client. All secret values live only in
   environment variables / Supabase Edge server side. The frontend receives only short-lived,
   scoped, read-only URLs.
3. **Access control on streaming and downloads.** Both playback URLs and download URLs must be
   gated. Unauthenticated or unauthorized requests must be rejected (401/403).
4. **Validate every external URL** before storing it (see §12). Only allow `https` URLs on an
   allowlist of approved video/CDN hosts; reject arbitrary or `javascript:`/`file:` schemes.
5. **Admin is role-gated.** Only users with an `admin` role may create/edit/publish/delete
   content or view the admin API. Enforce this server-side on every admin route — never trust
   a client flag.
6. **Do not store large media files in the database or repo.** The DB stores metadata and
   reference URLs only. Actual video lives on a CDN / cloud video host (Cloudflare Stream or
   equivalent).

---

## 2. TECH STACK (use these exactly)

- **Runtime:** Node.js 20 LTS
- **Framework:** Express.js 4.x (with `express-validator` or `zod` for request validation)
- **Database:** PostgreSQL via **Supabase** (use the `supabase` JS client for Auth verification
  and `pg`/Prisma or Supabase Postgres directly for data — your choice, but document it).
- **Auth:** Supabase Auth (JWT). Verify the JWT on every protected route by calling
  `supabase.auth.getUser(token)` — never decode and trust the payload blindly.
- **Video:** HLS (`.m3u8`) + Cloudflare Stream (or an equivalent HLS-capable host). Support
  quality variants 360p / 480p / 720p / 1080p and `.srt` / `.vtt` subtitles.
- **ORM/migrations:** Provide SQL migration files (schema + seed) that run with `supabase db push`
  or plain `psql`. Include a `schema.sql` and a `seed.sql`.
- **Package manager:** pnpm.
- **Config:** `dotenv`, with a committed `.env.example` (no real values).
- **Docs:** a `README.md` with setup, env vars, migration steps, and how to run tests.

---

## 3. PROJECT STRUCTURE TO CREATE

```
backend/
  src/
    server.js                 # Express app entrypoint
    app.js                    # Express app config (middleware, routes)
    config/
      env.js                  # validated env vars (throw if missing)
      supabase.js             # Supabase client (server-side)
      cloudflare.js           # Cloudflare Stream / video host adapter
    middleware/
      auth.js                 # verify JWT, attach req.user
      requireAdmin.js         # RBAC guard
      validate.js             # zod/express-validator schemas
      rateLimit.js
      errorHandler.js
    routes/
      auth.js                 # profile, role sync
      catalog.js              # movies, series, seasons, episodes, categories
      search.js
      history.js
      watchlist.js
      streaming.js            # signed playback URLs, HLS master, subtitles
      download.js             # authorized download URLs
      admin.js                # all content management
    services/
      contentService.js
      streamService.js        # URL signing, quality variant resolution
      downloadService.js
      storageService.js       # poster/thumbnail upload to object storage
    utils/
      urlValidation.js
      pagination.js
    db/
      migrations/
        001_schema.sql
        002_rls_policies.sql
      seed.sql
  tests/
    auth.test.js
    catalog.test.js
    admin.test.js
    streaming.test.js
  .env.example
  README.md
  package.json
```

---

## 4. DATABASE SCHEMA (PostgreSQL / Supabase)

Create these tables with UUID primary keys, `created_at` / `updated_at` timestamps, and proper
foreign keys with `ON DELETE CASCADE` where appropriate. Enable **Row Level Security** in
Supabase; the server uses the service role for admin writes and anon/authenticated keys for
reads of published content only.

### `users`
Mirrors Supabase Auth users (keyed by `auth_uid` from `auth.users`).
- `id uuid PK`
- `auth_uid uuid UNIQUE NOT NULL` (FK → `auth.users(id)`)
- `email text`
- `display_name text`
- `role text NOT NULL DEFAULT 'user'` — one of `user | admin`
- `created_at`, `updated_at`

### `categories`
- `id uuid PK`
- `name text UNIQUE NOT NULL` (e.g. Action, Drama, Comedy, Anime, Thriller)
- `slug text UNIQUE NOT NULL`
- `created_at`

### `movies`
- `id uuid PK`
- `title text NOT NULL`
- `slug text UNIQUE NOT NULL`
- `description text`
- `release_year int`
- `genre text` (free text or comma list; also link categories via join table if desired)
- `duration_minutes int`
- `poster_url text` (object-storage URL)
- `thumbnail_url text`
- `is_published boolean NOT NULL DEFAULT false`
- `created_at`, `updated_at`

### `series`
- `id uuid PK`
- `title text NOT NULL`
- `slug text UNIQUE NOT NULL`
- `description text`
- `release_year int`
- `genre text`
- `poster_url text`
- `thumbnail_url text`
- `is_published boolean NOT NULL DEFAULT false`
- `created_at`, `updated_at`

### `seasons`
- `id uuid PK`
- `series_id uuid NOT NULL FK → series(id) ON DELETE CASCADE`
- `season_number int NOT NULL`
- `title text`
- `poster_url text`
- `is_published boolean NOT NULL DEFAULT false`
- `created_at`
- `UNIQUE(series_id, season_number)`

### `episodes`
- `id uuid PK`
- `season_id uuid NOT NULL FK → seasons(id) ON DELETE CASCADE`
- `episode_number int NOT NULL`
- `title text NOT NULL`
- `description text`
- `duration_minutes int`
- `thumbnail_url text`
- `is_published boolean NOT NULL DEFAULT false`
- `created_at`, `updated_at`
- `UNIQUE(season_id, episode_number)`

### `video_sources`
One row per playable rendition. Used for **both** movies and episodes (`content_type` +
`content_id` polymorphic reference).
- `id uuid PK`
- `content_type text NOT NULL` — `movie | episode`
- `content_id uuid NOT NULL`
- `quality text NOT NULL` — `360p | 480p | 720p | 1080p | auto`
- `format text NOT NULL DEFAULT 'hls'` — `hls | mp4`
- `video_url text NOT NULL` (validated https URL, e.g. Cloudflare Stream `.m3u8`)
- `is_downloadable boolean NOT NULL DEFAULT false`
- `download_url text` (validated https URL; only used when `is_downloadable`)
- `language text DEFAULT 'en'`
- `created_at`

### `subtitles`
- `id uuid PK`
- `content_type text NOT NULL` — `movie | episode`
- `content_id uuid NOT NULL`
- `language text NOT NULL` (e.g. `en`, `es`)
- `label text` (e.g. "English")
- `format text NOT NULL` — `srt | vtt`
- `url text NOT NULL` (validated https URL)
- `created_at`

### `watch_history`
- `id uuid PK`
- `user_id uuid NOT NULL FK → users(id) ON DELETE CASCADE`
- `content_type text NOT NULL` — `movie | episode`
- `content_id uuid NOT NULL`
- `progress_seconds int NOT NULL DEFAULT 0` (resume position)
- `duration_seconds int`
- `completed boolean NOT NULL DEFAULT false`
- `updated_at`
- `UNIQUE(user_id, content_type, content_id)`

### `watchlist`
- `id uuid PK`
- `user_id uuid NOT NULL FK → users(id) ON DELETE CASCADE`
- `content_type text NOT NULL` — `movie | series`
- `content_id uuid NOT NULL`
- `created_at`
- `UNIQUE(user_id, content_type, content_id)`

Also provide RLS policies (migration `002`):
- Public `SELECT` only where `is_published = true`.
- Authenticated users can `SELECT`/`UPSERT` their own `watch_history` and `watchlist` rows
  (`auth.uid()` based), never others'.
- All writes to content tables require `role = 'admin'` (enforced in app + RLS).

---

## 5. AUTHENTICATION & ACCESS CONTROL

- Frontend sends `Authorization: Bearer <supabase_jwt>` on protected requests.
- `auth.js` middleware: extract token → `supabase.auth.getUser(token)` → on success ensure a
  matching row exists in `public.users` (create it on first login with `role='user'` unless the
  email is in the configured admin allowlist → then `role='admin'`) → attach `req.user`.
- `requireAdmin.js`: reject with `403` if `req.user.role !== 'admin'`.
- Provide a documented way to promote a user to admin: either the `ADMIN_EMAILS` env allowlist
  on first login, or a one-off SQL command in the README. Do **not** expose a public
  "make admin" endpoint.
- Supabase Auth handles signup/login on the client; your backend only needs to verify tokens,
  sync the profile, and expose `GET /api/me`.

---

## 6. REST API CONTRACT

Base path `/api`. All list endpoints return `{ data, meta: { page, limit, total } }` with
`page` (default 1) and `limit` (default 20, max 50). All errors return
`{ error: { code, message } }` with correct HTTP status codes.

### Public (no auth)
- `GET  /api/movies` — published movies; filters `?genre=&year=&sort=latest|popular&page=&limit=`
- `GET  /api/movies/:slug` — movie detail **including** its `video_sources` and `subtitles`
  metadata (but NOT the signed playback URL — that requires auth, see §7)
- `GET  /api/series` — published series; same filters
- `GET  /api/series/:slug` — series detail with seasons + episodes nested
- `GET  /api/series/:id/seasons/:seasonNumber/episodes` — episode list for a season
- `GET  /api/categories` — list categories
- `GET  /api/latest` — latest releases across movies + series (published, sorted by year/date)
- `GET  /api/search?q=&type=movie|series|all&page=&limit=` — search titles/descriptions/genres
- `GET  /api/content/:type/:id` — generic published detail (`type=movie|series|episode`)

### Authenticated (Bearer required)
- `GET  /api/me` — current profile `{ id, email, display_name, role }`
- `GET  /api/watchlist` — current user's watchlist (populated with content summaries)
- `POST /api/watchlist` — body `{ content_type, content_id }`; upsert; returns 200/201
- `DELETE /api/watchlist/:contentType/:contentId` — remove
- `GET  /api/history` — watch history with progress
- `POST /api/history` — body `{ content_type, content_id, progress_seconds, duration_seconds }`;
  upsert progress (used for **resume watching**)
- `DELETE /api/history/:contentType/:contentId`

### Streaming & download (Bearer required, authorized) — see §7
- `GET  /api/stream/:contentType/:contentId` — returns signed playback manifest data
- `GET  /api/stream/:contentType/:contentId/qualities` — available qualities
- `GET  /api/stream/:contentType/:contentId/subtitles` — subtitle track list
- `POST /api/download/:contentType/:contentId` — returns an authorized download URL (or 403)

### Admin (Bearer + `requireAdmin`) — see §8
- `GET/POST/PUT/PATCH/DELETE` for movies, series, seasons, episodes, video_sources, subtitles,
  categories — full CRUD plus publish/unpublish.

---

## 7. VIDEO STREAMING SYSTEM (core requirement)

This is the heart of the backend. Implement it carefully.

### 7.1 Playback flow
1. Frontend requests `GET /api/stream/:contentType/:contentId` with Bearer token.
2. Backend verifies auth, confirms the content is `is_published`, then resolves all
   `video_sources` rows for that content.
3. Backend returns a JSON payload:
   ```json
   {
     "contentType": "movie",
     "contentId": "...",
     "title": "...",
     "durationSeconds": 600,
     "hlsUrl": "https://<signed-master>.m3u8?token=...&expires=...",
     "qualities": [
       { "quality": "1080p", "url": "https://.../1080p.m3u8?..." },
       { "quality": "720p",  "url": "https://.../720p.m3u8?..." },
       { "quality": "480p",  "url": "https://.../480p.m3u8?..." },
       { "quality": "360p",  "url": "https://.../360p.m3u8?..." },
       { "quality": "auto",  "url": "https://.../master.m3u8?..." }
     ],
     "subtitles": [
       { "language": "en", "label": "English", "format": "vtt", "url": "https://..." }
     ],
     "resumeAtSeconds": 123
   }
   ```
   `resumeAtSeconds` is read from the user's `watch_history` — enables **resume watching**.
4. Frontend feeds `hlsUrl` to hls.js, which handles adaptive quality. Quality URLs are provided
   so the user can also force 360/480/720/1080.

### 7.2 Cloudflare Stream / HLS integration
- `config/cloudflare.js` holds a server-side adapter using the Cloudflare Stream API:
  list/upload videos, get HLS manifest URL, create signed URLs, delete videos.
- `streamService.js` signs URLs with a short TTL (e.g. 1–4 hours) using Cloudflare Stream
  signed-URL tokens or signed cookies. Secret signing key comes from env only.
- Support an **HLS master playlist** with multiple renditions so hls.js can auto-switch.
- If a source is plain `mp4` (`format='mp4'`), return it directly as a signed/protected URL.
- Normalize all stored URLs to `https`. Reject `http` at ingestion (see §12).

### 7.3 Subtitles
- Serve subtitle URLs from object storage with CORS enabled. Convert `.srt` → `.vtt` on upload
  if needed (store a `format` flag), so the player can use native `<track>` elements.
- Return subtitle tracks in the stream payload, keyed by language.

### 7.4 Download authorization
- `POST /api/download/:contentType/:contentId`:
  - require auth;
  - find a `video_source` row where `is_downloadable = true`;
  - if none → `403 Forbidden` with a clear message;
  - otherwise return a short-lived signed `download_url`.
- Downloads must be CDN-delivered, rate-limited, and never expose the raw storage path or
  credentials. Log download events (user, content, timestamp) for audit.

### 7.5 Next episode
- Include `nextEpisode` metadata in the stream payload for episodes (next `episode_number` in
  the same season, or first episode of the next season), with `{ id, title, streamPath }` so the
  frontend can render a **Next Episode** button. Returning this from the backend keeps the
  client simple.

---

## 8. ADMIN DASHBOARD API

All routes require `requireAdmin`. Provide full CRUD + publish controls:

- `POST   /api/admin/movies` — create movie (multipart for poster/thumbnail upload OR JSON with URLs)
- `PUT    /api/admin/movies/:id` — edit
- `DELETE /api/admin/movies/:id` — delete (cascade video_sources/subtitles)
- `PATCH  /api/admin/movies/:id/publish` — body `{ is_published: boolean }`
- Same pattern for `series`, `seasons`, `episodes`.
- `POST/PUT/DELETE /api/admin/video-sources` — manage quality variants, video URL, download URL,
  downloadable flag. This is where the admin enters **video streaming URLs** and **download URLs**.
- `POST/PUT/DELETE /api/admin/subtitles` — manage `.srt`/`.vtt` tracks.
- `POST/PUT/DELETE /api/admin/categories`
- `POST /api/admin/upload` — upload poster/thumbnail to object storage (Cloudflare R2 / Supabase
  Storage) and return the public URL. Validate file type/size (images only, e.g. ≤ 5 MB).
- `GET  /api/admin/analytics` — basic counts (movies, series, users, views) for the dashboard.

**Validation on admin write:** reuse §12 rules. Reject invalid video/download URLs with 400.
Never accept a client-supplied `role` field — role changes only via the documented admin path.

---

## 9. SECURITY CHECKLIST (must implement)

- Helmet.js security headers.
- CORS configured to the frontend origin(s) with credentials; no wildcard `*` in production.
- Rate limiting on auth, search, streaming and download endpoints.
- Parameterized queries / ORM — no SQL injection.
- Zod/express-validator validation on every request body/param.
- JWT verified server-side on every protected route; expired tokens → 401.
- RBAC enforced on all admin routes server-side.
- Signed URLs with short expiry for stream + download; no perpetual public media URLs.
- Secrets only in env; `.env.example` documents keys with placeholder values.
- Centralized error handler — never leak stack traces or DB errors to clients.
- Audit log table for admin actions and downloads (who, what, when).

---

## 10. ENVIRONMENT VARIABLES (provide in `.env.example`)

```
PORT=4000
NODE_ENV=development
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # server-only, never exposed
DATABASE_URL=
FRONTEND_ORIGIN=http://localhost:5173
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=            # server-only
CLOUDFLARE_STREAM_SIGNING_KEY=   # server-only, signs playback URLs
CLOUDFLARE_STREAM_KEY_ID=
CLOUDFLARE_R2_BUCKET=
CLOUDFLARE_R2_PUBLIC_BASE_URL=
ADMIN_EMAILS=admin@example.com   # comma-separated; promoted on first login
STREAM_URL_TTL_SECONDS=14400
DOWNLOAD_URL_TTL_SECONDS=300
```

---

## 11. SAMPLE CONTENT — LEGALLY AUTHORIZED DEMO MEDIA

Seed the DB with open-licensed media (Blender Foundation CC-BY films, etc.). Use these as
`video_sources` (HLS + MP4) and reference posters:

- **Big Buck Bunny** (Blender, CC-BY 3.0)
  - HLS demo: `https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8`
  - MP4 sample: `https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4`
- **Sintel** (Blender, CC-BY 3.0)
  - HLS: `https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8`
  - MP4 sample: `https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4`
- **Tears of Steel** (Blender, CC-BY 3.0)
  - MP4 sample: `https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4`
- **Elephants Dream**, **Cosmos Laundromat** (Blender open movies) as additional entries.
- Public test HLS variants with multiple qualities (for the `qualities` array):
  `https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8` (multi-bitrate master).

Mark these sources `is_downloadable = true` for at least one entry so the Download button can
be demonstrated, and set `is_published = true` so they appear in the catalog. Include at least
one example series with 2 seasons and 2–3 episodes to exercise nested routes, a couple of
categories, and one sample subtitle track (`https://storage.googleapis.com/gtv-videos-bucket/sample/subtitles/` style or a valid vtt URL).

> Reminder in code/README: only add content you own or are licensed to distribute.

---

## 12. URL VALIDATION RULES

Before storing any `video_url`, `download_url`, or `subtitle.url`:
- Must be a valid URL using `new URL()`.
- Protocol must be `https:` only.
- Host must be on an allowlist (e.g. `*.cloudflarestream.com`, `*.r2.dev`, your CDN domain,
  `test-streams.mux.dev`, `storage.googleapis.com` for demos). Reject everything else.
- Reject credentials in URL (`user:pass@host`), and reject relative or `data:`/`file:`/`javascript:`
  schemes.
- Optionally HEAD-check reachability (with timeout) before saving; do not store dead links.
- Return `400 Bad Request` with a descriptive error when validation fails.

---

## 13. ACCEPTANCE CRITERIA (definition of done)

- [ ] `pnpm install && pnpm dev` starts the server; migrations + seed produce a populated DB.
- [ ] Supabase Auth tokens verified; `/api/me` works; roles synced; admin allowlist promotes admin.
- [ ] Non-admin gets `403` on every `/api/admin/*` route; unauthenticated gets `401`.
- [ ] Public catalog/search/latest endpoints work with pagination and filters.
- [ ] Movie & series detail routes return correct nested data.
- [ ] `GET /api/stream/:type/:id` returns signed HLS master URL + 360/480/720/1080 variants +
      subtitle tracks + `resumeAtSeconds` + `nextEpisode`.
- [ ] Watch history resume value persists and is returned on subsequent stream requests.
- [ ] Watchlist add/remove/list works and is scoped to the current user.
- [ ] Download endpoint returns a signed URL when `is_downloadable=true`, else `403`.
- [ ] Admin can create/edit/delete/publish movies, series, seasons, episodes, sources and
      subtitles; uploads images; invalid URLs are rejected.
- [ ] No secret keys or credentials appear in any API response, log, or committed file.
- [ ] Tests in `tests/` pass; README documents setup, env vars, migrations and admin creation.
- [ ] CORS works with the React dev server; API payloads are mobile-friendly (paginated).

---

## 14. FINAL NOTE

Return the **complete source tree** with a short summary of: (a) how to run it, (b) how to
create the first admin, (c) how playback signing works, and (d) which demo content is seeded.
Do not skip the security requirements — they are part of the deliverable, not extras.
