/**
 * PostgreSQL access for both runtimes.
 *
 * - Local Node development: one pooled client against SUPABASE_DB_URL, with the
 *   Supabase CA copied into the repository and strict certificate checks.
 * - Cloudflare Workers: the HYPERDRIVE binding supplies connectionString (and
 *   optionally a CA file). TLS is never disabled. The Hyperdrive leg to
 *   PostgreSQL uses the official Supabase CA at the edge, and the driver keeps
 *   `ssl: true` so certificates are still verified on the Worker leg.
 */
const { Pool } = require('pg')

const POOL_OPTIONS = {
  max: 5,
  idleTimeoutMillis: 5_000,
  connectionTimeoutMillis: 10_000,
}

function isCloudflareRuntime() {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers'
}

function createPoolDb(getPoolOptions) {
  let pool = null

  function getPool() {
    if (!pool) {
      const options = getPoolOptions()
      pool = new Pool({ ...POOL_OPTIONS, ...options })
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

function createDb(config) {
  return createPoolDb(() => {
    if (!config.databaseUrl) throw new Error('SUPABASE_DB_URL is required for persistent security state')
    // Required lazily: pgSsl reads certificates from disk and uses __dirname,
    // neither of which exists on the Workers runtime.
    const { createPgSsl } = require('./pgSsl.js')
    return { connectionString: config.databaseUrl, ssl: createPgSsl(config) }
  })
}

/**
 * @param {{ connectionString: string, ssl?: boolean|object }} hyperdrive
 *   The Cloudflare binding env.HYPERDRIVE. Connection pooling is handled by
 *   Hyperdrive itself, so the Worker keeps its own client small.
 * @param {{ dbCaCertPath?: string }} [config]
 *   Optional override. Without it the driver verifies against the platform
 *   root store (rejectUnauthorized stays true because ssl: true is set).
 */
function createHyperdriveDb(hyperdrive, config = {}) {
  return createPoolDb(() => {
    if (!hyperdrive?.connectionString) {
      throw new Error('HYPERDRIVE binding is not configured for PostgreSQL access')
    }
    const ssl = config.dbCaCertPath ? require('./pgSsl.js').createPgSsl(config) : true
    return { connectionString: hyperdrive.connectionString, ssl }
  })
}

module.exports = { createDb, createHyperdriveDb, isCloudflareRuntime, POOL_OPTIONS }
