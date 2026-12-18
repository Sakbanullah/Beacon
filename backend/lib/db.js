/** PostgreSQL-backed helper using one pooled Supabase Cloud client. */
const { Pool } = require('pg')
const { createPgSsl } = require('./pgSsl.js')

function createDb(config) {
  let pool = null

  function getPool() {
    if (!config.databaseUrl) throw new Error('SUPABASE_DB_URL is required for persistent security state')
    if (!pool) {
      pool = new Pool({
        connectionString: config.databaseUrl,
        ssl: createPgSsl(config),
        max: 5,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
        allowExitOnIdle: true,
      })
      pool.on('error', (error) => {
        console.error(JSON.stringify({ level: 'error', message: 'PostgreSQL idle client error.', detail: error?.message ?? 'unknown' }))
      })
    }
    return pool
  }

  async function withClient(fn) {
    const client = await getPool().connect()
    try {
      return await fn(client)
    } finally {
      client.release()
    }
  }

  async function end() {
    const active = pool
    pool = null
    if (active) await active.end()
  }

  return { withClient, end }
}

module.exports = { createDb }
