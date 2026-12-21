const express = require('express')
const router = express.Router()

/**
 * GET /api/me — Current user profile
 * Mounted with authMiddleware in server.js, so req.user is populated.
 */
router.get('/', async (req, res) => {
  try {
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

module.exports = router
