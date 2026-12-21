const express = require('express')
const router = express.Router()
const { supabaseAnon } = require('../config/supabase')
const { supabase } = require('../config/supabase')
const { checkAdminAllowlist } = require('../config/env')

/**
 * GET /api/me — Current user profile
 * Requires Bearer token
 */
router.get('/me', async (req, res) => {
  try {
    // req.user should be set by authMiddleware
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      })
    }

    res.json({
      data: {
        id: req.user.id,
        auth_uid: req.user.auth_uid,
        email: req.user.email,
        display_name: req.user.display_name,
        role: req.user.role,
      }
    })
  } catch (err) {
    console.error('❌ GET /api/me error:', err)
    res.status(500).json({
      error: {
        code: 'DB_ERROR',
        message: 'Failed to fetch user profile'
      }
    })
  }
})

/**
 * POST /api/auth/signup — Register new user via Supabase
 * Frontend handles signup via Supabase Auth JS SDK;
 * this endpoint only syncs the profile to our public.users table.
 */
router.post('/signup', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Email and password are required'
        }
      })
    }

    // Create user in Supabase Auth
    const { data, error: authError } = await supabaseAnon.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: email.split('@')[0], // simple display name
        },
      },
    })

    if (authError) {
      return res.status(400).json({
        error: {
          code: 'AUTH_SIGNUP_ERROR',
          message: authError.message
        }
      })
    }

    // Sync profile to public.users table
    const role = checkAdminAllowlist(email) ? 'admin' : 'user'

    const { error: dbError } = await supabase
      .from('users')
      .insert({
        auth_uid: data.user?.id,
        email: data.user?.email,
        display_name: data.user?.user_metadata?.full_name || email.split('@')[0],
        role,
      })

    if (dbError) {
      // If profile already exists, that's okay
      if (dbError.code !== '23505') {
        console.error('❌ Failed to sync user profile:', dbError)
        return res.status(500).json({
          error: {
            code: 'DB_ERROR',
            message: 'Failed to sync user profile'
          }
        })
      }
    }

    res.status(201).json({
      data: {
        id: data.user?.id,
        email: data.user?.email,
        display_name: data.user?.user_metadata?.full_name || email.split('@')[0],
        role,
        access_token: data.session?.access_token || null,
      },
      message: 'User registered and profile synced'
    })
  } catch (err) {
    console.error('❌ POST /api/auth/signup error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * POST /api/auth/login — Login via Supabase
 * Frontend typically handles login via Supabase Auth JS SDK.
 * This endpoint exists for server-side login support.
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Email and password are required'
        }
      })
    }

    // Sign in with Supabase Auth
    const { data, error: authError } = await supabaseAnon.auth.signInWithPassword({
      email,
      password,
    })

    if (authError) {
      return res.status(401).json({
        error: {
          code: 'AUTH_INVALID_CREDENTIALS',
          message: authError.message
        }
      })
    }

    // Sync or update profile
    let role = 'user'
    if (data.user) {
      role = checkAdminAllowlist(data.user.email) ? 'admin' : 'user'

      const { error: dbError } = await supabase
        .from('users')
        .upsert({
          auth_uid: data.user.id,
          email: data.user.email,
          display_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0],
          role,
        }, { onConflict: 'auth_uid' })

      if (dbError) {
        console.error('❌ Failed to upsert user profile:', dbError)
        // Not a hard error - user can still proceed
      }
    }

    res.json({
      data: {
        id: data.user?.id,
        email: data.user?.email,
        display_name: data.user?.user_metadata?.full_name || data.user?.email?.split('@')[0],
        role,
        access_token: data.session?.access_token || null,
      },
      message: 'Login successful'
    })
  } catch (err) {
    console.error('❌ POST /api/auth/login error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

module.exports = router
