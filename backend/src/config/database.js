const { Pool } = require('pg')
require('dotenv').config()

// Supabase passwords often contain URL-reserved characters (+, ?, /, @, ...).
// Rebuild the connection string with an encoded password so pg can parse it.
function buildConnectionString(raw) {
  if (!raw) return raw
  try {
    return new URL(raw).toString()
  } catch (_) {
    const match = raw.match(/^(postgres(?:ql)?):\/\/([^:]+):(.+)@(.+)$/)
    if (!match) return raw
    const [, scheme, user, password, host] = match
    return `${scheme}://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}`
  }
}

const pool = new Pool({
  connectionString: buildConnectionString(process.env.DATABASE_URL),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: 8000,
})

// Routes call query(sql, params) and expect { rows / data, error, rowCount }.
// Wrap pg so both shapes work without touching every route.
async function query(text, params) {
  try {
    const result = await pool.query(text, params)
    return { data: result.rows, rows: result.rows, rowCount: result.rowCount, error: null }
  } catch (error) {
    return { data: null, rows: null, rowCount: 0, error }
  }
}

async function connectDB() {
  try {
    const result = await pool.query('SELECT NOW()')
    console.log('✅ Database connected:', result.rows[0].now)
  } catch (err) {
    // Direct Postgres credentials may be stale; Supabase REST still works with
    // the service-role key, so keep the API alive and report the degraded mode.
    console.warn('⚠️  Direct Postgres connection failed:', err.message)
    const url = process.env.SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
    if (!url || !key) throw err
    const res = await fetch(`${url}/rest/v1/`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    if (!res.ok) throw err
    console.log('✅ Supabase REST API connected (SQL queries unavailable)')
  }
}

function paginate(results, page, limit) {
  const start = (page - 1) * limit
  const end = start + limit
  return {
    data: results.slice(start, end),
    meta: {
      page,
      limit,
      total: results.length,
      totalPages: Math.ceil(results.length / limit),
    },
  }
}

module.exports = connectDB
module.exports.connectDB = connectDB
module.exports.query = query
module.exports.getClient = () => pool.connect()
module.exports.paginate = paginate
