const express = require('express')
const router = express.Router()
const authMiddleware = require('../middleware/auth')
const requireAdmin = require('../middleware/requireAdmin')
const { isValidUrl } = require('../utils/urlValidation')
const { supabase } = require('../config/supabase')
const rateLimit = require('../middleware/rateLimit').admin

/**
 * POST /api/admin/upload — Upload poster/thumbnail to object storage
 * Multer would be used in production; for now accept URL or base64
 */
router.post('/upload', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { imageUrl, imageType } = req.body // imageType: 'poster' | 'thumbnail'

    if (!imageUrl) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELD',
          message: 'imageUrl is required'
        }
      })
    }

    // Validate the URL
    const urlValidation = isValidUrl(imageUrl)
    if (!urlValidation.valid) {
      return res.status(400).json({
        error: {
          code: 'INVALID_URL',
          message: urlValidation.reason || 'Invalid URL'
        }
      })
    }

    // In a full implementation, we'd upload to Cloudflare R2 / Supabase Storage
    // and return the public URL. For now, validate and echo back.
    res.json({
      data: {
        url: imageUrl,
        type: imageType || 'poster',
        storedAt: new Date().toISOString(),
        message: 'URL validated and recorded (upload to R2/Supabase Storage in production)'
      }
    })
  } catch (err) {
    console.error('❌ POST /api/admin/upload error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

/**
 * GET/POST/PUT/PATCH/DELETE for movies, series, seasons, episodes, video_sources, subtitles, categories
 *
 * For brevity, key operations are summarized. Full CRUD implementations would follow
 * the same pattern as the public routes but with `requireAdmin` middleware.
 */

// -----------------------------------------------------------
// Movies CRUD
// -----------------------------------------------------------

// POST /api/admin/movies — Create movie
router.post('/movies', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { title, slug, description, release_year, genre, is_published, poster_url, thumbnail_url } = req.body

    if (!title || !slug) {
      return res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'title and slug are required'
        }
      })
    }

    // Validate video URLs if provided
    if (poster_url && !isValidUrl(poster_url).valid) {
      return res.status(400).json({
        error: { code: 'INVALID_URL', message: 'Invalid poster URL' }
      })
    }
    if (thumbnail_url && !isValidUrl(thumbnail_url).valid) {
      return res.status(400).json({
        error: { code: 'INVALID_URL', message: 'Invalid thumbnail URL' }
      })
    }

    const { data, error } = await supabase
      .from('public.movies')
      .insert({
        title,
        slug,
        description,
        release_year: release_year || null,
        genre: genre || null,
        is_published: is_published !== undefined ? is_published : false,
        poster_url: poster_url || null,
        thumbnail_url: thumbnail_url || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()

    if (error) {
      console.error('❌ Error creating movie:', error)
      return res.status(500).json({
        error: { code: 'DB_ERROR', message: 'Failed to create movie' }
      })
    }

    res.status(201).json({
      data,
      message: 'Movie created successfully'
    })
  } catch (err) {
    console.error('❌ POST /api/admin/movies error:', err)
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' }
    })
  }
})

// PUT /api/admin/movies/:id — Edit movie
router.put('/movies/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const updates = { ...req.body, updated_at: new Date().toISOString() }

    // Validate URLs if provided
    if (updates.poster_url && !isValidUrl(updates.poster_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid poster URL' } })
    }
    if (updates.thumbnail_url && !isValidUrl(updates.thumbnail_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid thumbnail URL' } })
    }

    const { data, error } = await supabase
      .from('public.movies')
      .update(updates)
      .eq('id', id)
      .select()

    if (error) {
      console.error('❌ Error updating movie:', error)
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update movie' } })
    }

    res.json({ data, message: 'Movie updated successfully' })
  } catch (err) {
    console.error('❌ PUT /api/admin/movies/:id error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// DELETE /api/admin/movies/:id — Delete movie (cascade video_sources/subtitles)
router.delete('/movies/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params

    const { data, error } = await supabase
      .from('public.movies')
      .delete()
      .eq('id', id)
      .select()

    if (error) {
      console.error('❌ Error deleting movie:', error)
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to delete movie' } })
    }

    res.json({ data, message: 'Movie deleted successfully' })
  } catch (err) {
    console.error('❌ DELETE /api/admin/movies/:id error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// PATCH /api/admin/movies/:id/publish — Publish/unpublish
router.patch('/movies/:id/publish', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { is_published } = req.body

    const { data, error } = await supabase
      .from('public.movies')
      .update({ is_published, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()

    if (error) {
      console.error('❌ Error updating publish status:', error)
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update publish status' } })
    }

    res.json({ data, message: `Movie ${is_published ? 'published' : 'unpublished'} successfully` })
  } catch (err) {
    console.error('❌ PATCH /api/admin/movies/:id/publish error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// -----------------------------------------------------------
// Series CRUD (same pattern as movies)
// -----------------------------------------------------------

// POST /api/admin/series
router.post('/series', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { title, slug, description, release_year, genre, is_published, poster_url, thumbnail_url } = req.body

    if (!title || !slug) {
      return res.status(400).json({
        error: { code: 'MISSING_FIELDS', message: 'title and slug are required' }
      })
    }

    if (poster_url && !isValidUrl(poster_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid poster URL' } })
    }
    if (thumbnail_url && !isValidUrl(thumbnail_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid thumbnail URL' } })
    }

    const { data, error } = await supabase
      .from('public.series')
      .insert({
        title,
        slug,
        description,
        release_year: release_year || null,
        genre: genre || null,
        is_published: is_published !== undefined ? is_published : false,
        poster_url: poster_url || null,
        thumbnail_url: thumbnail_url || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()

    if (error) {
      console.error('❌ Error creating series:', error)
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to create series' } })
    }

    res.status(201).json({ data, message: 'Series created successfully' })
  } catch (err) {
    console.error('❌ POST /api/admin/series error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// PUT /api/admin/series/:id
router.put('/series/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const updates = { ...req.body, updated_at: new Date().toISOString() }

    if (updates.poster_url && !isValidUrl(updates.poster_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid poster URL' } })
    }
    if (updates.thumbnail_url && !isValidUrl(updates.thumbnail_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid thumbnail URL' } })
    }

    const { data, error } = await supabase
      .from('public.series')
      .update(updates)
      .eq('id', id)
      .select()

    if (error) {
      console.error('❌ Error updating series:', error)
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update series' } })
    }

    res.json({ data, message: 'Series updated successfully' })
  } catch (err) {
    console.error('❌ PUT /api/admin/series/:id error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// DELETE /api/admin/series/:id
router.delete('/series/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { data, error } = await supabase.from('public.series').delete().eq('id', id).select()
    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to delete series' } })
    }
    res.json({ data, message: 'Series deleted successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// PATCH /api/admin/series/:id/publish
router.patch('/series/:id/publish', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { is_published } = req.body
    const { data, error } = await supabase
      .from('public.series')
      .update({ is_published, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update publish status' } })
    }
    res.json({ data, message: `Series ${is_published ? 'published' : 'unpublished'} successfully` })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// -----------------------------------------------------------
// Video Sources CRUD
// -----------------------------------------------------------

// POST /api/admin/video-sources
router.post('/video-sources', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { content_type, content_id, quality, format, video_url, is_downloadable, download_url, language } = req.body

    if (!content_type || !content_id || !quality || !video_url) {
      return res.status(400).json({
        error: { code: 'MISSING_FIELDS', message: 'content_type, content_id, quality, and video_url are required' }
      })
    }

    // Validate video URL
    if (!isValidUrl(video_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid video URL' } })
    }

    // Validate download URL if provided
    if (download_url && !isValidUrl(download_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid download URL' } })
    }

    const { data, error } = await supabase
      .from('public.video_sources')
      .insert({
        content_type,
        content_id,
        quality,
        format: format || 'hls',
        video_url,
        is_downloadable: is_downloadable !== undefined ? is_downloadable : false,
        download_url: download_url || null,
        language: language || 'en',
        created_at: new Date().toISOString()
      })
      .select()

    if (error) {
      console.error('❌ Error creating video source:', error)
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to create video source' } })
    }

    res.status(201).json({ data, message: 'Video source created successfully' })
  } catch (err) {
    console.error('❌ POST /api/admin/video-sources error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// PUT /api/admin/video-sources/:id
router.put('/video-sources/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const updates = { ...req.body, updated_at: new Date().toISOString() }

    if (updates.video_url && !isValidUrl(updates.video_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid video URL' } })
    }
    if (updates.download_url && !isValidUrl(updates.download_url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid download URL' } })
    }

    const { data, error } = await supabase
      .from('public.video_sources')
      .update(updates)
      .eq('id', id)
      .select()

    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update video source' } })
    }

    res.json({ data, message: 'Video source updated successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// DELETE /api/admin/video-sources/:id
router.delete('/video-sources/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { data, error } = await supabase.from('public.video_sources').delete().eq('id', id).select()
    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to delete video source' } })
    }
    res.json({ data, message: 'Video source deleted successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// -----------------------------------------------------------
// Subtitles CRUD
// -----------------------------------------------------------

// POST /api/admin/subtitles
router.post('/subtitles', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { content_type, content_id, language, label, format, url } = req.body

    if (!content_type || !content_id || !language || !url) {
      return res.status(400).json({
        error: { code: 'MISSING_FIELDS', message: 'content_type, content_id, language, and url are required' }
      })
    }

    // Validate subtitle URL
    if (!isValidUrl(url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid subtitle URL' } })
    }

    const { data, error } = await supabase
      .from('public.subtitles')
      .insert({
        content_type,
        content_id,
        language,
        label: label || language.toUpperCase(),
        format: format || 'vtt',
        url,
        created_at: new Date().toISOString()
      })
      .select()

    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to create subtitle' } })
    }

    res.status(201).json({ data, message: 'Subtitle created successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// PUT /api/admin/subtitles/:id
router.put('/subtitles/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const updates = { ...req.body, updated_at: new Date().toISOString() }

    if (updates.url && !isValidUrl(updates.url).valid) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'Invalid subtitle URL' } })
    }

    const { data, error } = await supabase
      .from('public.subtitles')
      .update(updates)
      .eq('id', id)
      .select()

    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update subtitle' } })
    }

    res.json({ data, message: 'Subtitle updated successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// DELETE /api/admin/subtitles/:id
router.delete('/subtitles/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { data, error } = await supabase.from('public.subtitles').delete().eq('id', id).select()
    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to delete subtitle' } })
    }
    res.json({ data, message: 'Subtitle deleted successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// -----------------------------------------------------------
// Categories CRUD
// -----------------------------------------------------------

// POST /api/admin/categories
router.post('/categories', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { name, slug } = req.body

    if (!name) {
      return res.status(400).json({ error: { code: 'MISSING_FIELD', message: 'name is required' } })
    }

    const { data, error } = await supabase
      .from('public.categories')
      .insert({ name, slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), created_at: new Date().toISOString() })
      .select()

    if (error) {
      return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to create category' } })
    }

    res.status(201).json({ data, message: 'Category created successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// PUT /api/admin/categories/:id
router.put('/categories/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { name, slug } = req.body
    const { data, error } = await supabase.from('public.categories').update({ name, slug }).eq('id', id).select()
    if (error) return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update category' } })
    res.json({ data, message: 'Category updated successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// DELETE /api/admin/categories/:id
router.delete('/categories/:id', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    const { id } = req.params
    const { data, error } = await supabase.from('public.categories').delete().eq('id', id).select()
    if (error) return res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to delete category' } })
    res.json({ data, message: 'Category deleted successfully' })
  } catch (err) {
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

// -----------------------------------------------------------
// Analytics
// -----------------------------------------------------------
router.get('/analytics', authMiddleware, requireAdmin, rateLimit, async (req, res) => {
  try {
    // Basic counts for dashboard
    const [{ count: movies }, [{ count: series }], [{ count: users }]] = await Promise.all([
      supabase.from('public.movies').select('*', { count: 'exact', head: true }),
      supabase.from('public.series').select('*', { count: 'exact', head: true }),
      supabase.from('public.users').select('*', { count: 'exact', head: true }),
    ])

    const [{ count: active_streams }] = await Promise.all([
      supabase.from('public.watch_history').select('*', { count: 'exact', head: true }).eq('completed', true)
    ])

    res.json({
      data: {
        movies: movies,
        series: series,
        users: users,
        active_streams: active_streams,
        generated_at: new Date().toISOString()
      }
    })
  } catch (err) {
    console.error('❌ GET /api/admin/analytics error:', err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
  }
})

module.exports = router
