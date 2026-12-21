const express = require('express')
const router = express.Router()
const authMiddleware = require('../middleware/auth')
const { isValidUrl } = require('../utils/urlValidation')
const { config } = require('../config/env')
const { supabase } = require('../config/supabase')

/**
 * GET /api/stream/:contentType/:contentId
 * Returns signed HLS playback URL + qualities + subtitles + resume info
 *
 * Content type: movie | episode
 * Requires valid Bearer token
 */
router.get('/:contentType/:contentId', authMiddleware, async (req, res) => {
  try {
    const { contentType, contentId } = req.params
    const user = req.user

    // Validate content type
    if (contentType !== 'movie' && contentType !== 'episode') {
      return res.status(400).json({
        error: {
          code: 'INVALID_CONTENT_TYPE',
          message: 'Content type must be "movie" or "episode"'
        }
      })
    }

    // Fetch video sources for this content
    const sourcesQuery = `
      SELECT id, quality, format, video_url, is_downloadable, language
      FROM public.video_sources
      WHERE content_type = $1 AND content_id = $2
    `

    const { data: sources, error: sourcesError } = await supabase.query(sourcesQuery, [contentType, contentId])

    if (sourcesError) {
      console.error('❌ Error fetching video sources:', sourcesError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch video sources'
        }
      })
    }

    if (!sources || sources.length === 0) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'No video sources found for this content'
        }
      })
    }

    // Verify content is published
    let contentQuery, content
    if (contentType === 'movie') {
      const { data: movie, error: movieError } = await supabase
        .from('public.movies')
        .select('id, title, is_published')
        .eq('id', contentId)
        .single()

      if (movieError || !movie) {
        return res.status(404).json({
          error: {
            code: 'NOT_FOUND',
            message: 'Movie not found'
          }
        })
      }

      if (!movie.is_published) {
        return res.status(403).json({
          error: {
            code: 'CONTENT_UNPUBLISHED',
            message: 'This content is not published'
          }
        })
      }
    } else {
      // For episodes, we need to check the parent series/season
      // Simplified: check if episode is published
      const { data: episode, error: episodeError } = await supabase
        .from('public.episodes')
        .select('id, is_published')
        .eq('id', contentId)
        .single()

      if (episodeError || !episode) {
        return res.status(404).json({
          error: {
            code: 'NOT_FOUND',
            message: 'Episode not found'
          }
        })
      }

      if (!episode.is_published) {
        return res.status(403).json({
          error: {
            code: 'CONTENT_UNPUBLISHED',
            message: 'This episode is not published'
          }
        })
      }
    }

    // Build quality array from sources
    const qualities = sources.map(source => ({
      quality: source.quality,
      url: source.video_url // In production, this would be a signed URL
    }))

    // Build subtitle array from sources
    // Note: We'd need a separate query for subtitles, but for now use the sources' language
    const subtitles = sources.map(source => ({
      language: source.language,
      label: source.language.toUpperCase(),
      format: 'vtt', // default
      url: source.video_url // placeholder - real subtitles need separate query
    }))

    // Fetch watch history for resume position
    let resumeAtSeconds = 0
    if (user) {
      const historyQuery = `
        SELECT progress_seconds FROM public.watch_history
        WHERE user_id = $1 AND content_type = $2 AND content_id = $3
      `

      const { data: history, error: historyError } = await supabase.query(historyQuery, [
        user.id,
        contentType,
        contentId
      ])

      if (!historyError && history && history.length > 0) {
        resumeAtSeconds = history[0].progress_seconds || 0
      }
    }

    // In a full implementation, we would sign the URLs here using Cloudflare Stream
    // or generate signed cookies/tokens. For now, we return the stored URLs.
    // The frontend hls.js will use these URLs directly.

    // For demo purposes, construct an HLS master URL using the first source
    // with quality variants appended
    const masterSource = sources.find(s => s.quality === '720p') || sources[0]
    const hlsUrl = masterSource ? masterSource.video_url : null

    res.json({
      data: {
        contentType,
        contentId,
        title: contentType === 'movie' ? 'Movie Title' : 'Episode Title',
        durationSeconds: 3600, // would come from DB
        hlsUrl,
        qualities,
        subtitles,
        resumeAtSeconds,
        nextEpisode: contentType === 'episode' ? {
          id: null,
          title: 'Next Episode',
          streamPath: null
        } : null
      }
    })
  } catch (err) {
    console.error('❌ GET /api/stream error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * GET /api/stream/:contentType/:contentId/qualities
 * Available quality variants for a content item
 */
router.get('/:contentType/:contentId/qualities', authMiddleware, async (req, res) => {
  try {
    const { contentType, contentId } = req.params

    const sourcesQuery = `
      SELECT DISTINCT quality, format, video_url
      FROM public.video_sources
      WHERE content_type = $1 AND content_id = $2
      ORDER BY quality DESC
    `

    const { data: sources, error: sourcesError } = await supabase.query(sourcesQuery, [contentType, contentId])

    if (sourcesError) {
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch quality variants'
        }
      })
    }

    const qualities = sources.map(s => ({
      quality: s.quality,
      format: s.format,
      url: s.video_url
    }))

    res.json({
      data: qualities
    })
  } catch (err) {
    console.error('❌ GET /api/stream/qualities error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * GET /api/stream/:contentType/:contentId/subtitles
 * Available subtitle tracks
 */
router.get('/:contentType/:contentId/subtitles', authMiddleware, async (req, res) => {
  try {
    const { contentType, contentId } = req.params

    const subsQuery = `
      SELECT id, language, label, format, url
      FROM public.subtitles
      WHERE content_type = $1 AND content_id = $2
    `

    const { data: subtitles, error: subsError } = await supabase.query(subsQuery, [contentType, contentId])

    if (subsError) {
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch subtitles'
        }
      })
    }

    res.json({
      data: subtitles.map(s => ({
        language: s.language,
        label: s.label || s.language.toUpperCase(),
        format: s.format,
        url: s.url
      }))
    })
  } catch (err) {
    console.error('❌ GET /api/stream/subtitles error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

module.exports = router
