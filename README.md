# StreamPlatform — Watch Movies, Web Series & Anime

Live site: https://ankit67899.github.io/stream-platform/

A real streaming website: browse trending movies, web series and anime, search and
filter by category, open title pages with seasons/episodes, play video (HLS/MP4
with quality + subtitle selection), save a personal watchlist, and sign in with
real accounts (Supabase Auth). Admins (email in `VITE_ADMIN_EMAIL`) get the
`/admin` dashboard to add/publish/delete titles.

## Architecture

- **Frontend**: React + Vite + Tailwind, deployed on GitHub Pages
  (`.github/workflows/pages.yml`).
- **Database/Auth**: Supabase (Postgres + Auth). The frontend talks to Supabase
  directly with the public anon key; Row Level Security protects the data.
- `backend/` contains the earlier Express API implementation, kept for reference;
  the live site does not depend on it.

## One-time database setup

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the entire contents of [`supabase-setup.sql`](./supabase-setup.sql) and click **Run**.
3. This creates all tables, security policies, and seed catalogue (open-license
   demo movies/series with sample streams). Posters are served from
   `frontend/public/posters/`.

## Local development

```bash
cd frontend
pnpm install
cp .env.example .env   # fill in your Supabase URL + anon key
pnpm run dev           # http://localhost:5173
```

## Deployment (GitHub Pages)

Pushing to `main` triggers the workflow, which builds with:

- `VITE_BASE=/stream-platform/`
- Repo variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ADMIN_EMAIL`
  (Settings → Secrets and variables → Actions → Variables)

A `dist/404.html` copy of the app shell is generated so direct links/refreshes on
routes like `/movies` work on GitHub Pages.
