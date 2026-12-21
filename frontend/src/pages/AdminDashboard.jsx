import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Container } from '../components/layout'
import { supabase } from '../lib/supabase'
import { ensureProfile } from '../lib/api'

const emptyMovie = {
  title: '', slug: '', description: '', release_year: '', genre: '', poster_url: '', thumbnail_url: '', duration_minutes: '', is_published: true,
}

const AdminDashboard = () => {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [checking, setChecking] = useState(true)
  const [movies, setMovies] = useState([])
  const [series, setSeries] = useState([])
  const [userCount, setUserCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyMovie)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const loadAll = async () => {
    if (!supabase) return
    setLoading(true)
    const [m, s, u] = await Promise.all([
      supabase.from('movies').select('*').order('created_at', { ascending: false }),
      supabase.from('series').select('*').order('created_at', { ascending: false }),
      supabase.from('users').select('id', { count: 'exact', head: true }),
    ])
    setMovies(m.data || [])
    setSeries(s.data || [])
    setUserCount(u.count || 0)
    setLoading(false)
  }

  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!supabase) { setChecking(false); return }
      const { data } = await supabase.auth.getUser()
      if (!data?.user) {
        if (alive) { setChecking(false) }
        return
      }
      const prof = await ensureProfile(data.user)
      if (!alive) return
      setProfile(prof)
      setChecking(false)
      if (prof?.role === 'admin') loadAll()
    })()
    return () => { alive = false }
  }, [])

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
    const { error: err } = await supabase.from('movies').delete().eq('id', movie.id)
    if (err) { setError(err.message); return }
    setMovies((prev) => prev.filter((m) => m.id !== movie.id))
    setNotice('Movie deleted')
  }

  const deleteSeries = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return
    const { error: err } = await supabase.from('series').delete().eq('id', item.id)
    if (err) { setError(err.message); return }
    setSeries((prev) => prev.filter((s) => s.id !== item.id))
    setNotice('Series deleted')
  }

  const slugify = (t) => t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

  const handleAddMovie = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    const payload = {
      title: form.title,
      slug: form.slug || slugify(form.title),
      description: form.description || null,
      release_year: form.release_year ? parseInt(form.release_year, 10) : null,
      genre: form.genre || null,
      poster_url: form.poster_url || null,
      thumbnail_url: form.thumbnail_url || form.poster_url || null,
      duration_minutes: form.duration_minutes ? parseInt(form.duration_minutes, 10) : null,
      is_published: Boolean(form.is_published),
    }
    const { data, error: err } = await supabase.from('movies').insert(payload).select().single()
    if (err) { setError(err.message); return }
    setMovies((prev) => [data, ...prev])
    setForm(emptyMovie)
    setNotice('Movie added')
  }

  if (checking) {
    return (
      <section className="py-24"><Container><p className="text-[var(--muted)]">Loading…</p></Container></section>
    )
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

          <h2 className="text-2xl font-bold mb-4">Add Movie</h2>
          <form onSubmit={handleAddMovie} className="card p-5 mb-10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <input className="input" placeholder="Title *" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input className="input" placeholder="Slug (auto if empty)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            <input className="input" placeholder="Genre (comma separated)" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} />
            <div className="flex gap-4">
              <input className="input" type="number" placeholder="Year" value={form.release_year} onChange={(e) => setForm({ ...form, release_year: e.target.value })} />
              <input className="input" type="number" placeholder="Minutes" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
            </div>
            <input className="input md:col-span-2" placeholder="Poster URL" value={form.poster_url} onChange={(e) => setForm({ ...form, poster_url: e.target.value })} />
            <input className="input md:col-span-2" placeholder="Thumbnail URL (fallback to poster)" value={form.thumbnail_url} onChange={(e) => setForm({ ...form, thumbnail_url: e.target.value })} />
            <textarea className="input md:col-span-2" rows="3" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
              Published (visible on site)
            </label>
            <button type="submit" className="btn btn-primary md:col-span-2">Add Movie</button>
          </form>

          <h2 className="text-2xl font-bold mb-4">Movies</h2>
          {loading ? <p className="text-[var(--muted)] mb-10">Loading…</p> : (
            <div className="space-y-3 mb-10">
              {movies.map((m) => (
                <div key={m.id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{m.title}</p>
                    <p className="text-[var(--muted)] text-sm">{m.genre || ''} · {m.release_year || ''} · {m.is_published ? 'Published' : 'Draft'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="btn btn-secondary text-sm" onClick={() => togglePublish(m)}>{m.is_published ? 'Unpublish' : 'Publish'}</button>
                    <button className="btn btn-ghost text-sm text-red-400" onClick={() => deleteMovie(m)}>Delete</button>
                  </div>
                </div>
              ))}
              {movies.length === 0 && <p className="text-[var(--muted)]">No movies yet.</p>}
            </div>
          )}

          <h2 className="text-2xl font-bold mb-4">Series</h2>
          <div className="space-y-3">
            {series.map((s) => (
              <div key={s.id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-[var(--muted)] text-sm">{s.genre || ''} · {s.release_year || ''}</p>
                </div>
                <button className="btn btn-ghost text-sm text-red-400" onClick={() => deleteSeries(s)}>Delete</button>
              </div>
            ))}
            {series.length === 0 && <p className="text-[var(--muted)]">No series yet.</p>}
          </div>
        </div>
      </Container>
    </section>
  )
}

export default AdminDashboard
