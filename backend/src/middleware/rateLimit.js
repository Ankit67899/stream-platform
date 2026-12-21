const rateLimit = require('express-rate-limit')

/**
 * Rate limiter configurations for different endpoint categories
 */
const limiter = {
  // General API rate limiter
  general: rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests from this IP, please try again after 15 minutes'
      }
    },
    standardHeaders: true, // Return rate limit info in `X-RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-Remaining` header
  }),

  // Auth endpoints - stricter
  auth: rateLimit({
    windowMs: 10 * 60 * 1000, // 10 minutes
    max: 20, // limit each IP to 20 auth attempts per windowMs
    message: {
      error: {
        code: 'AUTH_RATE_LIMIT',
        message: 'Too many authentication attempts, please try again after 10 minutes'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  }),

  // Streaming endpoints - moderate
  streaming: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // limit each IP to 30 streaming requests per minute
    message: {
      error: {
        code: 'STREAM_RATE_LIMIT',
        message: 'Too many streaming requests, please try again after a minute'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  }),

  // Download endpoints - stricter
  download: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // limit each IP to 10 download requests per minute
    message: {
      error: {
        code: 'DOWNLOAD_RATE_LIMIT',
        message: 'Too many download requests, please try again after a minute'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  }),

  // Admin endpoints - stricter
  admin: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 20, // limit each IP to 20 admin requests per minute
    message: {
      error: {
        code: 'ADMIN_RATE_LIMIT',
        message: 'Too many admin requests, please try again after a minute'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  }),
}

module.exports = limiter
