import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchMovies, fetchCategories } from '../lib/api'

const Movies = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [movies, setMovies] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [sort, setSort] = useState('latest')

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    setSearchQuery(params.get('q') || '')
    setSearchInput(params.get('q') || '')
    setCategory(params.get('category') || 'all')
  }, [location.search])

  useEffect(() => {
    fetchCategories().then(setCategories)
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetchMovies({ search: searchQuery, genre: category, sort }).then((rows) => {
      if (!alive) return
      setMovies(rows)
      setLoading(false)
    })
    return () => { alive = false }
  }, [searchQuery, category, sort])

  const handleSearch = (e) => {
    e.preventDefault()
    setSearchQuery(searchInput)
    navigate(`/movies?q=${encodeURIComponent(searchInput)}&category=${encodeURIComponent(category)}`)
  }

  return (
    <section className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-8 break-words">Movies</h1>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="search-container flex-1 relative">
              <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                className="search-input pl-8"
                placeholder="Search movies..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <select className="select input sm:w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All Genres</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
            <select className="select input sm:w-44" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="latest">Latest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <button type="submit" className="btn btn-primary">Search</button>
          </form>

          {loading ? (
            <p className="text-[var(--muted)]">Loading…</p>
          ) : movies.length === 0 ? (
            <p className="text-[var(--muted)]">No movies found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {movies.map((m) => (
                <div key={m.id} className="video-card cursor-pointer" onClick={() => navigate(`/movie/${m.slug}`)}>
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
        </div>
      </Container>
    </section>
  )
}

export default Movies
