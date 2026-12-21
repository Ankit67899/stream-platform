import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchSeriesDetail, fetchSources, posterOf, addToWatchlist, removeFromWatchlist, getLocalWatchlist } from '../lib/api'

const SeriesDetails = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [series, setSeries] = useState(null)
  const [selectedSeasonId, setSelectedSeasonId] = useState('')
  const [loading, setLoading] = useState(true)
  const [inWatchlist, setInWatchlist] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const row = await fetchSeriesDetail(id)
      if (!alive) return
      setSeries(row)
      if (row?.seasons?.length) setSelectedSeasonId(row.seasons[0].id)
      if (row) setInWatchlist(getLocalWatchlist().some((i) => i.id === row.id))
      setLoading(false)
    })()
    return () => { alive = false }
  }, [id])

  const season = series?.seasons?.find((s) => s.id === selectedSeasonId) || series?.seasons?.[0]

  const handleEpisodeDownload = async (ep) => {
    setNotice('')
    const srcs = await fetchSources('episode', ep.id)
    const first = srcs[0]
    const url = first?.download_url || first?.video_url
    if (url) {
      window.open(url, '_blank')
    } else {
      setNotice('Download link is not set for this episode yet.')
      setTimeout(() => setNotice(''), 3000)
    }
  }

  const handleWatchlist = async () => {
    if (!series) return
    const item = {
      id: series.id,
      slug: series.slug,
      title: series.title,
      type: 'Series',
      year: series.release_year || '',
      thumb: posterOf(series),
    }
    if (inWatchlist) {
      await removeFromWatchlist(item)
      setInWatchlist(false)
      setNotice('Removed from watchlist')
    } else {
      const ok = addToWatchlist(item)
      if (ok instanceof Promise) await ok
      setInWatchlist(true)
      setNotice('Saved to your watchlist')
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

  if (!series) {
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-4">Series Not Found</h1>
        <p className="text-[var(--muted)]">The series you requested could not be found.</p>
        <button className="btn btn-primary mt-4" onClick={() => navigate('/web-series')}>Browse Web Series</button>
      </div>
    )
  }

  return (
    <div className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 items-center">
            <div className="relative">
              <img
                src={posterOf(series)}
                alt={series.title}
                className="w-full h-[400px] sm:h-[500px] object-cover rounded-lg"
              />
              {series.seasons?.length > 0 && (
                <span className="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                  {series.seasons.length} Season{series.seasons.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            <div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-3 break-words">{series.title}</h1>
              <p className="text-[var(--muted)] text-lg mb-4">
                {series.release_year || ''} · {series.genre || ''}
              </p>
              <p className="text-[var(--text)] text-lg mb-6">{series.description || 'No description available.'}</p>

              {series.seasons?.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-sm font-semibold text-[var(--muted)] mb-3">Select Season</h2>
                  <div className="flex flex-wrap gap-2">
                    {series.seasons.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setSelectedSeasonId(s.id)}
                        className={`px-4 py-2 rounded ${
                          season?.id === s.id
                            ? 'bg-[var(--accent-blue)] text-[var(--bg)] font-medium'
                            : 'border border-[var(--border)] text-[var(--muted)] hover:bg-[var(--accent-blue)] hover:text-[var(--bg)] transition-all'
                        }`}
                      >
                        {s.title || `Season ${s.season_number}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {season && (
                <div className="mb-6">
                  <h2 className="text-sm font-semibold text-[var(--muted)] mb-3">
                    {season.title || `Season ${season.season_number}`} · {season.episodes.length} Episode{season.episodes.length === 1 ? '' : 's'}
                  </h2>
                  <div className="space-y-2">
                    {season.episodes.map((ep) => (
                      <div key={ep.id} className="flex gap-2">
                        <button
                          onClick={() => navigate(`/video-player?type=episode&id=${ep.id}`)}
                          className="flex-1 text-left border border-[var(--border)] rounded px-4 py-3 hover:bg-[var(--card)] transition-all"
                        >
                          <span className="text-[var(--accent-blue)] text-sm">EP {ep.episode_number}</span>{' '}
                          <span>{ep.title}</span>
                          {ep.duration_minutes ? <span className="text-[var(--muted)] text-sm"> · {ep.duration_minutes} min</span> : null}
                        </button>
                        <button
                          onClick={() => handleEpisodeDownload(ep)}
                          className="btn btn-secondary text-sm shrink-0"
                        >
                          Download
                        </button>
                      </div>
                    ))}
                    {season.episodes.length === 0 && <p className="text-[var(--muted)] text-sm">No episodes yet.</p>}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 mb-4">
                <button
                  className="btn btn-secondary flex-1 min-w-[160px]"
                  onClick={handleWatchlist}
                >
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

export default SeriesDetails
