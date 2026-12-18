/** Supabase clients. Service key is server-only; never expose it to the browser. */
const { createClient } = require('@supabase/supabase-js')

function createSupabase(config) {
  return createClient(config.supabaseUrl, config.supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  })
}

module.exports = { createSupabase }
