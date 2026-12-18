/** Supabase server client. The service key stays server-only. */
const { createClient } = require('@supabase/supabase-js')

function createSupabase(config) {
  return createClient(config.supabaseUrl, config.supabaseSecretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

module.exports = { createSupabase }
