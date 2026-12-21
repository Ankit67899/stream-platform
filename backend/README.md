# Streaming Platform Backend

## Overview

Complete Node.js Express backend for a movie and web-series streaming platform inspired by Netflix and Amazon Prime.

## Tech Stack

- **Runtime:** Node.js 20 LTS
- **Framework:** Express.js 4.x
- **Database:** PostgreSQL via Supabase
- **Auth:** Supabase Auth (JWT)
- **Video:** HLS (.m3u8) + Cloudflare Stream
- **Validation:** Zod / express-validator
- **Rate Limiting:** express-rate-limit
- **Security:** Helmet.js, CORS, parameterized queries

## Prerequisites

- Node.js 20+
- pnpm package manager
- Supabase project with PostgreSQL enabled
- Cloudflare account (for video hosting and signed URLs)

## Installation

```bash
# 1. Install dependencies
pnpm install

# 2. Environment setup
cp .env.example .env
# Fill in your Supabase credentials, Cloudflare keys, etc.

# 3. Database setup
# Option A: Using Supabase CLI
pnpm db:push

# Option B: Manual SQL
psql -U postgres -c "CREATE DATABASE streaming"
psql -U postgres -d streaming -f backend/db/migrations/001_schema.sql
psql -U postgres -d streaming -f backend/db/migrations/002_rls_policies.sql
psql -U postgres -d streaming -f backend/db/seed.sql

# 4. Start the server
pnpm dev
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start server with nodemon (development mode) |
| `pnpm start` | Start production server |
| `pnpm db:push` | Push migrations to Supabase |
| `pnpm db:migrate` | Run raw SQL migration |
| `pnpm seed` | Seed database with demo content |

## API Base Path

All endpoints prefix with `/api`

## Environment Variables

See `.env.example` for all required variables. Key ones:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL` — Supabase PostgreSQL connection string
- `FRONTEND_ORIGIN` — Your React app origin
- `ADMIN_EMAILS` — Comma-separated list for admin promotion
- `CLOUDFLARE_*` — Cloudflare Stream/R2 credentials

## Security

- **JWT verification** on every protected route
- **Role-based access control** — `requireAdmin` middleware gates all admin routes
- **Signed URLs** with short TTL (4h stream, 5min download)
- **URL validation** — only approved CDN hosts allowed
- **Helmet.js** security headers
- **Rate limiting** on all sensitive endpoints
- **No secrets** in API responses or logged to console

## API Contract

### Public Endpoints (no auth required)

- `GET /api/health` — Health check
- `GET /api/movies` — Published movies with filters (genre, year, sort, pagination)
- `GET /api/movies/:slug` — Movie detail with video_sources & subtitles metadata
- `GET /api/series` — Published series with filters
- `GET /api/series/:slug` — Series detail with seasons + episodes nested
- `GET /api/categories` — List categories
- `GET /api/latest` — Latest releases (movies + series)
- `GET /api/search?q=` — Search titles/descriptions/genres
- `GET /api/content/:type/:id` — Generic published detail

### Authenticated Endpoints (Bearer token required)

- `GET /api/me` — Current user profile
- `GET /api/watchlist` — User's watchlist (user-scoped)
- `POST /api/watchlist` — Add/upsert item to watchlist
- `DELETE /api/watchlist/:type/:id` — Remove from watchlist
- `GET /api/history` — Watch history with progress
- `POST /api/history` — Update watch progress (resume watching)
- `DELETE /api/history/:type/:id` — Remove history entry

### Streaming & Download (Bearer + authorized)

- `GET /api/stream/:type/:id` — Signed HLS playback URL + qualities + subtitles + resume
- `GET /api/stream/:type/:id/qualities` — Available quality variants
- `GET /api/stream/:type/:id/subtitles` — Subtitle track list
- `POST /api/download/:type/:id` — Authorized download URL (403 if not downloadable)

### Admin Endpoints (Bearer + `requireAdmin`)

- Full CRUD for movies, series, seasons, episodes, video_sources, subtitles, categories
- `POST /api/admin/upload` — Upload poster/thumbnail URLs
- `PATCH /api/admin/movies/:id/publish` — Publish/unpublish
- `GET /api/admin/analytics` — Dashboard counts

## Database Schema

Migrations in `db/migrations/`:

- `001_schema.sql` — All table definitions (users, categories, movies, series, seasons, episodes, video_sources, subtitles, watch_history, watchlist)
- `002_rls_policies.sql` — Row Level Security policies

Seed data in `db/seed.sql` includes:
- Blender open movies (Big Buck Bunny, Sintel, Tears of Steel) with video_sources
- Categories (Action, Drama, Comedy, Anime, Thriller)
- Sample series with seasons and episodes
- User profiles (syncs with Supabase Auth)

## Running Tests

```bash
pnpm test
```

Test files in `tests/` cover:
- Auth flow and profile sync
- Catalog endpoints
- Admin CRUD operations
- Streaming URL generation
- Download authorization
- Watchlist and history management

## Cloudflare Stream Integration

The backend includes Cloudflare Stream adapter in `src/config/cloudflare.js` (template). Key operations:

- List videos: `POST https://api.cloudflare.com/client/v4/accounts/{account_id}/stream/videos`
- Get HLS manifest: `GET https://{account_id}.cloudflarestream.com/{video_id}/manifest.m3u8`
- Create signed URL: Use Cloudflare signed tokens with short TTL
- Delete video: `DELETE https://api.cloudflare.com/client/v4/accounts/{account_id}/stream/videos/{video_id}`

All Cloudflare credentials live only in environment variables — never exposed in API responses.

## Admin Setup

1. Start the server
2. Register a new account via `POST /api/auth/signup`
3. If the user's email matches `ADMIN_EMAILS` in `.env`, their role will be set to `admin`
4. Otherwise, promote manually with SQL:

```sql
UPDATE public.users SET role = 'admin' WHERE email = 'user@example.com';
```

Or use the Supabase dashboard to edit the user role directly.

## License

This project is for demonstration purposes. Only add content you own or are licensed to distribute.

---
Generated with Claude Code