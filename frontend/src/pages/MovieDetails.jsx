import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchMovie, fetchSources, posterOf, addToWatchlist, removeFromWatchlist, getLocalWatchlist } from '../lib/api'
import { supabase } from '../lib/supabase'

const MovieDetails = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [movie, setMovie] = useState(null)
  const [sources, setSources] = useState([])
  const [selectedQuality, setSelectedQuality] = useState('')
  const [loading, setLoading] = useState(true)
  const [inWatchlist, setInWatchlist] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const row = await fetchMovie(id)
      if (!alive) return
      setMovie(row)
      if (row) {
        const srcs = await fetchSources('movie', row.id)
        if (!alive) return
        setSources(srcs)
        const preferred = srcs.find((s) => s.quality === '720p') || srcs[0]
        setSelectedQuality(preferred?.quality || '')
        setInWatchlist(getLocalWatchlist().some((i) => i.id === row.id))
      }
      setLoading(false)
    })()
    return () => { alive = false }
  }, [id])

  const selectedSource = sources.find((s) => s.quality === selectedQuality) || sources[0]

  const handlePlay = () => {
    if (!movie) return
    const q = selectedSource?.quality || ''
    navigate(`/video-player?type=movie&id=${movie.id}&quality=${encodeURIComponent(q)}`)
  }

  const handleDownload = () => {
    setNotice('')
    if (selectedSource?.download_url) {
      window.open(selectedSource.download_url, '_blank')
    } else if (selectedSource?.is_downloadable && selectedSource?.video_url) {
      window.open(selectedSource.video_url, '_blank')
    } else {
      setNotice('Download is not available for this title yet.')
      setTimeout(() => setNotice(''), 3000)
    }
  }

  const handleWatchlist = async () => {
    if (!movie) return
    const item = {
      id: movie.id,
      slug: movie.slug,
      title: movie.title,
      type: 'Movie',
      year: movie.release_year || '',
      thumb: posterOf(movie),
    }
    if (inWatchlist) {
      await removeFromWatchlist(item)
      setInWatchlist(false)
      setNotice('Removed from watchlist')
    } else {
      const ok = addToWatchlist(item)
      if (ok instanceof Promise) await ok
      setInWatchlist(true)
      setNotice(supabase ? 'Saved to your watchlist' : 'Saved in this browser')
    }
    setTimeout(() => setNotice(''), 2500)
  }

  if (loading) {
    return (
      <div className="py-24">
        <Container><p className="text-[var(--muted)]">Loading…</p></Container>
      </div>
    )
  }

  if (!movie) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-4">Movie Not Found</h1>
        <p className="text-[var(--muted)]">The movie you requested could not be found.</p>
        <button className="btn btn-primary mt-4" onClick={() => navigate('/movies')}>Browse Movies</button>
      </div>
    )
  }

  const qualities = [...new Set(sources.map((s) => s.quality))]

  return (
    <div className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 items-center">
            <div className="relative">
              <img
                src={posterOf(movie)}
                alt={movie.title}
                className="w-full h-[400px] sm:h-[500px] object-cover rounded-lg"
              />
              {qualities.length > 0 && (
                <span className="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                  {selectedQuality}
                </span>
              )}
            </div>

            <div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-3 break-words">{movie.title}</h1>
              <p className="text-[var(--muted)] text-lg mb-4">
                {movie.release_year || ''} · {movie.genre || ''}
                {movie.duration_minutes ? ` · ${movie.duration_minutes} min` : ''}
              </p>
              <p className="text-[var(--text)] text-lg mb-6">{movie.description || 'No description available.'}</p>

              {qualities.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-sm font-semibold text-[var(--muted)] mb-3">Select Quality</h2>
                  <div className="flex flex-wrap gap-2">
                    {qualities.map((quality) => (
                      <button
                        key={quality}
                        onClick={() => setSelectedQuality(quality)}
                        className={`px-4 py-2 rounded ${
                          selectedQuality === quality
                            ? 'bg-[var(--accent-blue)] text-[var(--bg)] font-medium'
                            : 'border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--accent-blue)] hover:text-[var(--bg)] transition-all'
                        }`}
                      >
                        {quality}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 mb-4">
                <button onClick={handlePlay} className="btn btn-primary flex-1 min-w-[140px]" disabled={sources.length === 0}>
                  {sources.length === 0 ? 'No video source' : '▶ Play'}
                </button>
                <button onClick={handleDownload} className="btn btn-secondary flex-1 min-w-[140px]" disabled={!selectedSource}>
                  {(selectedSource?.download_url || selectedSource?.is_downloadable) ? 'Download' : 'Download (N/A)'}
                </button>
                <button onClick={handleWatchlist} className="btn btn-secondary flex-1 min-w-[140px]">
                  {inWatchlist ? '✓ In Watchlist' : '+ Watchlist'}
                </button>
              </div>
              {notice && <p className="text-sm text-[var(--accent-blue)]">{notice}</p>}
            </div>
          </div>
        </div>
      </Container>
    </div>
  )
}

export default MovieDetails
