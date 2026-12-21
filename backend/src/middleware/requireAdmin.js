/**
 * RBAC guard: reject if user is not admin
 *
 * Must be used AFTER authMiddleware in the route chain.
 * Responds with 403 if user.role !== 'admin'
 */
function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') {
    next()
  } else {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN_ADMIN_ACCESS',
        message: 'Admin access required'
      }
    })
  }
}

module.exports = requireAdmin
