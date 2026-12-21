const express = require('express')
const router = express.Router()
const authMiddleware = require('../middleware/auth')
const { supabase } = require('../config/supabase')

/**
 * GET /api/history — Current user's watch history with progress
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

    // Fetch user's watch history
    const query = `
      SELECT id, content_type, content_id, progress_seconds, duration_seconds, completed, updated_at
      FROM public.watch_history
      WHERE user_id = $1
      ORDER BY updated_at DESC
    `

    const { data: history, error: historyError } = await supabase.query(query, [user.id])

    if (historyError) {
      console.error('❌ Error fetching watch history:', historyError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch watch history'
        }
      })
    }

    res.json({
      data: history,
      count: history.length
    })
  } catch (err) {
    console.error('❌ GET /api/history error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * POST /api/history — Update watch progress (resume watching)
 * Body: { content_type: "movie" | "episode", content_id: "uuid", progress_seconds: number, duration_seconds: number }
 */
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { content_type, content_id, progress_seconds, duration_seconds } = req.body
    const user = req.user

    if (!content_type || !content_id) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'content_type and content_id are required'
        }
      })
    }

    if (content_type !== 'movie' && content_type !== 'episode') {
      return res.status(400).json({
        error: {
          code: 'INVALID_CONTENT_TYPE',
          message: 'content_type must be "movie" or "episode"'
        }
      })
    }

    // Upsert progress - insert if new, update if exists
    const { data, error: upsertError } = await supabase
      .from('public.watch_history')
      .upsert(
        {
          user_id: user.id,
          content_type: content_type,
          content_id: content_id,
          progress_seconds: progress_seconds || 0,
          duration_seconds: duration_seconds,
          completed: (progress_seconds || 0) >= (duration_seconds || 0)
        },
        { onConflict: 'user_id, content_type, content_id' }
      )
      .select()

    if (upsertError) {
      console.error('❌ Error upserting watch history:', upsertError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to update watch history'
        }
      })
    }

    res.json({
      data: upsertError ? [] : upsertData,
      message: 'Watch progress updated'
    })
  } catch (err) {
    console.error('❌ POST /api/history error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * DELETE /api/history/:contentType/:contentId
 * Remove watch history entry
 */
router.delete('/:contentType/:contentId', authMiddleware, async (req, res) => {
  try {
    const { contentType, contentId } = req.params
    const user = req.user

    if (contentType !== 'movie' && contentType !== 'episode') {
      return res.status(400).json({
        error: {
          code: 'INVALID_CONTENT_TYPE',
          message: 'contentType must be "movie" or "episode"'
        }
      })
    }

    const query = `
      DELETE FROM public.watch_history
      WHERE user_id = $1 AND content_type = $2 AND content_id = $3
    `

    const { rowCount, error: deleteError } = await supabase.query(query, [user.id, contentType, contentId])

    if (deleteError) {
      console.error('❌ Error deleting from watch history:', deleteError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to remove from watch history'
        }
      })
    }

    res.json({
      data: { rowCount },
      message: rowCount > 0 ? 'History entry removed' : 'History entry not found'
    })
  } catch (err) {
    console.error('❌ DELETE /api/history error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

module.exports = router
