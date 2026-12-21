import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { ensureProfile } from '../lib/api'

const LoginSignup = () => {
  const [formType, setFormType] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!email || !password) {
      setError('Please enter email and password')
      return
    }
    if (formType === 'signup') {
      if (!name) {
        setError('Please fill in all fields')
        return
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters')
        return
      }
    }

    if (!supabase) {
      setError('Login service is not configured. Please contact the site owner.')
      return
    }

    setLoading(true)
    try {
      if (formType === 'login') {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) {
          setError(authError.message)
          return
        }
        await ensureProfile(data.user)
        setSuccess('Logged in successfully!')
        setTimeout(() => { window.location.href = '/' }, 700)
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        })
        if (authError) {
          setError(authError.message)
          return
        }
        if (data.user) await ensureProfile(data.user, name)
        if (data.session) {
          setSuccess('Account created successfully!')
          setTimeout(() => { window.location.href = '/' }, 700)
        } else {
          setSuccess('Account created! Please check your email to confirm, then sign in.')
          setTimeout(() => { setSuccess(''); setFormType('login') }, 2000)
        }
      }
    } catch (err) {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl w-full max-w-md p-8">
        <h2 className="text-3xl font-bold text-center mb-8">
          {formType === 'login' ? 'Welcome Back' : 'Create Account'}
        </h2>

        {error && (
          <div className="border-l-4 border-red-500 text-red-400 p-4 mb-6 rounded bg-[var(--card)]">
            {error}
          </div>
        )}

        {success && (
          <div className="border-l-4 border-green-500 text-green-400 p-4 mb-6 rounded bg-[var(--card)]">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[var(--muted)] mb-2">
              Email
            </label>
            <input
              type="email"
              id="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {formType === 'signup' && (
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-[var(--muted)] mb-2">
                Name
              </label>
              <input
                type="text"
                id="name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[var(--muted)] mb-2">
              Password
            </label>
            <input
              type="password"
              id="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            {loading ? 'Please wait...' : formType === 'login' ? 'Sign In' : 'Create Account'}
          </button>

          <div className="mt-6 text-center">
            {formType === 'login' ? (
              <p className="text-sm text-[var(--muted)]">
                Don&apos;t have an account?{' '}
                <span onClick={() => { setFormType('signup'); setError('') }} className="text-[var(--accent-blue)] hover:underline cursor-pointer">Sign Up</span>
              </p>
            ) : (
              <p className="text-sm text-[var(--muted)]">
                Already have an account?{' '}
                <span onClick={() => { setFormType('login'); setError('') }} className="text-[var(--accent-blue)] hover:underline cursor-pointer">Sign In</span>
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

export default LoginSignup
