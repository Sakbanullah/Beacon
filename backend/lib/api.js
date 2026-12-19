/**
 * Shared request pipeline for every runtime.
 *
 * Input is the runtime-neutral request shape from lib/httpRequest.js, output is
 * a fetch-style Response. The Node server and the Cloudflare Worker both call
 * this, so security headers, CORS, auth, CSRF, rate limits and route dispatch
 * exist exactly once.
 */
const { randomUUID } = require('node:crypto')
const { sendJson, sendError } = require('./http.js')
const { createResponseCollector } = require('./responseCollector.js')
const { cors } = require('../middleware/cors.js')
const { requireAuth } = require('../middleware/auth.js')
const { requireCsrf } = require('../middleware/csrf.js')
const { handleAuth } = require('../routes/auth.js')
const { handleBugs } = require('../routes/bugs.js')
const { handleAgentBugs } = require('../routes/agentBugs.js')
const { createBugRepository } = require('./bugRepository.js')
const { rateLimit } = require('./rateLimit.js')
const { sessionStore } = require('./sessions.js')

function createApi(deps) {
  const { config, supabase } = deps
  // Health answers before any database work, so a missing binding must not
  // break it. Every other route either needs the DB or fails closed on null.
  const db = deps.db ?? null
  const bugs = deps.bugs ?? (db ? createBugRepository(db) : null)
  const sessions = deps.sessions ?? (db ? sessionStore(db) : null)
  const requireSession = requireAuth(sessions)
  const applyCors = cors(config)

  function securityHeaders(request, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    if (config.env === 'production' && request.isHttps) {
      res.setHeader('Strict-Transport-Security', `max-age=${config.hstsMaxAgeSeconds}; includeSubDomains`)
    }
  }

  async function handle(request) {
    const res = createResponseCollector()
    const requestId = request.headers['x-request-id'] || randomUUID()
    res.setHeader('X-Request-Id', requestId)
    securityHeaders(request, res)

    if (!applyCors(request, res)) return res.toResponse()

    const { pathname } = new URL(request.url, 'http://localhost')
    const ip = request.ip

    const isAgent = pathname.startsWith('/api/agent/')
    const isLogin = pathname === '/api/auth/login' && request.method === 'POST'
    const isHealth = pathname === '/api/health' && request.method === 'GET'
    const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)

    let session = null
    if (!isAgent && !isLogin && !isHealth) {
      if (!sessions) {
        sendError(res, 500, 'internal', 'Database is not configured.', { requestId })
        return res.toResponse()
      }
      session = await requireSession(request, res, { requestId })
      if (!session) return res.toResponse()
    }
    if (mutating && !isAgent && !isLogin && !isHealth && !requireCsrf(request, res, requestId, session, session?.csrfHash)) {
      return res.toResponse()
    }

    try {
      if (isLogin && !(await rateLimit(db, `login:${ip}`, config.loginRateLimit))) {
        sendError(res, 429, 'rate_limited', 'Too many login attempts.', { requestId })
        return res.toResponse()
      }
      if (isAgent && !(await rateLimit(db, `agent:${ip}`, config.agentRateLimit))) {
        sendError(res, 429, 'rate_limited', 'Too many agent reports.', { requestId })
        return res.toResponse()
      }

      const ctx = { req: request, res, pathname, config, supabase, db, bugs, sessions, session, requestId }

      if (isHealth) {
        sendJson(res, 200, { status: 'ok', service: 'beacon-api' })
        return res.toResponse()
      }
      if (pathname.startsWith('/api/auth/')) {
        await handleAuth(request, res, ctx)
        return res.toResponse()
      }
      if (pathname.startsWith('/api/agent/bugs')) {
        await handleAgentBugs(request, res, ctx)
        return res.toResponse()
      }
      if (pathname.startsWith('/api/bugs')) {
        await handleBugs(request, res, ctx)
        return res.toResponse()
      }
      sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
      return res.toResponse()
    } catch (error) {
      const status = error?.status === 413 ? 413 : error?.status === 400 ? 400 : error?.status === 429 ? 429 : 500
      const code = error?.code ?? (status === 500 ? 'internal' : status === 429 ? 'rate_limited' : 'bad_request')
      const message = status === 500 ? 'Internal server error.' : error.message
      console.error(JSON.stringify({ level: 'error', requestId, method: request.method, path: pathname, message: error?.message }))
      sendError(res, status, code, message, { requestId })
      return res.toResponse()
    }
  }

  return { handle, bugs, sessions }
}

module.exports = { createApi }
