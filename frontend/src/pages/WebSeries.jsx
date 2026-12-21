import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchSeries } from '../lib/api'

const WebSeries = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [series, setSeries] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q') || ''
    setSearchQuery(q)
    setSearchInput(q)
  }, [location.search])

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetchSeries({ search: searchQuery }).then((rows) => {
      if (!alive) return
      setSeries(rows)
      setLoading(false)
    })
    return () => { alive = false }
  }, [searchQuery])

  const handleSearch = (e) => {
    e.preventDefault()
    setSearchQuery(searchInput)
    navigate(`/web-series?q=${encodeURIComponent(searchInput)}`)
  }

  return (
    <section className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 break-words">Web Series</h1>
            <p className="text-[var(--muted)] text-lg">Binge-watch the latest web series</p>
          </div>

          <form onSubmit={handleSearch} className="search-container max-w-xl mb-8 relative">
            <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="search-input pl-8"
              placeholder="Search series..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </form>

          {loading ? (
            <p className="text-[var(--muted)]">Loading…</p>
          ) : series.length === 0 ? (
            <p className="text-[var(--muted)]">No series found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {series.map((s) => (
                <div key={s.id} className="video-card h-full flex flex-col cursor-pointer" onClick={() => navigate(`/series/${s.slug}`)}>
                  <div className="video-thumb h-48 relative">
                    <img src={s.thumb} alt={s.title} className="w-full h-full object-cover" loading="lazy" />
                    {s.seasons > 0 && (
                      <span className="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                        {s.seasons} Season{s.seasons === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  <div className="video-info flex-1 px-4 pb-4">
                    <h3 className="video-title line-clamp-2">{s.title}</h3>
                    <p className="video-meta text-sm mt-1">{s.subtitle}</p>
                    <p className="text-[var(--muted)] text-sm mt-2">{s.year}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}

export default WebSeries
