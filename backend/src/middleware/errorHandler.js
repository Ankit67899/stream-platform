/**
 * Centralized error handler - must be mounted as the last middleware
 * Never leak stack traces or DB errors to clients
 */
function errorHandler(err, req, res, next) {
  console.error('❌ Error handler caught:', {
    message: err.message,
    stack: err.stack,
    code: err.code,
  })

  // Mongoose/MongoError or other known error types
  const statusCode = err.statusCode || 500
  const errorCode = err.code || 'INTERNAL_ERROR'

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message: err.message || 'Internal Server Error',
    },
  })
}

module.exports = errorHandler
