const http = require('node:http')
const { randomUUID } = require('node:crypto')
const { loadConfig } = require('./config/config.js')
const { createSupabase } = require('./lib/supabase.js')
const { sendJson, sendError } = require('./lib/http.js')
const { cors } = require('./middleware/cors.js')
const { requireAuth } = require('./middleware/auth.js')
const { requireCsrf } = require('./middleware/csrf.js')
const { handleAuth } = require('./routes/auth.js')
const { handleBugs } = require('./routes/bugs.js')
const { handleAgentBugs } = require('./routes/agentBugs.js')
const { createDb } = require('./lib/db.js')
const { createBugRepository } = require('./lib/bugRepository.js')
const { rateLimit } = require('./lib/rateLimit.js')
const { sessionStore } = require('./lib/sessions.js')
const { clientIp, isHttps } = require('./lib/clientIp.js')

function createServer(deps = {}) {
  const config = deps.config ?? loadConfig()
  const supabase = deps.supabase ?? createSupabase(config)
  const db = deps.db ?? createDb(config)
  const bugs = deps.bugs ?? createBugRepository(db)
  const sessions = deps.sessions ?? sessionStore(db)
  const requireSession = requireAuth(sessions)
  const applyCors = cors(config)
  const ownedDb = !deps.db && typeof db.end === 'function' ? db : null

  function securityHeaders(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    if (config.env === 'production' && isHttps(req, config)) {
      res.setHeader('Strict-Transport-Security', `max-age=${config.hstsMaxAgeSeconds}; includeSubDomains`)
    }
  }

  const server = http.createServer(async (req, res) => {
    const requestId = req.headers['x-request-id'] || randomUUID()
    res.setHeader('X-Request-Id', requestId)
    securityHeaders(req, res)

    if (!applyCors(req, res)) return

    const { pathname } = new URL(req.url, 'http://localhost')
    const ip = clientIp(req, config)

    const isAgent = pathname.startsWith('/api/agent/')
    const isLogin = pathname === '/api/auth/login' && req.method === 'POST'
    const isHealth = pathname === '/api/health' && req.method === 'GET'
    const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)

    let session = null
    if (!isAgent && !isLogin && !isHealth) {
      session = await requireSession(req, res, { requestId })
      if (!session) return
    }
    if (mutating && !isAgent && !isLogin && !isHealth && !requireCsrf(req, res, requestId, session, session?.csrfHash)) return

    try {
      if (isLogin && !(await rateLimit(db, `login:${ip}`, config.loginRateLimit))) {
        return sendError(res, 429, 'rate_limited', 'Too many login attempts.', { requestId })
      }
      if (isAgent && !(await rateLimit(db, `agent:${ip}`, config.agentRateLimit))) {
        return sendError(res, 429, 'rate_limited', 'Too many agent reports.', { requestId })
      }

      const ctx = { req, res, pathname, config, supabase, db, bugs, sessions, session, requestId }

      if (isHealth) {
        return sendJson(res, 200, { status: 'ok', service: 'beacon-api' })
      }
      if (pathname.startsWith('/api/auth/')) {
        return await handleAuth(req, res, ctx)
      }
      if (pathname.startsWith('/api/agent/bugs')) {
        return await handleAgentBugs(req, res, ctx)
      }
      if (pathname.startsWith('/api/bugs')) {
        return await handleBugs(req, res, ctx)
      }
      return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
    } catch (error) {
      const status = error?.status === 413 ? 413 : error?.status === 400 ? 400 : error?.status === 429 ? 429 : 500
      const code = error?.code ?? (status === 500 ? 'internal' : status === 429 ? 'rate_limited' : 'bad_request')
      const message = status === 500 ? 'Internal server error.' : error.message
      console.error(JSON.stringify({ level: 'error', requestId, method: req.method, path: pathname, message: error?.message }))
      return sendError(res, status, code, message, { requestId })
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
      const db = ownedDb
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
