/** PostgreSQL-backed helper for migrations and security tables. */
const { Client } = require('pg')
const { createPgSsl } = require('./pgSsl.js')

function createDb(config) {
  async function withClient(fn) {
    if (!config.databaseUrl) throw new Error('SUPABASE_DB_URL is required for persistent security state')
    const client = new Client({
      connectionString: config.databaseUrl,
      ssl: createPgSsl(config),
    })
    await client.connect()
    try {
      return await fn(client)
    } finally {
      await client.end()
    }
  }

  return { withClient }
}

module.exports = { createDb }
