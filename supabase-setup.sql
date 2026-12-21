-- ============================================================
-- StreamPlatform — ONE-TIME database setup
-- Paste this ENTIRE file into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- ---------- ENUM types ----------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('user', 'admin');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'content_type') THEN
    CREATE TYPE content_type AS ENUM ('movie', 'series', 'episode');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'subtitle_format') THEN
    CREATE TYPE subtitle_format AS ENUM ('srt', 'vtt');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'video_format') THEN
    CREATE TYPE video_format AS ENUM ('hls', 'mp4');
  END IF;
END
$$;

-- ---------- Tables ----------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'User',
  role user_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.movies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  release_year INTEGER,
  genre TEXT,
  duration_minutes INTEGER,
  poster_url TEXT,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  release_year INTEGER,
  genre TEXT,
  poster_url TEXT,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  title TEXT,
  poster_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT unique_series_season UNIQUE (series_id, season_number)
);

CREATE TABLE IF NOT EXISTS public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  duration_minutes INTEGER,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unique_season_episode UNIQUE (season_id, episode_number)
);

CREATE TABLE IF NOT EXISTS public.video_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type content_type NOT NULL,
  content_id UUID NOT NULL,
  quality TEXT NOT NULL, -- '360p' | '480p' | '720p' | '1080p' | 'auto'
  format video_format NOT NULL DEFAULT 'hls', -- 'hls' | 'mp4'
  video_url TEXT NOT NULL,
  is_downloadable BOOLEAN NOT NULL DEFAULT false,
  download_url TEXT,
  language TEXT DEFAULT 'en',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.subtitles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type content_type NOT NULL,
  content_id UUID NOT NULL,
  language TEXT NOT NULL,
  label TEXT,
  format subtitle_format NOT NULL,
  url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.watch_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content_type content_type NOT NULL,
  content_id UUID NOT NULL,
  progress_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER,
  completed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE (user_id, content_type, content_id)
);

CREATE TABLE IF NOT EXISTS public.watchlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content_type content_type NOT NULL,
  content_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE (user_id, content_type, content_id)
);

-- ---------- Helper functions (used by RLS) ----------
CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.users WHERE auth_uid = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.users WHERE auth_uid = auth.uid() AND role = 'admin');
$$;

-- ---------- Enable RLS ----------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subtitles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;

-- ---------- Grants ----------
GRANT SELECT ON public.categories, public.movies, public.series, public.seasons,
  public.episodes, public.video_sources, public.subtitles TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT ALL ON public.watchlist, public.watch_history TO authenticated;
GRANT ALL ON public.categories, public.movies, public.series, public.seasons,
  public.episodes, public.video_sources, public.subtitles TO authenticated;

-- ---------- Policies (drop first for idempotency) ----------
DROP POLICY IF EXISTS "Public can read published movies" ON public.movies;
CREATE POLICY "Public can read published movies" ON public.movies
  FOR SELECT USING (is_published = true);
DROP POLICY IF EXISTS "Admin can manage movies" ON public.movies;
CREATE POLICY "Admin can manage movies" ON public.movies
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published series" ON public.series;
CREATE POLICY "Public can read published series" ON public.series
  FOR SELECT USING (is_published = true);
DROP POLICY IF EXISTS "Admin can manage series" ON public.series;
CREATE POLICY "Admin can manage series" ON public.series
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published seasons" ON public.seasons;
CREATE POLICY "Public can read published seasons" ON public.seasons
  FOR SELECT USING (is_published = true);
DROP POLICY IF EXISTS "Admin can manage seasons" ON public.seasons;
CREATE POLICY "Admin can manage seasons" ON public.seasons
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published episodes" ON public.episodes;
CREATE POLICY "Public can read published episodes" ON public.episodes
  FOR SELECT USING (is_published = true);
DROP POLICY IF EXISTS "Admin can manage episodes" ON public.episodes;
CREATE POLICY "Admin can manage episodes" ON public.episodes
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read categories" ON public.categories;
CREATE POLICY "Public can read categories" ON public.categories
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin can manage categories" ON public.categories;
CREATE POLICY "Admin can manage categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read video sources" ON public.video_sources;
CREATE POLICY "Public can read video sources" ON public.video_sources
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin can manage video sources" ON public.video_sources;
CREATE POLICY "Admin can manage video sources" ON public.video_sources
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read subtitles" ON public.subtitles;
CREATE POLICY "Public can read subtitles" ON public.subtitles
  FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin can manage subtitles" ON public.subtitles;
CREATE POLICY "Admin can manage subtitles" ON public.subtitles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can read own profile" ON public.users;
CREATE POLICY "Users can read own profile" ON public.users
  FOR SELECT USING (auth_uid = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "Users can insert own profile" ON public.users;
CREATE POLICY "Users can insert own profile" ON public.users
  FOR INSERT WITH CHECK (auth_uid = auth.uid());
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
CREATE POLICY "Users can update own profile" ON public.users
  FOR UPDATE USING (auth_uid = auth.uid()) WITH CHECK (auth_uid = auth.uid());

DROP POLICY IF EXISTS "Users can manage own watchlist" ON public.watchlist;
CREATE POLICY "Users can manage own watchlist" ON public.watchlist
  FOR ALL USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

DROP POLICY IF EXISTS "Users can manage own watch_history" ON public.watch_history;
CREATE POLICY "Users can manage own watch_history" ON public.watch_history
  FOR ALL USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

-- ---------- Indexes ----------
CREATE INDEX IF NOT EXISTS idx_movies_slug ON public.movies(slug);
CREATE INDEX IF NOT EXISTS idx_movies_published ON public.movies(is_published);
CREATE INDEX IF NOT EXISTS idx_series_slug ON public.series(slug);
CREATE INDEX IF NOT EXISTS idx_series_published ON public.series(is_published);
CREATE INDEX IF NOT EXISTS idx_seasons_series_id ON public.seasons(series_id);
CREATE INDEX IF NOT EXISTS idx_episodes_season_id ON public.episodes(season_id);
CREATE INDEX IF NOT EXISTS idx_episodes_published ON public.episodes(is_published);
CREATE INDEX IF NOT EXISTS idx_video_sources_content ON public.video_sources(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_subtitles_content ON public.subtitles(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_watch_history_user ON public.watch_history(user_id);
CREATE INDEX IF NOT EXISTS idx_watchlist_user ON public.watchlist(user_id);
CREATE INDEX IF NOT EXISTS idx_users_auth_uid ON public.users(auth_uid);

-- ============================================================
-- SEED DATA (legally open demo media — Blender open movies + sample streams)
-- Posters are served from the live site: /posters/*.jpg
-- ============================================================
INSERT INTO public.categories (name, slug) VALUES
  ('Action', 'action'), ('Drama', 'drama'), ('Comedy', 'comedy'),
  ('Anime', 'anime'), ('Thriller', 'thriller'), ('Sci-Fi', 'sci-fi'),
  ('Animation', 'animation'), ('Horror', 'horror'), ('Adventure', 'adventure')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.movies (title, slug, description, release_year, genre, duration_minutes, poster_url, thumbnail_url, is_published) VALUES
  ('Big Buck Bunny', 'big-buck-bunny', 'A funny bunny has his ears stolen by three giant rats and decides to teach the bullies a lesson.', 2008, 'Animation, Comedy', 10,
   'https://ankit67899.github.io/stream-platform/posters/bbb.jpg', 'https://ankit67899.github.io/stream-platform/posters/bbb.jpg', true),
  ('Sintel', 'sintel', 'Sintel is a young woman searching for a baby dragon she once rescued, crossing frozen wastes and treacherous mountains.', 2010, 'Action, Adventure, Fantasy', 15,
   'https://ankit67899.github.io/stream-platform/posters/sintel.jpg', 'https://ankit67899.github.io/stream-platform/posters/sintel.jpg', true),
  ('Tears of Steel', 'tears-of-steel', 'A post-apocalyptic tale: forty years after robots took over Earth, a group of scientists tries to save humanity by rewriting history.', 2012, 'Action, Sci-Fi', 12,
   'https://ankit67899.github.io/stream-platform/posters/tears.jpg', 'https://ankit67899.github.io/stream-platform/posters/tears.jpg', true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.video_sources (content_type, content_id, quality, format, video_url, is_downloadable, language)
VALUES
  ('movie', (SELECT id FROM public.movies WHERE slug='big-buck-bunny'), '720p', 'hls', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', true, 'en'),
  ('movie', (SELECT id FROM public.movies WHERE slug='big-buck-bunny'), '480p', 'hls', 'https://test-streams.mux.dev/gravitybristle/gravitybristle.m3u8', false, 'en'),
  ('movie', (SELECT id FROM public.movies WHERE slug='sintel'), '1080p', 'hls', 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8', true, 'en'),
  ('movie', (SELECT id FROM public.movies WHERE slug='tears-of-steel'), '720p', 'mp4', 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4', true, 'en');

INSERT INTO public.series (title, slug, description, release_year, genre, poster_url, thumbnail_url, is_published) VALUES
  ('Stranger Things', 'stranger-things', 'When a young boy disappears, his friends uncover dark secrets about their town, secret experiments and a terrifying alternate dimension.', 2016, 'Sci-Fi, Horror, Drama',
   'https://ankit67899.github.io/stream-platform/posters/stranger.jpg', 'https://ankit67899.github.io/stream-platform/posters/stranger.jpg', true),
  ('The Crown', 'the-crown', 'Queen Elizabeth II''s reign and the events that shaped the second half of the 20th century.', 2016, 'Drama, History',
   'https://ankit67899.github.io/stream-platform/posters/crown.jpg', 'https://ankit67899.github.io/stream-platform/posters/crown.jpg', true),
  ('Attack on Titan', 'attack-on-titan', 'Humanity fights for survival behind giant walls against man-eating Titans.', 2013, 'Anime, Action, Drama',
   'https://ankit67899.github.io/stream-platform/posters/aot.jpg', 'https://ankit67899.github.io/stream-platform/posters/aot.jpg', true),
  ('Demon Slayer', 'demon-slayer', 'A kind-hearted boy becomes a demon slayer after his family is slaughtered and his sister is turned into a demon.', 2019, 'Anime, Fantasy, Action',
   'https://ankit67899.github.io/stream-platform/posters/demon.jpg', 'https://ankit67899.github.io/stream-platform/posters/demon.jpg', true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.seasons (series_id, season_number, title, is_published) VALUES
  ((SELECT id FROM public.series WHERE slug='stranger-things'), 1, 'Season 1', true),
  ((SELECT id FROM public.series WHERE slug='the-crown'), 1, 'Season 1', true),
  ((SELECT id FROM public.series WHERE slug='attack-on-titan'), 1, 'Season 1', true),
  ((SELECT id FROM public.series WHERE slug='demon-slayer'), 1, 'Season 1', true)
ON CONFLICT (series_id, season_number) DO NOTHING;

INSERT INTO public.episodes (season_id, episode_number, title, description, duration_minutes, is_published)
SELECT s.id, 1, 'Episode 1', 'The story begins.', 50, true
  FROM public.seasons s JOIN public.series sr ON sr.id = s.series_id
  WHERE sr.slug IN ('stranger-things','the-crown','attack-on-titan','demon-slayer') AND s.season_number = 1
ON CONFLICT (season_id, episode_number) DO NOTHING;

INSERT INTO public.episodes (season_id, episode_number, title, description, duration_minutes, is_published)
SELECT s.id, 2, 'Episode 2', 'The story continues.', 50, true
  FROM public.seasons s JOIN public.series sr ON sr.id = s.series_id
  WHERE sr.slug IN ('stranger-things','the-crown','attack-on-titan','demon-slayer') AND s.season_number = 1
ON CONFLICT (season_id, episode_number) DO NOTHING;

INSERT INTO public.video_sources (content_type, content_id, quality, format, video_url, is_downloadable, language)
SELECT 'episode', e.id, '720p', 'hls', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', false, 'en'
FROM public.episodes e
WHERE NOT EXISTS (SELECT 1 FROM public.video_sources v WHERE v.content_id = e.id);

INSERT INTO public.subtitles (content_type, content_id, language, label, format, url)
SELECT 'movie', m.id, 'en', 'English', 'vtt', 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny_subtitles.vtt'
FROM public.movies m WHERE m.slug = 'big-buck-bunny'
AND NOT EXISTS (SELECT 1 FROM public.subtitles s WHERE s.content_id = m.id);

SELECT 'StreamPlatform database setup complete' AS message;
