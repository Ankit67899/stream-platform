import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchMovies, fetchCategories, fetchLatest } from '../lib/api'

const Home = () => {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [featured, setFeatured] = useState([])
  const [categories, setCategories] = useState([])
  const [latest, setLatest] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [movies, cats, lat] = await Promise.all([
        fetchMovies({ limit: 6 }),
        fetchCategories(),
        fetchLatest(4),
      ])
      if (!alive) return
      setFeatured(movies)
      setCategories(cats)
      setLatest(lat)
      setLoading(false)
    })()
    return () => { alive = false }
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    navigate('/movies?q=' + encodeURIComponent(searchQuery))
  }

  return (
    <section className="min-h-screen py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <header className="mb-12">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 break-words">
              Welcome to StreamPlatform
            </h1>
            <p className="text-[var(--muted)] text-lg max-w-2xl">
              Your premier destination for movies, web series, and anime
            </p>
          </header>

          <h2 className="text-xl font-semibold text-[var(--muted)] mb-6">Trending Movies</h2>
          {loading ? (
            <p className="text-[var(--muted)] mb-10">Loading…</p>
          ) : featured.length === 0 ? (
            <p className="text-[var(--muted)] mb-10">No movies published yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
              {featured.map((m) => (
                <div
                  key={m.id}
                  className="video-card animate-fade-in-up cursor-pointer"
                  onClick={() => navigate(`/movie/${m.slug}`)}
                >
                  <div className="video-thumb">
                    <img src={m.thumb} alt={m.title} className="w-full h-full object-cover" loading="lazy" />
                  </div>
                  <div className="video-info">
                    <h3 className="video-title">{m.title}</h3>
                    <p className="video-meta">{m.subtitle} · {m.year}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {categories.length > 0 && (
            <>
              <h2 className="text-xl font-semibold text-[var(--muted)] mb-6">Categories</h2>
              <div className="flex flex-wrap gap-3 mb-14">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    className="nav-link text-sm px-4 py-2 rounded-full border border-[var(--border)] hover:text-[var(--text)] transition-colors"
                    onClick={() => navigate(`/movies?category=${encodeURIComponent(c.name)}`)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </>
          )}

          {latest.length > 0 && (
            <>
              <h2 className="text-xl font-semibold text-[var(--muted)] mb-6">Latest Releases</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-14">
                {latest.map((item) => (
                  <div
                    key={item.type + item.id}
                    className="flex gap-4 p-3 rounded-lg border border-[var(--border)] bg-[var(--card)]/60 hover:bg-[var(--card)] transition-all cursor-pointer"
                    onClick={() => navigate(item.type === 'Series' ? `/series/${item.slug}` : `/movie/${item.slug}`)}
                  >
                    <img src={item.thumb} alt={item.title} className="w-24 h-32 object-cover rounded shrink-0" loading="lazy" />
                    <div className="flex flex-col justify-center min-w-0">
                      <h3 className="video-title line-clamp-2 text-left">{item.title}</h3>
                      <p className="video-meta text-sm mt-1">{item.subtitle} · {item.year}</p>
                      <span className="mt-2 text-xs text-[var(--accent-blue)]">{item.type}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="mt-16 pt-8 border-t border-[var(--border)]">
            <form onSubmit={handleSearch} className="relative max-w-2xl mx-auto">
              <div className="search-container">
                <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search movies, series & anime..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary absolute right-4 top-1/2 -translate-y-1/2">
                Search
              </button>
            </form>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default Home
