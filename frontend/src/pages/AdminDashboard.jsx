import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Container } from '../components/layout'
import { supabase } from '../lib/supabase'
import { ensureProfile } from '../lib/api'

const emptyMovie = {
  title: '', slug: '', description: '', release_year: '', genre: '',
  poster_url: '', thumbnail_url: '', duration_minutes: '', is_published: true,
  video_url: '', quality: '720p', is_downloadable: false, download_url: '',
}
const emptySeries = {
  title: '', slug: '', description: '', release_year: '', genre: '',
  poster_url: '', thumbnail_url: '', is_published: true,
}
const emptyEpisode = {
  series_id: '', season_number: 1, season_title: '', episode_number: 1,
  title: '', duration_minutes: '', video_url: '', quality: '720p', download_url: '',
}

const detectFormat = (url) => (url && url.includes('.m3u8') ? 'hls' : 'mp4')
const slugify = (t) => t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

const AdminDashboard = () => {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(true)
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [episodes, setEpisodes] = useState([])
  const [movieSources, setMovieSources] = useState({})
  const [episodeSources, setEpisodeSources] = useState({})
  const [userCount, setUserCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [movieForm, setMovieForm] = useState(emptyMovie)
  const [seriesForm, setSeriesForm] = useState(emptySeries)
  const [episodeForm, setEpisodeForm] = useState(emptyEpisode)
  const [linkDrafts, setLinkDrafts] = useState({})
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3000) }

  const loadAll = async () => {
    if (!supabase) return
    setLoading(true)
    const [m, s, u, eps] = await Promise.all([
      supabase.from('movies').select('*').order('created_at', { ascending: false }),
      supabase.from('series').select('*').order('created_at', { ascending: false }),
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase
        .from('episodes')
        .select('*, seasons(season_number, title, series_id, series(title))')
        .order('created_at', { ascending: false }),
    ])
    const movieRows = m.data || []
    const episodeRows = eps.data || []
    setMovies(movieRows)
    setSeries(s.data || [])
    setEpisodes(episodeRows)
    setUserCount(u.count || 0)
    if (movieRows.length) {
      const { data: srcs } = await supabase
        .from('video_sources')
        .select('*')
        .eq('content_type', 'movie')
        .in('content_id', movieRows.map((x) => x.id))
      const map = {}
      ;(srcs || []).forEach((src) => { if (!map[src.content_id]) map[src.content_id] = src })
      setMovieSources(map)
    } else {
      setMovieSources({})
    }
    if (episodeRows.length) {
      const { data: esrcs } = await supabase
        .from('video_sources')
        .select('*')
        .eq('content_type', 'episode')
        .in('content_id', episodeRows.map((x) => x.id))
      const emap = {}
      ;(esrcs || []).forEach((src) => { if (!emap[src.content_id]) emap[src.content_id] = src })
      setEpisodeSources(emap)
    } else {
      setEpisodeSources({})
    }
    setLoading(false)
  }

  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!supabase) { setChecking(false); return }
      const { data } = await supabase.auth.getUser()
      if (!data?.user) { if (alive) setChecking(false); return }
      const prof = await ensureProfile(data.user)
      if (!alive) return
      setProfile(prof)
      setChecking(false)
      if (prof?.role === 'admin') loadAll()
    })()
    return () => { alive = false }
  }, [])

  const insertSource = async (contentType, contentId, videoUrl, quality, downloadable, downloadUrl) => {
    if (!videoUrl) return { error: null }
    const cleanDownload = downloadUrl ? downloadUrl.trim() : ''
    return supabase.from('video_sources').insert({
      content_type: contentType,
      content_id: contentId,
      quality: quality || '720p',
      format: detectFormat(videoUrl),
      video_url: videoUrl.trim(),
      is_downloadable: Boolean(downloadable) || Boolean(cleanDownload),
      download_url: cleanDownload || (downloadable ? videoUrl.trim() : null),
      language: 'en',
    })
  }

  const handleAddMovie = async (e) => {
    e.preventDefault()
    setError('')
    const payload = {
      title: movieForm.title,
      slug: movieForm.slug || slugify(movieForm.title),
      description: movieForm.description || null,
      release_year: movieForm.release_year ? parseInt(movieForm.release_year, 10) : null,
      genre: movieForm.genre || null,
      poster_url: movieForm.poster_url || null,
      thumbnail_url: movieForm.thumbnail_url || movieForm.poster_url || null,
      duration_minutes: movieForm.duration_minutes ? parseInt(movieForm.duration_minutes, 10) : null,
      is_published: Boolean(movieForm.is_published),
    }
    const { data, error: err } = await supabase.from('movies').insert(payload).select().single()
    if (err) { setError(err.message); return }
    const sres = await insertSource('movie', data.id, movieForm.video_url, movieForm.quality, movieForm.is_downloadable, movieForm.download_url)
    if (sres.error) { setError(sres.error.message); return }
    setMovies((prev) => [data, ...prev])
    if (movieForm.video_url) {
      setMovieSources((prev) => ({
        ...prev,
        [data.id]: {
          video_url: movieForm.video_url.trim(),
          quality: movieForm.quality,
          format: detectFormat(movieForm.video_url),
          download_url: movieForm.download_url?.trim() || (movieForm.is_downloadable ? movieForm.video_url.trim() : null),
          is_downloadable: Boolean(movieForm.is_downloadable || movieForm.download_url?.trim()),
        },
      }))
    }
    setMovieForm(emptyMovie)
    flash('Movie added successfully')
  }

  const handleAddSeries = async (e) => {
    e.preventDefault()
    setError('')
    const payload = {
      title: seriesForm.title,
      slug: seriesForm.slug || slugify(seriesForm.title),
      description: seriesForm.description || null,
      release_year: seriesForm.release_year ? parseInt(seriesForm.release_year, 10) : null,
      genre: seriesForm.genre || null,
      poster_url: seriesForm.poster_url || null,
      thumbnail_url: seriesForm.thumbnail_url || seriesForm.poster_url || null,
      is_published: Boolean(seriesForm.is_published),
    }
    const { data, error: err } = await supabase.from('series').insert(payload).select().single()
    if (err) { setError(err.message); return }
    setSeries((prev) => [data, ...prev])
    setSeriesForm(emptySeries)
    flash('Series added successfully')
  }

  const handleAddEpisode = async (e) => {
    e.preventDefault()
    setError('')
    const seriesId = episodeForm.series_id
    const seasonNumber = parseInt(episodeForm.season_number, 10) || 1
    if (!seriesId) { setError('Please select a series first (add one above if none exists)'); return }

    let { data: season } = await supabase
      .from('seasons')
      .select('*')
      .eq('series_id', seriesId)
      .eq('season_number', seasonNumber)
      .maybeSingle()
    if (!season) {
      const ins = await supabase.from('seasons').insert({
        series_id: seriesId,
        season_number: seasonNumber,
        title: episodeForm.season_title || `Season ${seasonNumber}`,
        is_published: true,
      }).select().single()
      if (ins.error) { setError(ins.error.message); return }
      season = ins.data
    }

    const { data: episode, error: epErr } = await supabase.from('episodes').insert({
      season_id: season.id,
      episode_number: parseInt(episodeForm.episode_number, 10) || 1,
      title: episodeForm.title,
      duration_minutes: episodeForm.duration_minutes ? parseInt(episodeForm.duration_minutes, 10) : null,
      is_published: true,
    }).select().single()
    if (epErr) { setError(epErr.message); return }

    const sres = await insertSource('episode', episode.id, episodeForm.video_url, episodeForm.quality, false, episodeForm.download_url)
    if (sres.error) { setError(sres.error.message); return }
    setEpisodeForm({ ...emptyEpisode, series_id: seriesId, season_number: seasonNumber })
    flash('Episode added successfully')
    loadAll()
  }

  const saveMovieLink = async (movie) => {
    setError('')
    const draft = linkDrafts[movie.id] || {}
    const url = (draft.url || '').trim()
    if (!url) { setError('Paste a video link first'); return }
    const existing = movieSources[movie.id]
    const payload = {
      video_url: url,
      quality: draft.quality || existing?.quality || '720p',
      format: detectFormat(url),
    }
    let err = null
    if (existing?.id) {
      ;({ error: err } = await supabase.from('video_sources').update(payload).eq('id', existing.id))
    } else {
      ;({ error: err } = await insertSource('movie', movie.id, url, payload.quality, false))
    }
    if (err) { setError(err.message); return }
    setMovieSources((prev) => ({ ...prev, [movie.id]: { ...existing, ...payload } }))
    flash('Video link saved for ' + movie.title)
  }

  const saveMovieDownload = async (movie) => {
    setError('')
    const existing = movieSources[movie.id]
    if (!existing?.id) { setError('Pehle is movie ka video link lagao, phir download link save hoga'); return }
    const url = (linkDrafts[movie.id]?.download || '').trim()
    if (!url) { setError('Download link paste karo pehle'); return }
    const { error: err } = await supabase
      .from('video_sources')
      .update({ download_url: url, is_downloadable: true })
      .eq('id', existing.id)
    if (err) { setError(err.message); return }
    setMovieSources((prev) => ({ ...prev, [movie.id]: { ...existing, download_url: url, is_downloadable: true } }))
    flash('Download link saved for ' + movie.title)
  }

  const togglePublish = async (movie) => {
    const { error: err } = await supabase
      .from('movies')
      .update({ is_published: !movie.is_published })
      .eq('id', movie.id)
    if (err) { setError(err.message); return }
    setMovies((prev) => prev.map((m) => (m.id === movie.id ? { ...m, is_published: !m.is_published } : m)))
  }

  const deleteMovie = async (movie) => {
    if (!window.confirm(`Delete "${movie.title}"?`)) return
    await supabase.from('video_sources').delete().eq('content_type', 'movie').eq('content_id', movie.id)
    const { error: err } = await supabase.from('movies').delete().eq('id', movie.id)
    if (err) { setError(err.message); return }
    setMovies((prev) => prev.filter((m) => m.id !== movie.id))
    flash('Movie deleted')
  }

  const deleteSeries = async (item) => {
    if (!window.confirm(`Delete "${item.title}"? (seasons/episodes will also be removed)`)) return
    const { error: err } = await supabase.from('series').delete().eq('id', item.id)
    if (err) { setError(err.message); return }
    setSeries((prev) => prev.filter((s) => s.id !== item.id))
    flash('Series deleted')
    loadAll()
  }

  const episodeLabel = (ep) => {
    const seriesTitle = ep.seasons?.series?.title || 'Unknown series'
    const seasonTitle = ep.seasons?.title || `Season ${ep.seasons?.season_number || ''}`
    return `${seriesTitle} · ${seasonTitle} · EP ${ep.episode_number}: ${ep.title}`
  }

  const removeEpisodeLink = async (ep) => {
    setError('')
    const { error: err } = await supabase
      .from('video_sources')
      .delete()
      .eq('content_type', 'episode')
      .eq('content_id', ep.id)
    if (err) { setError(err.message); return }
    setEpisodeSources((prev) => {
      const next = { ...prev }
      delete next[ep.id]
      return next
    })
    flash('Video link removed from: ' + episodeLabel(ep))
  }

  const deleteEpisode = async (ep) => {
    if (!window.confirm(`Delete episode "${episodeLabel(ep)}"?`)) return
    setError('')
    await supabase.from('video_sources').delete().eq('content_type', 'episode').eq('content_id', ep.id)
    const { error: err } = await supabase.from('episodes').delete().eq('id', ep.id)
    if (err) { setError(err.message); return }
    setEpisodes((prev) => prev.filter((e) => e.id !== ep.id))
    setEpisodeSources((prev) => {
      const next = { ...prev }
      delete next[ep.id]
      return next
    })
    flash('Episode deleted')
  }

  if (checking) {
    return <section className="py-24"><Container><p className="text-[var(--muted)]">Loading…</p></Container></section>
  }

  if (!profile) {
    return (
      <section className="py-24">
        <Container>
          <h1 className="text-3xl font-bold mb-4">Admin access required</h1>
          <p className="text-[var(--muted)] mb-6">Please sign in to continue.</p>
          <button className="btn btn-primary" onClick={() => navigate('/login')}>Sign In</button>
        </Container>
      </section>
    )
  }

  if (profile.role !== 'admin') {
    return (
      <section className="py-24">
        <Container>
          <h1 className="text-3xl font-bold mb-4">Access Denied</h1>
          <p className="text-[var(--muted)]">Your account ({profile.email}) does not have the admin role.</p>
        </Container>
      </section>
    )
  }

  return (
    <section className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-2 break-words">Admin Dashboard</h1>
          <p className="text-[var(--muted)] mb-8">Signed in as {profile.email}</p>

          {error && <p className="text-red-400 mb-4">{error}</p>}
          {notice && <p className="text-[var(--accent-blue)] mb-4">{notice}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
            <div className="card p-5"><p className="text-[var(--muted)] text-sm">Movies</p><p className="text-3xl font-bold">{movies.length}</p></div>
            <div className="card p-5"><p className="text-[var(--muted)] text-sm">Series</p><p className="text-3xl font-bold">{series.length}</p></div>
            <div className="card p-5"><p className="text-[var(--muted)] text-sm">Users</p><p className="text-3xl font-bold">{userCount}</p></div>
          </div>

          <h2 className="text-2xl font-bold mb-4">Add Movie (with video link)</h2>
          <form onSubmit={handleAddMovie} className="card p-5 mb-10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <input className="input" placeholder="Title *" required value={movieForm.title} onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })} />
            <input className="input" placeholder="Slug (auto if empty)" value={movieForm.slug} onChange={(e) => setMovieForm({ ...movieForm, slug: e.target.value })} />
            <input className="input" placeholder="Genre (comma separated)" value={movieForm.genre} onChange={(e) => setMovieForm({ ...movieForm, genre: e.target.value })} />
            <div className="flex gap-4">
              <input className="input" type="number" placeholder="Year" value={movieForm.release_year} onChange={(e) => setMovieForm({ ...movieForm, release_year: e.target.value })} />
              <input className="input" type="number" placeholder="Minutes" value={movieForm.duration_minutes} onChange={(e) => setMovieForm({ ...movieForm, duration_minutes: e.target.value })} />
            </div>
            <input className="input md:col-span-2" placeholder="Poster URL (image link)" value={movieForm.poster_url} onChange={(e) => setMovieForm({ ...movieForm, poster_url: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Thumbnail URL (optional, poster used if empty)" value={movieForm.thumbnail_url} onChange={(e) => setMovieForm({ ...movieForm, thumbnail_url: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Video Link * (.m3u8 or .mp4)" value={movieForm.video_url} onChange={(e) => setMovieForm({ ...movieForm, video_url: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Download Link (optional — direct file / Drive link; empty = download from video link if allowed)" value={movieForm.download_url} onChange={(e) => setMovieForm({ ...movieForm, download_url: e.target.value })} />
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                Quality
                <select className="select input w-auto" value={movieForm.quality} onChange={(e) => setMovieForm({ ...movieForm, quality: e.target.value })}>
                  {['360p', '480p', '720p', '1080p', 'auto'].map((q) => <option key={q} value={q}>{q}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={movieForm.is_downloadable} onChange={(e) => setMovieForm({ ...movieForm, is_downloadable: e.target.checked })} />
                Allow download
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={movieForm.is_published} onChange={(e) => setMovieForm({ ...movieForm, is_published: e.target.checked })} />
                Published
              </label>
            </div>
            <textarea className="input md:col-span-2" rows="3" placeholder="Description" value={movieForm.description} onChange={(e) => setMovieForm({ ...movieForm, description: e.target.value })} />
            <button type="submit" className="btn btn-primary md:col-span-2">Add Movie</button>
          </form>

          <h2 className="text-2xl font-bold mb-4">Movies</h2>
          {loading ? <p className="text-[var(--muted)] mb-10">Loading…</p> : (
            <div className="space-y-3 mb-10">
              {movies.map((m) => (
                <div key={m.id} className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <p className="font-semibold">{m.title}</p>
                      <p className="text-[var(--muted)] text-sm">{m.genre || ''} · {m.release_year || ''} · {m.is_published ? 'Published' : 'Draft'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="btn btn-secondary text-sm" onClick={() => togglePublish(m)}>{m.is_published ? 'Unpublish' : 'Publish'}</button>
                      <button className="btn btn-ghost text-sm text-red-400" onClick={() => deleteMovie(m)}>Delete</button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--muted)] break-all mb-2">
                    Current link: {movieSources[m.id]?.video_url ? `${movieSources[m.id].video_url} (${movieSources[m.id].quality})` : 'No video link yet'}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      className="input flex-1"
                      placeholder="Paste new video link (.m3u8 / .mp4)"
                      value={linkDrafts[m.id]?.url || ''}
                      onChange={(e) => setLinkDrafts({ ...linkDrafts, [m.id]: { ...(linkDrafts[m.id] || {}), url: e.target.value } })}
                    />
                    <select
                      className="select input sm:w-32"
                      value={linkDrafts[m.id]?.quality || movieSources[m.id]?.quality || '720p'}
                      onChange={(e) => setLinkDrafts({ ...linkDrafts, [m.id]: { ...(linkDrafts[m.id] || {}), quality: e.target.value } })}
                    >
                      {['360p', '480p', '720p', '1080p', 'auto'].map((q) => <option key={q} value={q}>{q}</option>)}
                    </select>
                    <button className="btn btn-primary text-sm" onClick={() => saveMovieLink(m)}>Save Link</button>
                  </div>
                  <p className="text-xs text-[var(--muted)] break-all mt-3 mb-2">
                    Download: {movieSources[m.id]?.download_url || (movieSources[m.id]?.is_downloadable ? movieSources[m.id]?.video_url : 'Not available')}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      className="input flex-1"
                      placeholder="Paste download link (direct file / Drive / m3u8)"
                      value={linkDrafts[m.id]?.download || ''}
                      onChange={(e) => setLinkDrafts({ ...linkDrafts, [m.id]: { ...(linkDrafts[m.id] || {}), download: e.target.value } })}
                    />
                    <button className="btn btn-secondary text-sm" onClick={() => saveMovieDownload(m)}>Save Download Link</button>
                  </div>
                </div>
              ))}
              {movies.length === 0 && <p className="text-[var(--muted)]">No movies yet. Add one above.</p>}
            </div>
          )}

          <h2 className="text-2xl font-bold mb-4">Add Series</h2>
          <form onSubmit={handleAddSeries} className="card p-5 mb-10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <input className="input" placeholder="Title *" required value={seriesForm.title} onChange={(e) => setSeriesForm({ ...seriesForm, title: e.target.value })} />
            <input className="input" placeholder="Slug (auto if empty)" value={seriesForm.slug} onChange={(e) => setSeriesForm({ ...seriesForm, slug: e.target.value })} />
            <input className="input" placeholder="Genre (e.g. Anime, Action)" value={seriesForm.genre} onChange={(e) => setSeriesForm({ ...seriesForm, genre: e.target.value })} />
            <input className="input" type="number" placeholder="Year" value={seriesForm.release_year} onChange={(e) => setSeriesForm({ ...seriesForm, release_year: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Poster URL (image link)" value={seriesForm.poster_url} onChange={(e) => setSeriesForm({ ...seriesForm, poster_url: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Thumbnail URL (optional)" value={seriesForm.thumbnail_url} onChange={(e) => setSeriesForm({ ...seriesForm, thumbnail_url: e.target.value })} />
            <textarea className="input md:col-span-2" rows="3" placeholder="Description" value={seriesForm.description} onChange={(e) => setSeriesForm({ ...seriesForm, description: e.target.value })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={seriesForm.is_published} onChange={(e) => setSeriesForm({ ...seriesForm, is_published: e.target.checked })} />
              Published
            </label>
            <button type="submit" className="btn btn-primary md:col-span-2">Add Series</button>
          </form>

          <h2 className="text-2xl font-bold mb-4">Add Episode (with video link)</h2>
          <form onSubmit={handleAddEpisode} className="card p-5 mb-10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <select className="select input md:col-span-2" required value={episodeForm.series_id} onChange={(e) => setEpisodeForm({ ...episodeForm, series_id: e.target.value })}>
              <option value="">Select series *</option>
              {series.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <div className="flex gap-4">
              <input className="input" type="number" min="1" placeholder="Season No." value={episodeForm.season_number} onChange={(e) => setEpisodeForm({ ...episodeForm, season_number: e.target.value })} />
              <input className="input" placeholder="Season title (optional)" value={episodeForm.season_title} onChange={(e) => setEpisodeForm({ ...episodeForm, season_title: e.target.value })} />
            </div>
            <div className="flex gap-4">
              <input className="input" type="number" min="1" placeholder="Episode No." value={episodeForm.episode_number} onChange={(e) => setEpisodeForm({ ...episodeForm, episode_number: e.target.value })} />
              <input className="input" type="number" placeholder="Minutes" value={episodeForm.duration_minutes} onChange={(e) => setEpisodeForm({ ...episodeForm, duration_minutes: e.target.value })} />
            </div>
            <input className="input md:col-span-2" placeholder="Episode title *" required value={episodeForm.title} onChange={(e) => setEpisodeForm({ ...episodeForm, title: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Episode Video Link * (.m3u8 or .mp4)" value={episodeForm.video_url} onChange={(e) => setEpisodeForm({ ...episodeForm, video_url: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Episode Download Link (optional)" value={episodeForm.download_url} onChange={(e) => setEpisodeForm({ ...episodeForm, download_url: e.target.value })} />
            <label className="flex items-center gap-2 text-sm">
              Quality
              <select className="select input w-auto" value={episodeForm.quality} onChange={(e) => setEpisodeForm({ ...episodeForm, quality: e.target.value })}>
                {['360p', '480p', '720p', '1080p', 'auto'].map((q) => <option key={q} value={q}>{q}</option>)}
              </select>
            </label>
            <button type="submit" className="btn btn-primary md:col-span-2">Add Episode</button>
          </form>

          <h2 className="text-2xl font-bold mb-4">Series</h2>
          <div className="space-y-3">
            {series.map((s) => (
              <div key={s.id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-[var(--muted)] text-sm">{s.genre || ''} · {s.release_year || ''} · {s.is_published ? 'Published' : 'Draft'}</p>
                </div>
                <button className="btn btn-ghost text-sm text-red-400" onClick={() => deleteSeries(s)}>Delete</button>
              </div>
            ))}
            {series.length === 0 && <p className="text-[var(--muted)]">No series yet. Add one above.</p>}
          </div>

          <h2 className="text-2xl font-bold mb-4 mt-10">Episodes</h2>
          <div className="space-y-3">
            {episodes.map((ep) => (
              <div key={ep.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div>
                    <p className="font-semibold">{episodeLabel(ep)}</p>
                    <p className="text-[var(--muted)] text-sm">
                      {ep.duration_minutes ? `${ep.duration_minutes} min · ` : ''}{ep.is_published ? 'Published' : 'Draft'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {episodeSources[ep.id] && (
                      <button className="btn btn-secondary text-sm" onClick={() => removeEpisodeLink(ep)}>Remove Link</button>
                    )}
                    <button className="btn btn-ghost text-sm text-red-400" onClick={() => deleteEpisode(ep)}>Delete Episode</button>
                  </div>
                </div>
                <p className="text-xs text-[var(--muted)] break-all">
                  Video: {episodeSources[ep.id]?.video_url ? `${episodeSources[ep.id].video_url} (${episodeSources[ep.id].quality})` : 'No video link'}
                  {episodeSources[ep.id]?.download_url ? ` · Download: ${episodeSources[ep.id].download_url}` : ''}
                </p>
              </div>
            ))}
            {episodes.length === 0 && <p className="text-[var(--muted)]">No episodes yet. Add one above.</p>}
          </div>
        </div>
      </Container>
    </section>
  )
}

export default AdminDashboard
