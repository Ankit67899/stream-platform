// URL validation rules ( §12 )
// - Must be valid URL using new URL()
// - Protocol must be https: only
// - Host must be on an allowlist
// - Reject credentials, relative, data:/file:/javascript: schemes

const ALLOWED_HOST_PATTERNS = [
  /^https:\/\/.+\.cloudflarestream\.com$/,
  /^https:\/\/.+\.r2\.dev$/,
  /^https:\/\/.+\.your-cdn\.com$/,
  /^https:\/\/test-streams\.mux\.dev/,
  /^https:\/\/storage\.googleapis\.com/,
]

function isValidUrl(urlString) {
  try {
    const url = new URL(urlString)

    // 1. Protocol must be https:
    if (url.protocol !== 'https:') {
      return { valid: false, reason: 'Protocol must be https:' }
    }

    // 2. Reject credentials in URL
    if (url.username || url.password) {
      return { valid: false, reason: 'Credentials in URL are not allowed' }
    }

    // 3. Reject relative URLs (no hostname)
    if (!url.hostname) {
      return { valid: false, reason: 'Invalid URL: missing hostname' }
    }

    // 4. Check host against allowlist
    const hostname = url.hostname.toLowerCase()
    const isAllowed = ALLOWED_HOST_PATTERNS.some(pattern => pattern.test(hostname))
    if (!isAllowed) {
      return { valid: false, reason: `Host ${hostname} is not on the allowed list` }
    }

    // 5. Reject data:/file:/javascript: schemes (handled by URL constructor, but double-check)
    if (url.protocol === 'data:' || url.protocol === 'file:' || url.protocol === 'javascript:') {
      return { valid: false, reason: `${url.protocol}: protocols are not allowed` }
    }

    return { valid: true }
  } catch (e) {
    return { valid: false, reason: 'Invalid URL format' }
  }
}

function getAllowedHostnames() {
  return ALLOWED_HOST_PATTERNS.map(p => {
    // Extract the pattern part for documentation/display
    const match = p.toString().match(/^\/(.+)\.\.\/$/)
    return match ? match[1] : p.toString()
  })
}

module.exports = { isValidUrl, getAllowedHostnames, ALLOWED_HOST_PATTERNS }
