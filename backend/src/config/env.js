require('dotenv').config()

const config = {
  port: parseInt(process.env.PORT || '4000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  databaseUrl: process.env.DATABASE_URL,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID,
  cloudflareApiToken: process.env.CLOUDFLARE_API_TOKEN,
  cloudflareStreamSigningKey: process.env.CLOUDFLARE_STREAM_SIGNING_KEY,
  cloudflareStreamKeyId: process.env.CLOUDFLARE_STREAM_KEY_ID,
  cloudflareR2Bucket: process.env.CLOUDFLARE_R2_BUCKET,
  cloudflareR2PublicBaseUrl: process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL,
  adminEmails: process.env.ADMIN_EMAILS ? process.env.ADMIN_EMAILS.split(',').map(e => e.trim()).filter(e => e) : ['admin@example.com'],
  streamUrlTtlSeconds: parseInt(process.env.STREAM_URL_TTL_SECONDS || '14400'),
  downloadUrlTtlSeconds: parseInt(process.env.DOWNLOAD_URL_TTL_SECONDS || '300'),
}

function checkAdminAllowlist(email) {
  if (!email) return false
  return config.adminEmails.includes(email.toLowerCase())
}

module.exports = config
module.exports.config = config
module.exports.checkAdminAllowlist = checkAdminAllowlist

// Validate required env vars (config uses camelCase keys)
const required = [
  ['SUPABASE_URL', config.supabaseUrl],
  ['SUPABASE_ANON_KEY', config.supabaseAnonKey],
  ['SUPABASE_SERVICE_ROLE_KEY', config.supabaseServiceRoleKey],
  ['DATABASE_URL', config.databaseUrl],
]

const missing = required.filter(([name, value]) => !value).map(([name]) => name)
if (missing.length > 0) {
  console.error(`❌ Missing required env vars: ${missing.join(', ')}`)
  process.exit(1)
}

console.log(`✅ Environment config loaded (${config.nodeEnv})`)
