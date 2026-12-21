const express = require('express')
const router = express.Router()
const { paginate } = require('../config/database')
const { isValidUrl } = require('../utils/urlValidation')
const { supabase } = require('../config/supabase')

// Helper to extract page and limit from query
function getPaginationParams(req) {
  const page = parseInt(req.query.page) || 1
  const limit = Math.min(parseInt(req.query.limit) || 20, 50) // max 50
  return { page, limit }
}

// -----------------------------------------------------------
// GET /api/movies — Published movies with filters
// -----------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const { page, limit } = getPaginationParams(req)
    const { genre, year, sort } = req.query

    let query = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM public.movies
      WHERE is_published = true
    `
    const params = []

    if (genre) {
      query += ` AND genre ILIKE $${params.length + 1}`
      params.push(genre)
    }

    if (year) {
      query += ` AND release_year = $${params.length + 1}`
      params.push(parseInt(year))
    }

    if (sort === 'latest') {
      query += ` ORDER BY release_year DESC, created_at DESC`
    } else if (sort === 'oldest') {
      query += ` ORDER BY release_year ASC, created_at ASC`
    } else {
      query += ` ORDER BY created_at DESC`
    }

    query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`
    params.push(limit, (page - 1) * limit)

    const { data, error } = await supabase.query(query, params)

    if (error) {
      console.error('❌ Error fetching movies:', error)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch movies'
        }
      })
    }

    const paginated = paginate(data, page, limit)

    res.json({
      data: paginated.data,
      meta: paginated.meta,
      filters: { genre, year, sort }
    })
  } catch (err) {
    console.error('❌ GET /api/movies error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

// -----------------------------------------------------------
// GET /api/movies/:slug — Movie detail with video_sources & subtitles
// -----------------------------------------------------------
router.get('/:slug', async (req, res) => {
  try {
    const { slug } = req.params

    const movieQuery = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM public.movies
      WHERE slug = $1 AND is_published = true
    `

    const { data: movie, error: movieError } = await supabase.query(movieQuery, [slug])

    if (movieError || !movie) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Movie not found or not published'
        }
      })
    }

    // Fetch video sources for this movie
    const sourcesQuery = `
      SELECT id, quality, format, video_url, is_downloadable, language, created_at
      FROM public.video_sources
      WHERE content_type = 'movie' AND content_id = $1
    `

    const { data: sources, error: sourcesError } = await supabase.query(sourcesQuery, [movie.id])

    if (sourcesError) {
      console.error('❌ Error fetching video sources:', sourcesError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch video sources'
        }
      })
    }

    // Fetch subtitles for this movie
    const subsQuery = `
      SELECT id, language, label, format, url, created_at
      FROM public.subtitles
      WHERE content_type = 'movie' AND content_id = $1
    `

    const { data: subtitles, error: subsError } = await supabase.query(subsQuery, [movie.id])

    if (subsError) {
      console.error('❌ Error fetching subtitles:', subsError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch subtitles'
        }
      })
    }

    res.json({
      data: {
        ...movie,
        video_sources: sources,
        subtitles: subtitles
      }
    })
  } catch (err) {
    console.error('❌ GET /api/movies/:slug error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

// -----------------------------------------------------------
// GET /api/series — Published series with filters
// -----------------------------------------------------------
router.get('/series', async (req, res) => {
  try {
    const { page, limit } = getPaginationParams(req)
    const { genre, sort } = req.query

    let query = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM public.series
      WHERE is_published = true
    `
    const params = []

    if (genre) {
      query += ` AND genre ILIKE $${params.length + 1}`
      params.push(genre)
    }

    if (sort === 'latest') {
      query += ` ORDER BY release_year DESC, created_at DESC`
    } else {
      query += ` ORDER BY created_at DESC`
    }

    query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`
    params.push(limit, (page - 1) * limit)

    const { data, error } = await supabase.query(query, params)

    if (error) {
      console.error('❌ Error fetching series:', error)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch series'
        }
      })
    }

    const paginated = paginate(data, page, limit)

    res.json({
      data: paginated.data,
      meta: paginated.meta,
      filters: { genre, sort }
    })
  } catch (err) {
    console.error('❌ GET /api/series error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

// -----------------------------------------------------------
// GET /api/series/:slug — Series detail with seasons + episodes
// -----------------------------------------------------------
router.get('/series/:slug', async (req, res) => {
  try {
    const { slug } = req.params

    const seriesQuery = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM public.series
      WHERE slug = $1 AND is_published = true
    `

    const { data: series, error: seriesError } = await supabase.query(seriesQuery, [slug])

    if (seriesError || !series) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Series not found or not published'
        }
      })
    }

    // Fetch seasons for this series
    const seasonsQuery = `
      SELECT id, season_number, title, poster_url, is_published, created_at
      FROM public.seasons
      WHERE series_id = $1
      ORDER BY season_number ASC
    `

    const { data: seasons, error: seasonsError } = await supabase.query(seasonsQuery, [series.id])

    if (seasonsError) {
      console.error('❌ Error fetching seasons:', seasonsError)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch seasons'
        }
      })
    }

    // Fetch episodes for each season
    const seasonsWithEpisodes = seasons.map(season => {
      const episodeQuery = `
        SELECT id, episode_number, title, description, duration_minutes,
               thumbnail_url, is_published, created_at
        FROM public.episodes
        WHERE season_id = $1
        ORDER BY episode_number ASC
      `

      const { data: episodes, error: episodeError } = supabase.query(episodeQuery, [season.id])

      if (episodeError) {
        console.error('❌ Error fetching episodes for season:', episodeError)
        return { ...season, episodes: [] }
      }

      return { ...season, episodes }
    })

    res.json({
      data: {
        ...series,
        seasons: seasonsWithEpisodes
      }
    })
  } catch (err) {
    console.error('❌ GET /api/series/:slug error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

// -----------------------------------------------------------
// GET /api/categories — List categories
// -----------------------------------------------------------
router.get('/categories', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('public.categories')
      .select('*')

    if (error) {
      console.error('❌ Error fetching categories:', error)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to fetch categories'
        }
      })
    }

    res.json({
      data
    })
  } catch (err) {
    console.error('❌ GET /api/categories error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

// -----------------------------------------------------------
// GET /api/latest — Latest releases (movies + series)
// -----------------------------------------------------------
router.get('/latest', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 8

    // Get latest movies
    const moviesQuery = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM public.movies
      WHERE is_published = true
      ORDER BY created_at DESC
      LIMIT $1
    `

    // Get latest series
    const seriesQuery = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM public.series
      WHERE is_published = true
      ORDER BY created_at DESC
      LIMIT $1
    `

    const [{ data: latestMovies }, { data: latestSeries }] = await Promise.all([
      supabase.query(moviesQuery, [limit]),
      supabase.query(seriesQuery, [limit]),
    ])

    res.json({
      data: {
        movies: latestMovies,
        series: latestSeries
      }
    })
  } catch (err) {
    console.error('❌ GET /api/latest error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

// -----------------------------------------------------------
// GET /api/search — Search titles/descriptions/genres
// -----------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const { page, limit } = getPaginationParams(req)
    const { q, type } = req.query

    if (!q) {
      return res.status(400).json({
        error: {
          code: 'MISSING_QUERY',
          message: 'Search query parameter "q" is required'
        }
      })
    }

    let query = `
      SELECT id, title, slug, description, release_year, genre,
             poster_url, thumbnail_url, is_published, created_at
      FROM (
        SELECT id, title, slug, description, release_year, genre,
               poster_url, thumbnail_url, is_published, created_at
        FROM public.movies
        WHERE is_published = true AND (title ILIKE $1 OR description ILIKE $1 OR genre ILIKE $1)

        UNION ALL

        SELECT id, title, slug, description, release_year, genre,
               poster_url, thumbnail_url, is_published, created_at
        FROM public.series
        WHERE is_published = true AND (title ILIKE $1 OR description ILIKE $1 OR genre ILIKE $1)
      ) AS combined_results
    `

    const searchTerm = `%${q}%`
    const params = [searchTerm]

    // Add type filter if specified
    if (type && type !== 'all') {
      query = query.replace('UNION ALL', 'WHERE content_type = $2')
      params.push(type)
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`
    params.push(limit, (page - 1) * limit)

    const { data, error } = await supabase.query(query, params)

    if (error) {
      console.error('❌ Error searching:', error)
      return res.status(500).json({
        error: {
          code: 'DB_ERROR',
          message: 'Failed to search'
        }
      })
    }

    res.json({
      data,
      meta: { page, limit, total: data.length },
      query: q,
      type
    })
  } catch (err) {
    console.error('❌ GET /api/search error:', err)
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error'
      }
    })
  }
})

module.exports = router
