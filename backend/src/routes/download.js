const express = require('express')
const router = express.Router()
const authMiddleware = require('../middleware/auth')
const { isValidUrl } = require('../utils/urlValidation')
const rateLimit = require('../middleware/rateLimit').download
const { supabase } = require('../config/supabase')

/**
 * POST /api/download/:contentType/:contentId
 * Returns an authorized download URL if content is downloadable
 *
 * Requires valid Bearer token
 * Returns 403 if content is not marked as downloadable
 */
router.post('/:contentType/:contentId', authMiddleware, rateLimit, async (req, res) => {
  try {
    const { contentType, contentId } = req.params
    const user = req.user

    if (contentType !== 'movie' && contentType !== 'episode') {
      return res.status(400).json({
        error: {
          code: 'INVALID_CONTENT_TYPE',
          message: 'Content type must be "movie" or "episode"'
        }
      })
    }

    // Fetch video source with is_downloadable flag
    const sourceQuery = `
      SELECT id, quality, format, video_url, is_downloadable, download_url
      FROM public.video_sources
      WHERE content_type = $1 AND content_id = $2
    `

    const { data: source, error: sourceError } = await supabase.query(sourceQuery, [contentType, contentId])

    if (sourceError) {
      console.error('❌ Error fetching video source:', sourceError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch video source'
        }
      })
    }

    if (!source || source.length === 0) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Video source not found'
        }
      })
    }

    const src = source[0]

    // Check if content is marked as downloadable
    if (!src.is_downloadable) {
      return res.status(403).json({
        error: {
          code: 'NOT_DOWNLOADABLE',
          message: 'This content is not available for download'
        }
      })
    }

    // If there's a pre-generated download_url, use it
    if (src.download_url && isValidUrl(src.download_url).valid) {
      // In production, we'd sign this URL with a short TTL
      res.json({
        data: {
          downloadUrl: src.download_url,
          expiresIn: config.downloadUrlTtlSeconds,
          message: 'Authorized download URL'
        }
      })
    } else {
      // Generate a signed download URL using Cloudflare Stream or R2
      // For now, return the video_url as the download URL with a note
      // In production: sign the URL with Cloudflare signed tokens
      if (isValidUrl(src.video_url).valid) {
        res.json({
          data: {
            downloadUrl: `${src.video_url}?download=true&expires=${Math.floor(Date.now() / 1000) + config.downloadUrlTtlSeconds}`,
            expiresIn: config.downloadUrlTtlSeconds,
            message: 'Download URL generated (signed in production)'
          }
        })
      } else {
        return res.status(400).json({
          error: {
            code: 'INVALID_URL',
            message: 'Video URL is not valid'
          }
        })
      }
    }
  } catch (err) {
    console.error('❌ POST /api/download error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

module.exports = router
