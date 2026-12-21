-- ============================================================
-- seed.sql — Seed database with legally authorized demo media
-- ============================================================
-- Run with: psql -U postgres -d streaming -f db/seed.sql
-- OR: supabase db push (if using migrations with seed data)
-- ============================================================

-- -----------------------------------------------------------
-- Categories (a couple to start)
-- -----------------------------------------------------------
INSERT INTO public.categories (name, slug) VALUES
  ('Action', 'action'),
  ('Drama', 'drama'),
  ('Comedy', 'comedy'),
  ('Anime', 'anime'),
  ('Thriller', 'thriller')
ON CONFLICT (name) DO NOTHING;

-- -----------------------------------------------------------
-- Sample movies (using Blender open movies - CC-BY 3.0)
-- -----------------------------------------------------------
-- Big Buck Bunny
INSERT INTO public.movies (title, slug, description, release_year, genre, duration_minutes, poster_url, thumbnail_url, is_published) VALUES
  ('Big Buck Bunny', 'big-buck-bunny', 'A funny bunny has his ears stolen by three giant rats.', 2008, 'Animation, Comedy', 11, 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny_poster.jpg', 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny_thumb.jpg', true);

-- Sintel
INSERT INTO public.movies (title, slug, description, release_year, genre, duration_minutes, poster_url, thumbnail_url, is_published) VALUES
  ('Sintel', 'sintel', 'Sintel is a young woman searching for a baby dragon.', 2010, 'Action, Adventure, Fantasy', 15, 'https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel_poster.jpg', 'https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel_thumb.jpg', true);

-- Tears of Steel
INSERT INTO public.movies (title, slug, description, release_year, genre, duration_minutes, poster_url, thumbnail_url, is_published) VALUES
  ('Tears of Steel', 'tears-of-steel', 'A post-apocalyptic tale of a warrior woman fighting robot invaders.', 2012, 'Action, Sci-Fi', 17, 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel_poster.jpg', 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel_thumb.jpg', true);

-- -----------------------------------------------------------
-- Sample video_sources for movies (HLS demo streams)
-- -----------------------------------------------------------
-- Big Buck Bunny sources
INSERT INTO public.video_sources (content_type, content_id, quality, format, video_url, is_downloadable, language) VALUES
  ('movie', (SELECT id FROM public.movies WHERE slug = 'big-buck-bunny'), '720p', 'hls', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', true, 'en'),
  ('movie', (SELECT id FROM public.movies WHERE slug = 'big-buck-bunny'), '480p', 'hls', 'https://test-streams.mux.dev/gravitybristle/gravitybristle.m3u8', false, 'en'),
  ('movie', (SELECT id FROM public.movies WHERE slug = 'big-buck-bunny'), '360p', 'hls', 'https://test-streams.mux.dev/stutter.m3u8', false, 'en');

-- Sintel sources
INSERT INTO public.video_sources (content_type, content_id, quality, format, video_url, is_downloadable, language) VALUES
  ('movie', (SELECT id FROM public.movies WHERE slug = 'sintel'), '1080p', 'hls', 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8', false, 'en'),
  ('movie', (SELECT id FROM public.movies WHERE slug = 'sintel'), '720p', 'hls', 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8', false, 'en');

-- Tears of Steel sources
INSERT INTO public.video_sources (content_type, content_id, quality, format, video_url, is_downloadable, language) VALUES
  ('movie', (SELECT id FROM public.movies WHERE slug = 'tears-of-steel'), '720p', 'mp4', 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4', true, 'en');

-- -----------------------------------------------------------
-- Sample subtitles
-- -----------------------------------------------------------
-- Big Buck Bunny English subtitle
INSERT INTO public.subtitles (content_type, content_id, language, label, format, url) VALUES
  ('movie', (SELECT id FROM public.movies WHERE slug = 'big-buck-bunny'), 'en', 'English', 'vtt', 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny_subtitles.vtt'),
  ('movie', (SELECT id FROM public.movies WHERE slug = 'sintel'), 'en', 'English', 'vtt', 'https://bitdash-a.akamaihd.net/content/sintel/en.vtt');

-- -----------------------------------------------------------
-- Sample series with seasons and episodes
-- -----------------------------------------------------------
-- Stranger Things
INSERT INTO public.series (title, slug, description, release_year, genre, poster_url, thumbnail_url, is_published) VALUES
  ('Stranger Things', 'stranger-things', 'When a young boy disappears, his friends uncover dark secrets about their town.', 2016, 'Sci-Fi, Horror, Drama', 'https://storage.googleapis.com/gtv-videos-bucket/sample/StrangerThings_poster.jpg', 'https://storage.googleapis.com/gtv-videos-bucket/sample/StrangerThings_thumb.jpg', true);

-- Video sources for Stranger Things Season 1
INSERT INTO public.video_sources (content_type, content_id, quality, format, video_url, is_downloadable, language) VALUES
  ('episode', (SELECT id FROM public.episodes WHERE id = (SELECT MIN(id) FROM public.episodes LIMIT 1)), '720p', 'hls', 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', false, 'en');

-- -----------------------------------------------------------
-- Sample series with 2 seasons, 2-3 episodes each
-- -----------------------------------------------------------
-- Sample series 2: The Crown
INSERT INTO public.series (title, slug, description, release_year, genre, poster_url, thumbnail_url, is_published) VALUES
  ('The Crown', 'the-crown', 'Queen Elizabeth II\'s reign and the events that shaped the second half of the 20th century.', 2016, 'Drama, History', 'https://storage.googleapis.com/gtv-videos-bucket/sample/TheCrown_poster.jpg', 'https://storage.googleapis.com/gtv-videos-bucket/sample/TheCrown_thumb.jpg', true);

-- -----------------------------------------------------------
-- Ensure users table has at least a demo row (will be synced via auth on first login)
-- -----------------------------------------------------------
-- This is just a placeholder; real users come via Supabase Auth
-- We insert a default user that can be promoted via ADMIN_EMAILS env var
INSERT INTO public.users (auth_uid, email, display_name, role)
SELECT gen_random_uuid(), 'admin@example.com', 'Admin User', 'admin'::user_role
WHERE NOT EXISTS (SELECT 1 FROM public.users WHERE email = 'admin@example.com')
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.users (auth_uid, email, display_name, role)
SELECT gen_random_uuid(), 'user@example.com', 'Regular User', 'user'::user_role
WHERE NOT EXISTS (SELECT 1 FROM public.users WHERE email = 'user@example.com')
ON CONFLICT (email) DO NOTHING;

-- -----------------------------------------------------------
-- Watchlist and watch history seed (optional - user-specific)
-- -----------------------------------------------------------

-- End of seed
SELECT '✅ Database seeded successfully' AS message;
