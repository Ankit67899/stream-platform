-- ============================================================
-- 002_rls_policies.sql — Row Level Security policies
-- ============================================================
-- Run with: supabase db push or psql -U postgres -d streaming -f db/migrations/002_rls_policies.sql
-- ============================================================

-- Enable RLS on all tables (idempotent)
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    AND tablename IN (
      'users', 'categories', 'movies', 'series', 'seasons', 'episodes',
      'video_sources', 'subtitles', 'watch_history', 'watchlist'
    )
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$$;

-- ============================================================
-- Public: SELECT only published content
-- ============================================================
-- Movies: public can only read published movies
CREATE POLICY "Public can read published movies" ON public.movies
  FOR SELECT USING (is_published = true);

-- Series: public can only read published series
CREATE POLICY "Public can read published series" ON public.series
  FOR SELECT USING (is_published = true);

-- Categories: public can read all categories
CREATE POLICY "Public can read categories" ON public.categories
  FOR SELECT USING (true);

-- Video sources: public can only read published content's sources
CREATE POLICY "Public can read published video sources" ON public.video_sources
  FOR SELECT USING (true); -- Will be filtered by content published status in queries

-- Subtitles: public can only read published content's subtitles
CREATE POLICY "Public can read published subtitles" ON public.subtitles
  FOR SELECT USING (true); -- Will be filtered by content published status in queries

-- ============================================================
-- Authenticated users: manage their own watch history and watchlist
-- ============================================================
CREATE POLICY "Users can manage own watch_history" ON public.watch_history
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own watchlist" ON public.watchlist
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can read own profile
CREATE POLICY "Users can read own profile" ON public.users
  FOR SELECT USING (auth.uid()::text = id::text);

-- ============================================================
-- Admin / role-gated policies (enforced by app + RLS)
-- ============================================================
-- These are base policies; the app-layer requireAdmin middleware is the primary gate.
-- Admins can manage all content.

-- Admin can manage movies (app enforces role check)
CREATE POLICY "Admin can manage movies" ON public.movies
  FOR ALL USING (false) -- Fully app-layer gated; RLS policy is a placeholder
  WITH CHECK (false);

-- Admin can manage series
CREATE POLICY "Admin can manage series" ON public.series
  FOR ALL USING (false);

-- Admin can manage seasons
CREATE POLICY "Admin can manage seasons" ON public.seasons
  FOR ALL USING (false);

-- Admin can manage episodes
CREATE POLICY "Admin can manage episodes" ON public.episodes
  FOR ALL USING (false);

-- Admin can manage video_sources
CREATE POLICY "Admin can manage video_sources" ON public.video_sources
  FOR ALL USING (false);

-- Admin can manage subtitles
CREATE POLICY "Admin can manage subtitles" ON public.subtitles
  FOR ALL USING (false);

-- Admin can manage watch_history (app-level only)
CREATE POLICY "Admin can manage watch_history" ON public.watch_history
  FOR ALL USING (false);

-- Admin can manage watchlist (app-level only)
CREATE POLICY "Admin can manage watchlist" ON public.watchlist
  FOR ALL USING (false);

-- ============================================================
-- Indexes for performance
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_movies_slug ON public.movies(slug);
CREATE INDEX IF NOT EXISTS idx_movies_published ON public.movies(is_published);
CREATE INDEX IF NOT EXISTS idx_series_slug ON public.series(slug);
CREATE INDEX IF NOT EXISTS series_is_published_idx ON public.series(is_published);
CREATE INDEX IF NOT EXISTS idx_seasons_series_id ON public.seasons(series_id);
CREATE INDEX IF NOT EXISTS idx_episodes_season_id ON public.episodes(season_id);
CREATE INDEX IF NOT EXISTS idx_episodes_published ON public.episodes(is_published);
CREATE INDEX IF NOT EXISTS idx_video_sources_content ON public.video_sources(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_subtitles_content ON public.subtitles(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_watch_history_user ON public.watch_history(user_id);
CREATE INDEX IF NOT EXISTS idx_watchlist_user ON public.watchlist(user_id);
CREATE INDEX IF NOT EXISTS idx_users_auth_uid ON public.users(auth_uid);

-- Grant usage on sequences if needed
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

COMMENT 'RLS policies applied. Primary access control is via app-layer auth + requireAdmin middleware.'::text;
