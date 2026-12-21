// Server-side Supabase client using service role key
// This has full access to the database and should never be sent to the client

const { createClient } = require('@supabase/supabase-js')

const config = require('../config/env')

// Create client with service role key for server-side operations
const supabase = createClient(
  config.supabaseUrl,
  config.supabaseServiceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

// Also create anon client for authenticated user lookups
const supabaseAnon = createClient(
  config.supabaseUrl,
  config.supabaseAnonKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

// Routes written against a pg-style interface call supabase.query(sql, params).
// Delegate those to the PostgreSQL pool shim while keeping the real client for
// .from()/.auth() calls.
const db = require('./database')
supabase.query = db.query

module.exports = { supabase, supabaseAnon }
