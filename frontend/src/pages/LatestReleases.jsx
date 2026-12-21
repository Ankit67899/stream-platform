import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchLatest } from '../lib/api'

const LatestReleases = () => {
  const navigate = useNavigate()
  const [releases, setReleases] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    fetchLatest(20).then((rows) => {
      if (!alive) return
      setReleases(rows)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  return (
    <section className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 break-words">Latest Releases</h1>
            <p className="text-[var(--muted)] text-lg">Recently added movies and series</p>
          </div>

          {loading ? (
            <p className="text-[var(--muted)]">Loading…</p>
          ) : releases.length === 0 ? (
            <p className="text-[var(--muted)]">No releases yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {releases.map((item) => (
                <div
                  key={item.type + item.id}
                  className="video-card cursor-pointer"
                  onClick={() => navigate(item.type === 'Series' ? `/series/${item.slug}` : `/movie/${item.slug}`)}
                >
                  <div className="video-thumb relative">
                    <img src={item.thumb} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
                    <span className="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                      {item.type}
                    </span>
                  </div>
                  <div className="video-info">
                    <h3 className="video-title">{item.title}</h3>
                    <p className="video-meta">{item.subtitle} · {item.year}</p>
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

export default LatestReleases
