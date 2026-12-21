const express = require('express')
const helmet = require('helmet')
const cors = require('cors')
const rateLimit = require('./middleware/rateLimit')
const errorHandler = require('./middleware/errorHandler')
const authMiddleware = require('./middleware/auth')
const requireAdmin = require('./middleware/requireAdmin')
const connectDB = require('./config/database')

const authRoutes = require('./routes/auth')
const catalogRoutes = require('./routes/catalog')
const streamingRoutes = require('./routes/streaming')
const downloadRoutes = require('./routes/download')
const watchlistRoutes = require('./routes/watchlist')
const historyRoutes = require('./routes/history')
const adminRoutes = require('./routes/admin')

const app = express()

// ============================================================
// Middleware setup
// ============================================================

// Security headers
app.use(helmet())

// CORS - permissive for dev, scoped for production
const corsOptions = {
  origin: process.env.FRONTEND_ORIGIN,
  credentials: true,
  optionsSuccessStatus: 200
}
app.use(cors(corsOptions))

// Body parsers
app.use(express.json({ limit: '10kb' }))
app.use(express.urlencoded({ extended: true, limit: '10kb' }))

// HTTP request logger
app.use(require('morgan')('combined'))

// Rate limiting - apply general limiter to all routes first
app.use(rateLimit.general)

// ============================================================
// API Routes
// ============================================================

// Health check (no auth)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Auth routes (public)
app.use('/api/auth', authRoutes)

// Public catalog routes
app.use('/api/movies', catalogRoutes)
app.use('/api/series', catalogRoutes)
app.use('/api/categories', catalogRoutes)
app.use('/api/latest', catalogRoutes)
app.use('/api/search', catalogRoutes)

// Authenticated routes (Bearer token required)
app.use('/api/me', authMiddleware, require('./routes/me'))
app.use('/api/watchlist', authMiddleware, require('./routes/watchlist'))
app.use('/api/history', authMiddleware, require('./routes/history'))
app.use('/api/stream', authMiddleware, streamingRoutes)
app.use('/api/download', authMiddleware, downloadRoutes)

// Admin routes (Bearer + requireAdmin)
app.use('/api/admin', authMiddleware, requireAdmin, adminRoutes)

// ============================================================
// Error handler (must be last middleware)
// ============================================================
app.use(errorHandler)

// ============================================================
// Database connection and server start
// ============================================================
async function startServer() {
  try {
    await connectDB()
    console.log('✅ Database connected')

    const PORT = process.env.PORT || 4000
    app.listen(PORT, () => {
      console.log(`🚀 Streaming backend running on port ${PORT}`)
      console.log(`📍 Environment: ${process.env.NODE_ENV}`)
      console.log(`🔗 Frontend origin: ${process.env.FRONTEND_ORIGIN}`)
    })
  } catch (err) {
    console.error('❌ Failed to start server:', err)
    process.exit(1)
  }
}

startServer()
