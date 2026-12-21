const express = require('express')
const router = express.Router()
const authMiddleware = require('../middleware/auth')
const { supabase } = require('../config/supabase')

/**
 * GET /api/watchlist — Current user's watchlist
 * Returns content summaries scoped to the authenticated user
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      })
    }

    // Fetch user's watchlist items
    const query = `
      SELECT id, content_type, content_id, created_at
      FROM public.watchlist
      WHERE user_id = $1
    `

    const { data: watchlist, error: watchlistError } = await supabase.query(query, [user.id])

    if (watchlistError) {
      console.error('❌ Error fetching watchlist:', watchlistError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch watchlist'
        }
      })
    }

    // Fetch content summaries for each watchlist item
    // This is a simplified version - in production, would join with content tables
    const summaries = watchlist.map(item => ({
      id: item.content_id,
      content_type: item.content_type,
      created_at: item.created_at
    }))

    res.json({
      data: summaries,
      count: watchlist.length
    })
  } catch (err) {
    console.error('❌ GET /api/watchlist error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * POST /api/watchlist — Add content to watchlist
 * Body: { content_type: "movie" | "series", content_id: "uuid" }
 * Upserts (adds if not present, removes if already there via constraint)
 */
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { content_type, content_id } = req.body
    const user = req.user

    if (!content_type || !content_id) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'content_type and content_id are required'
        }
      })
    }

    if (content_type !== 'movie' && content_type !== 'series') {
      return res.status(400).json({
        error: {
          code: 'INVALID_CONTENT_TYPE',
          message: 'content_type must be "movie" or "series"'
        }
      })
    }

    // Upsert into watchlist - will add if not present, keep if present
    const { data, error: upsertError } = await supabase
      .from('public.watchlist')
      .upsert(
        {
          user_id: user.id,
          content_type: content_type,
          content_id: content_id
        },
        { onConflict: 'user_id, content_type, content_id' }
      )
      .select()

    if (upsertError) {
      console.error('❌ Error upserting watchlist:', upsertError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to update watchlist'
        }
      })
    }

    res.status(201).json({
      data: upsertError ? [] : upsertData,
      message: 'Watchlist item added/updated'
    })
  } catch (err) {
    console.error('❌ POST /api/watchlist error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * DELETE /api/watchlist/:contentType/:contentId
 * Remove content from watchlist
 */
router.delete('/:contentType/:contentId', authMiddleware, async (req, res) => {
  try {
    const { contentType, contentId } = req.params
    const user = req.user

    if (contentType !== 'movie' && contentType !== 'series') {
      return res.status(400).json({
        error: {
          code: 'INVALID_CONTENT_TYPE',
          message: 'contentType must be "movie" or "series"'
        }
      })
    }

    const query = `
      DELETE FROM public.watchlist
      WHERE user_id = $1 AND content_type = $2 AND content_id = $3
    `

    const { rowCount, error: deleteError } = await supabase.query(query, [user.id, contentType, contentId])

    if (deleteError) {
      console.error('❌ Error deleting from watchlist:', deleteError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to remove from watchlist'
        }
      })
    }

    res.json({
      data: { rowCount },
      message: rowCount > 0 ? 'Item removed from watchlist' : 'Item not found in watchlist'
    })
  } catch (err) {
    console.error('❌ DELETE /api/watchlist error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

module.exports = router
