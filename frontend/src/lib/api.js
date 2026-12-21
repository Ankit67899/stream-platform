import { supabase, ADMIN_EMAIL } from './supabase'

// All catalogue reads go to Supabase (PostgREST). Every function fails soft
// (empty list / null) so pages render empty states instead of crashing if
// the database is unreachable or tables are not created yet.

const POSTER_FALLBACK = `${import.meta.env.BASE_URL}posters/thumb1.jpg`

export const posterOf = (row) => row?.poster_url || row?.thumbnail_url || POSTER_FALLBACK

export const toMovieCard = (row) => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  subtitle: row.genre || '',
  genre: row.genre || '',
  year: row.release_year || '',
  thumb: posterOf(row),
  poster: posterOf(row),
  description: row.description || '',
  duration: row.duration_minutes || null,
  type: 'Movie',
})

export const toSeriesCard = (row) => {
  const seasonCount = Array.isArray(row.seasons) ? row.seasons.length : 0
  const episodeCount = Array.isArray(row.seasons)
    ? row.seasons.reduce((n, s) => n + (Array.isArray(s.episodes) ? s.episodes.length : 0), 0)
    : 0
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.genre || '',
    genre: row.genre || '',
    year: row.release_year || '',
    thumb: posterOf(row),
    poster: posterOf(row),
    description: row.description || '',
    seasons: seasonCount,
    episodes: episodeCount,
    type: 'Series',
  }
}

async function safe(query) {
  if (!supabase) return []
  try {
    const { data, error } = await query
    if (error) return []
    return data || []
  } catch {
    return []
  }
}

export async function fetchMovies({ search = '', genre = '', sort = 'latest', limit = 50 } = {}) {
  let q = supabase
    .from('movies')
    .select('*')
    .eq('is_published', true)
  if (search) q = q.ilike('title', `%${search}%`)
  if (genre && genre !== 'all') q = q.ilike('genre', `%${genre}%`)
  q = sort === 'oldest'
    ? q.order('release_year', { ascending: true })
    : q.order('created_at', { ascending: false })
  const rows = await safe(q.limit(limit))
  return rows.map(toMovieCard)
}

export async function fetchSeries({ search = '', genre = '', limit = 50 } = {}) {
  let q = supabase
    .from('series')
    .select('*, seasons(season_number, episodes(episode_number))')
    .eq('is_published', true)
  if (search) q = q.ilike('title', `%${search}%`)
  if (genre && genre !== 'all') q = q.ilike('genre', `%${genre}%`)
  q = q.order('created_at', { ascending: false })
  const rows = await safe(q.limit(limit))
  return rows.map(toSeriesCard)
}

export async function fetchAnime() {
  const rows = await safe(
    supabase
      .from('series')
      .select('*, seasons(season_number, episodes(episode_number))')
      .eq('is_published', true)
      .ilike('genre', '%anime%')
      .order('created_at', { ascending: false })
      .limit(50)
  )
  return rows.map(toSeriesCard)
}

export async function fetchCategories() {
  return safe(supabase.from('categories').select('*').order('name'))
}

export async function fetchLatest(limit = 8) {
  const [movies, series] = await Promise.all([fetchMovies({ limit: 20 }), fetchSeries({ limit: 20 })])
  return [...movies, ...series].slice(0, limit)
}

export async function fetchMovie(slugOrId) {
  if (!supabase) return null
  const bySlug = await safe(
    supabase.from('movies').select('*').eq('slug', slugOrId).eq('is_published', true).limit(1)
  )
  if (bySlug.length) return bySlug[0]
  const byId = await safe(
    supabase.from('movies').select('*').eq('id', slugOrId).eq('is_published', true).limit(1)
  )
  return byId[0] || null
}

export async function fetchSeriesDetail(slugOrId) {
  if (!supabase) return null
  const select =
    '*, seasons(id, season_number, title, is_published, episodes(id, episode_number, title, description, duration_minutes, thumbnail_url, is_published))'
  let rows = await safe(supabase.from('series').select(select).eq('slug', slugOrId).eq('is_published', true).limit(1))
  if (!rows.length) {
    rows = await safe(supabase.from('series').select(select).eq('id', slugOrId).eq('is_published', true).limit(1))
  }
  if (!rows.length) return null
  const series = rows[0]
  series.seasons = (series.seasons || [])
    .filter((s) => s.is_published !== false)
    .sort((a, b) => a.season_number - b.season_number)
    .map((s) => ({
      ...s,
      episodes: (s.episodes || [])
        .filter((e) => e.is_published !== false)
        .sort((a, b) => a.episode_number - b.episode_number),
    }))
  return series
}

export async function fetchSources(contentType, contentId) {
  return safe(
    supabase
      .from('video_sources')
      .select('*')
      .eq('content_type', contentType)
      .eq('content_id', contentId)
      .order('quality', { ascending: true })
  )
}

export async function fetchSubtitles(contentType, contentId) {
  return safe(
    supabase
      .from('subtitles')
      .select('*')
      .eq('content_type', contentType)
      .eq('content_id', contentId)
  )
}

// ---------- Profile ----------
export async function ensureProfile(user, displayName) {
  if (!supabase || !user) return null
  const role = user.email?.toLowerCase() === ADMIN_EMAIL ? 'admin' : 'user'
  const payload = {
    auth_uid: user.id,
    email: user.email,
    display_name: displayName || user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
    role,
  }
  try {
    const { data, error } = await supabase
      .from('users')
      .upsert(payload, { onConflict: 'auth_uid' })
      .select()
      .maybeSingle()
    if (error) return payload
    return data || payload
  } catch {
    return payload
  }
}

export async function fetchMyProfile() {
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  if (!data?.user) return null
  const rows = await safe(supabase.from('users').select('*').eq('auth_uid', data.user.id).limit(1))
  return rows[0] || null
}

// ---------- Watchlist ----------
const LOCAL_KEY = 'watchlist'

export function getLocalWatchlist() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]')
  } catch {
    return []
  }
}

export function setLocalWatchlist(items) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(items))
}

export async function fetchWatchlist() {
  if (!supabase) return getLocalWatchlist()
  const profile = await fetchMyProfile()
  if (!profile) return getLocalWatchlist()
  const rows = await safe(
    supabase.from('watchlist').select('*').eq('user_id', profile.id).order('created_at', { ascending: false })
  )
  if (!rows.length) return []
  const movieIds = rows.filter((r) => r.content_type === 'movie').map((r) => r.content_id)
  const seriesIds = rows.filter((r) => r.content_type === 'series').map((r) => r.content_id)
  const [movies, seriesList] = await Promise.all([
    movieIds.length
      ? safe(supabase.from('movies').select('*').in('id', movieIds))
      : Promise.resolve([]),
    seriesIds.length
      ? safe(supabase.from('series').select('*').in('id', seriesIds))
      : Promise.resolve([]),
  ])
  const byId = new Map()
  movies.forEach((m) => byId.set(m.id, toMovieCard(m)))
  seriesList.forEach((s) => byId.set(s.id, toSeriesCard(s)))
  return rows.map((r) => byId.get(r.content_id)).filter(Boolean)
}

export async function addToWatchlist(item) {
  // item: { id, slug, title, type: 'Movie'|'Series', year, thumb }
  if (!supabase) {
    const list = getLocalWatchlist().filter((i) => i.id !== item.id)
    setLocalWatchlist([item, ...list])
    return true
  }
  const profile = await fetchMyProfile()
  if (!profile) {
    const list = getLocalWatchlist().filter((i) => i.id !== item.id)
    setLocalWatchlist([item, ...list])
    return true
  }
  const contentType = item.type === 'Series' ? 'series' : 'movie'
  const { error } = await supabase.from('watchlist').upsert(
    { user_id: profile.id, content_type: contentType, content_id: item.id },
    { onConflict: 'user_id,content_type,content_id' }
  )
  return !error
}

export async function removeFromWatchlist(item) {
  if (!supabase) {
    setLocalWatchlist(getLocalWatchlist().filter((i) => i.id !== item.id))
    return true
  }
  const profile = await fetchMyProfile()
  if (!profile) {
    setLocalWatchlist(getLocalWatchlist().filter((i) => i.id !== item.id))
    return true
  }
  const contentType = item.type === 'Series' ? 'series' : 'movie'
  const { error } = await supabase
    .from('watchlist')
    .delete()
    .eq('user_id', profile.id)
    .eq('content_type', contentType)
    .eq('content_id', item.id)
  return !error
}

export async function recordHistory(contentType, contentId) {
  if (!supabase) return
  const profile = await fetchMyProfile()
  if (!profile) return
  await supabase.from('watch_history').upsert(
    { user_id: profile.id, content_type: contentType, content_id: contentId, progress_seconds: 0, completed: false, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,content_type,content_id' }
  )
}
