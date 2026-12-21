import React, { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { Container } from './components/layout'
import { supabase } from './lib/supabase'
import { ensureProfile } from './lib/api'

import Home from './pages/Home'
import Movies from './pages/Movies'
import WebSeries from './pages/WebSeries'
import Anime from './pages/Anime'
import LatestReleases from './pages/LatestReleases'
import MovieDetails from './pages/MovieDetails'
import SeriesDetails from './pages/SeriesDetails'
import VideoPlayer from './pages/VideoPlayer'
import LoginSignup from './pages/LoginSignup'
import MyWatchlist from './pages/MyWatchlist'
import AdminDashboard from './pages/AdminDashboard'

const App = () => {
  const [user, setUser] = useState(null)

  useEffect(() => {
    if (!supabase) {
      const token = localStorage.getItem('auth_token')
      if (token) setUser({ name: 'User', email: '' })
      return undefined
    }

    const applySession = async (session) => {
      const authUser = session?.user
      if (!authUser) {
        setUser(null)
        return
      }
      const profile = await ensureProfile(authUser)
      setUser({
        name: profile?.display_name || authUser.email?.split('@')[0] || 'User',
        email: authUser.email,
        role: profile?.role || 'user',
      })
    }

    supabase.auth.getSession().then(({ data }) => applySession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut()
    localStorage.removeItem('auth_token')
    setUser(null)
    window.location.href = '/'
  }

  return (
    <BrowserRouter>
      <Container>
        <nav className="border-b border-[var(--border)] bg-[var(--card)]/80 backdrop-blur-md fixed top-0 left-0 right-0 z-50">
          <div className="max-w-[1600px] mx-auto h-16 flex items-center justify-between px-6">
            <Link to="/" className="text-2xl font-bold tracking-tighter">
              <span style={{ color: 'var(--accent-blue)' }}>Stream</span>Platform
            </Link>
            <div className="hidden md:flex items-center gap-8">
              <Link to="/movies" className="nav-link">Movies</Link>
              <Link to="/web-series" className="nav-link">Web Series</Link>
              <Link to="/anime" className="nav-link">Anime</Link>
              <Link to="/latest" className="nav-link">Latest</Link>
              <Link to="/watchlist" className="nav-link">Watchlist</Link>
              {user?.role === 'admin' && <Link to="/admin" className="nav-link">Admin</Link>}
            </div>
            <div className="flex items-center gap-4">
              {user ? (
                <div className="flex items-center gap-4">
                  <span className="text-sm text-[var(--muted)] hidden sm:block">Hello, {user.name}</span>
                  <button className="btn btn-ghost text-sm px-4" onClick={handleSignOut}>Sign Out</button>
                </div>
              ) : (
                <>
                  <Link to="/login" className="btn btn-secondary text-sm">Login</Link>
                  <Link to="/signup" className="btn btn-primary text-sm">Sign Up</Link>
                </>
              )}
            </div>
          </div>
        </nav>

        <main className="pt-20 pb-12">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/movies" element={<Movies />} />
            <Route path="/web-series" element={<WebSeries />} />
            <Route path="/anime" element={<Anime />} />
            <Route path="/latest" element={<LatestReleases />} />
            <Route path="/movie/:id" element={<MovieDetails />} />
            <Route path="/series/:id" element={<SeriesDetails />} />
            <Route path="/video-player" element={<VideoPlayer />} />
            <Route path="/login" element={<LoginSignup />} />
            <Route path="/signup" element={<LoginSignup />} />
            <Route path="/watchlist" element={<MyWatchlist />} />
            <Route path="/admin" element={<AdminDashboard />} />
          </Routes>
        </main>
      </Container>
    </BrowserRouter>
  )
}

export default App
