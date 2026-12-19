const http = require('node:http')
const { loadConfig } = require('./config/config.js')
const { createSupabase } = require('./lib/supabase.js')
const { createApi } = require('./lib/api.js')
const { createDb } = require('./lib/db.js')
const { nodeToHttpRequest } = require('./lib/httpRequest.js')

function createServer(deps = {}) {
  const config = deps.config ?? loadConfig()
  const supabase = deps.supabase ?? createSupabase(config)
  const db = deps.db ?? createDb(config)
  const api = createApi({ config, supabase, db, bugs: deps.bugs, sessions: deps.sessions })
  const ownedDb = !deps.db && typeof db.end === 'function' ? db : null

  const server = http.createServer(async (rawReq, rawRes) => {
    try {
      const request = await nodeToHttpRequest(rawReq, config)
      const response = await api.handle(request)
      // copyHeaders preserves repeated values (two Set-Cookie headers) which
      // Object.fromEntries would collapse into one.
      const flat = {}
      response.headers.forEach((value, key) => {
        if (key !== 'set-cookie') flat[key] = value
      })
      const cookies = response.headers.getSetCookie?.() ?? []
      if (cookies.length) flat['Set-Cookie'] = cookies
      rawRes.writeHead(response.status, flat)
      rawRes.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined)
    } catch (error) {
      if (!rawRes.headersSent) rawRes.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
      rawRes.end(JSON.stringify({ error: { code: 'internal', message: 'Internal server error.' } }))
    }
  })
  server.beaconDb = ownedDb
  return server
}

module.exports = { createServer }

if (require.main === module) {
  const config = loadConfig()
  const server = createServer({ config })
  let closing = false
  const shutdown = async (signal) => {
    if (closing) return
    closing = true
    void signal
    server.close(async () => {
      const db = server.beaconDb
      if (db && typeof db.end === 'function') await db.end()
      process.exit(0)
    })
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  server.listen(config.port, () => {
    console.log(JSON.stringify({ level: 'info', message: 'Beacon API listening', port: config.port, env: config.env }))
  })
}
