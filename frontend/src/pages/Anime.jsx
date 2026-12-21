import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Container } from '../components/layout'
import { fetchAnime } from '../lib/api'

const Anime = () => {
  const navigate = useNavigate()
  const [anime, setAnime] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    fetchAnime().then((rows) => {
      if (!alive) return
      setAnime(rows)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  return (
    <section className="py-24">
      <Container>
        <div className="max-w-[1600px] mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight mb-4 break-words">Anime</h1>
            <p className="text-[var(--muted)] text-lg">Popular anime series</p>
          </div>

          {loading ? (
            <p className="text-[var(--muted)]">Loading…</p>
          ) : anime.length === 0 ? (
            <p className="text-[var(--muted)]">No anime series published yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {anime.map((a) => (
                <div key={a.id} className="video-card cursor-pointer" onClick={() => navigate(`/series/${a.slug}`)}>
                  <div className="video-thumb">
                    <img src={a.thumb} alt={a.title} className="w-full h-full object-cover" loading="lazy" />
                    {a.episodes > 0 && (
                      <span className="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                        {a.episodes} eps
                      </span>
                    )}
                  </div>
                  <div className="video-info">
                    <h3 className="video-title">{a.title}</h3>
                    <p className="video-meta">{a.subtitle} · {a.year}</p>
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

export default Anime
