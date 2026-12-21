import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchWatchlist, removeFromWatchlist, setLocalWatchlist } from '../lib/api'

const MyWatchlist = () => {
  const navigate = useNavigate()
  const [watchlist, setWatchlist] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    let alive = true
    fetchWatchlist().then((rows) => {
      if (!alive) return
      setWatchlist(rows || [])
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const handleRemove = async (item) => {
    await removeFromWatchlist(item)
    setWatchlist((prev) => prev.filter((i) => i.id !== item.id))
  }

  const handleClearAll = async () => {
    for (const item of watchlist) {
      // sequential is fine for a personal list
      // eslint-disable-next-line no-await-in-loop
      await removeFromWatchlist(item)
    }
    setLocalWatchlist([])
    setWatchlist([])
  }

  const openItem = (item) => {
    navigate(item.type === 'Series' ? `/series/${item.slug}` : `/movie/${item.slug}`)
  }

  if (loading) {
    return (
      <section className="py-24">
        <Container><p className="text-[var(--muted)]">Loading…</p></Container>
      </section>
    )
  }

  if (watchlist.length === 0) {
    return (
      <section className="py-24">
        <Container>
          <div className="max-w-[1600px] mx-auto text-center">
            <div className="mb-8">
              <svg className="w-16 h-16 mx-auto mb-4 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
              <h1 className="text-3xl font-bold mb-2">Your Watchlist is Empty</h1>
              <p className="text-[var(--muted)]">Add movies and series to your watchlist to keep track of what you want to watch.</p>
            </div>
            <button className="btn btn-primary mt-6" onClick={() => navigate('/movies')}>
              Browse Movies
            </button>
          </div>
        </Container>
      </section>
    )
  }

  const filtered = watchlist.filter((item) =>
    (item.title || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <section className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <div className="mb-6">
            <h1 className="text-5xl font-bold tracking-tight mb-4">My Watchlist</h1>
            <p className="text-[var(--muted)] text-lg">Content you&apos;ve saved to watch later</p>
          </div>

          <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
            <input
              type="text"
              className="input max-w-md"
              placeholder="Search watchlist..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="btn btn-secondary text-sm" onClick={handleClearAll}>Clear All</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((item) => (
              <div key={item.id} className="video-card flex flex-col">
                <div className="video-thumb h-48 relative cursor-pointer" onClick={() => openItem(item)}>
                  <img src={item.thumb} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="video-info flex-1 px-4 pb-4">
                  <h3 className="video-title line-clamp-2">{item.title}</h3>
                  <p className="video-meta text-sm mt-1">{item.type} · {item.year}</p>
                </div>
                <div className="px-4 pb-4 flex gap-2">
                  <button className="btn btn-primary text-xs flex-1" onClick={() => openItem(item)}>Open</button>
                  <button className="btn btn-ghost text-xs flex-1" onClick={() => handleRemove(item)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
          {filtered.length === 0 && <p className="text-[var(--muted)]">Nothing matches your search.</p>}
        </div>
      </Container>
    </section>
  )
}

export default MyWatchlist
