const { supabaseAnon } = require('../config/supabase')
const { supabase } = require('../config/supabase')

/**
 * Auth middleware: verify Supabase JWT, sync profile, attach req.user
 *
 * Expects Authorization: Bearer <supabase_jwt> header
 * On success: attaches req.user = { id, auth_uid, email, display_name, role }
 * On failure: responds with 401
 */
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: {
          code: 'AUTH_INVALID_TOKEN',
          message: 'Authorization header missing or malformed'
        }
      })
    }

    const token = authHeader.split(' ')[1]
    if (!token) {
      return res.status(401).json({
        error: {
          code: 'AUTH_INVALID_TOKEN',
          message: 'Token is empty'
        }
      })
    }

    // Verify the JWT using the anon client
    const { data, error } = await supabaseAnon.auth.getUser(token)

    if (error || !data.user) {
      return res.status(401).json({
        error: {
          code: 'AUTH_INVALID_TOKEN',
          message: 'Invalid or expired token'
        }
      })
    }

    const user = data.user

    // Sync profile with public.users table
    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('*')
      . eq('auth_uid', user.id)
      .single()

    if (profileError || !profile) {
      // First login - create profile
      const { error: createError } = await supabase
        .from('users')
        .insert({
          auth_uid: user.id,
          email: user.email,
          display_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
          role: checkAdminAllowlist(user.email) ? 'admin' : 'user',
        })

      if (createError) {
        console.error('❌ Failed to create user profile:', createError)
        return res.status(500).json({
          error: {
            code: 'DB_ERROR',
            message: 'Failed to create user profile'
          }
        })
      }

      req.user = {
        id: user.id,
        auth_uid: user.id,
        email: user.email,
        display_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        role: checkAdminAllowlist(user.email) ? 'admin' : 'user',
      }
    } else {
      req.user = {
        id: profile.id,
        auth_uid: profile.auth_uid,
        email: profile.email,
        display_name: profile.display_name,
        role: profile.role,
      }
    }

    next()
  } catch (err) {
    console.error('❌ Auth middleware error:', err)
    res.status(500).json({
      error: {
        code: 'AUTH_MIDDLEWARE_ERROR',
        message: 'Internal auth middleware error'
      }
    })
  }
}

/**
 * Check if user email is in the admin allowlist
 */
function checkAdminAllowlist(email) {
  const adminEmails = require('../config/env').adminEmails
  return adminEmails.includes(email.toLowerCase())
}

module.exports = authMiddleware
