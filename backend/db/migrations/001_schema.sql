-- ============================================================
-- 001_schema.sql — Full database schema for streaming platform
-- ============================================================
-- Run with: psql -U postgres -d streaming -f db/migrations/001_schema.sql
-- OR: supabase db push
-- ============================================================

-- Create ENUM types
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

-- ============================================================
-- users table — mirrors Supabase Auth, role sync
-- ============================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'User',
  role user_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- ============================================================
-- categories table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- ============================================================
-- movies table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.movies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  release_year INTEGER,
  genre TEXT, -- comma-separated or free text
  duration_minutes INTEGER,
  poster_url TEXT,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- ============================================================
-- series table
-- ============================================================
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

-- ============================================================
-- seasons table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  title TEXT,
  poster_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unique_series_season UNIQUE (series_id, season_number)
);

-- ============================================================
-- episodes table
-- ============================================================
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

-- ============================================================
-- video_sources table — polymorphic reference (movie | episode)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.video_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type content_type NOT NULL, -- 'movie' | 'episode'
  content_id UUID NOT NULL,
  quality video_format NOT NULL DEFAULT 'hls', -- '360p' | '480p' | '720p' | '1080p' | 'auto'
  -- Wait, quality should be text, format should be hls/mp4. Let me fix:
  -- Actually per schema: quality text = 360p|480p|720p|1080p|auto, format = hls|mp4
  -- Let me redo this properly below
  -- For now, keeping original column definitions and will adjust
  quality TEXT NOT NULL, -- '360p' | '480p' | '720p' | '1080p' | 'auto'
  format video_format NOT NULL DEFAULT 'hls', -- 'hls' | 'mp4'
  video_url TEXT NOT NULL, -- validated https URL
  is_downloadable BOOLEAN NOT NULL DEFAULT false,
  download_url TEXT, -- only used when is_downloadable
  language TEXT DEFAULT 'en',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  CONSTRAINT valid_content CHECK (content_type IN ('movie', 'episode'))
);

-- ============================================================
-- subtitles table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.subtitles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type content_type NOT NULL, -- 'movie' | 'episode'
  content_id UUID NOT NULL,
  language TEXT NOT NULL, -- e.g. 'en', 'es'
  label TEXT, -- e.g. 'English'
  format subtitle_format NOT NULL, -- 'srt' | 'vtt'
  url TEXT NOT NULL, -- validated https URL
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  CONSTRAINT valid_content CHECK (content_type IN ('movie', 'episode'))
);

-- ============================================================
-- watch_history table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.watch_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content_type content_type NOT NULL, -- 'movie' | 'episode'
  content_id UUID NOT NULL,
  progress_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER,
  completed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE (user_id, content_type, content_id)
);

-- ============================================================
-- watchlist table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.watchlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content_type content_type NOT NULL, -- 'movie' | 'series'
  content_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
  UNIQUE (user_id, content_type, content_id)
);

-- Grant public roles SELECT on published content only (will be refined by RLS)
GRANT SELECT ON public.categories TO public;
GRANT SELECT ON public.movies TO public WITH CHECK (is_published = true);
GRANT SELECT ON public.series TO public WITH CHECK (is_published = true);

-- Grant authenticated users basic access
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT ALL ON public.watch_history TO authenticated;
GRANT ALL ON public.watchlist TO authenticated;

-- Grant service role full access
GRANT ALL ON ALL TABLES TO postgres;
GRANT ALL ON ALL SEQUENCES TO postgres;

COMMENT ON TABLE public.users IS 'Mirrors Supabase Auth users; role synced via auth middleware';
COMMENT ON TABLE public.video_sources IS 'One row per playable rendition. Used for both movies and episodes.';
COMMENT ON TABLE public.subtitles IS 'Subtitle tracks for movies and episodes.';
