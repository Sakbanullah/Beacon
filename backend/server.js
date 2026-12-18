/** Minimal Beacon API server. Fase 1: health, auth, bugs, agent bugs. */
const http = require('node:http')
const { randomUUID } = require('node:crypto')
const { loadConfig } = require('./config/config.js')
const { createSupabase } = require('./lib/supabase.js')
const { sendJson, sendError } = require('./lib/http.js')
const { cors } = require('./middleware/cors.js')
const { requireCsrf } = require('./middleware/csrf.js')
const { handleAuth } = require('./routes/auth.js')
const { handleBugs } = require('./routes/bugs.js')
const { handleAgentBugs } = require('./routes/agentBugs.js')
const { rateLimit } = require('./lib/rateLimit.js')

const config = loadConfig()
const supabase = createSupabase(config)
const applyCors = cors(config)

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Cache-Control', 'no-store')
}

const server = http.createServer(async (req, res) => {
  const requestId = req.headers['x-request-id'] || randomUUID()
  res.setHeader('X-Request-Id', requestId)
  securityHeaders(res)

  if (!applyCors(req, res)) return

  const { pathname } = new URL(req.url, 'http://localhost')

  const isAgent = pathname.startsWith('/api/agent/')
  const isLogin = pathname === '/api/auth/login' && req.method === 'POST'
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)

  if (mutating && !isAgent && !isLogin && !requireCsrf(req, res, requestId)) return
  if (isLogin && !rateLimit(`login:${req.socket.remoteAddress}`, { limit: 5, windowMs: 5 * 60_000 })) {
    return sendError(res, 429, 'rate_limited', 'Too many login attempts.', { requestId })
  }
  if (isAgent && !rateLimit(`agent:${req.socket.remoteAddress}`, { limit: 20, windowMs: 60_000 })) {
    return sendError(res, 429, 'rate_limited', 'Too many agent reports.', { requestId })
  }

  const ctx = { req, res, pathname, config, supabase, requestId }

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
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
    const status = error?.status ?? 500
    const code = error?.code ?? 'internal'
    console.error(JSON.stringify({ level: 'error', requestId, method: req.method, path: pathname, message: error?.message }))
    return sendError(res, status, code, status === 500 ? 'Internal server error.' : error.message, { requestId })
  }
})

server.listen(config.port, () => {
  console.log(JSON.stringify({ level: 'info', message: 'Beacon API listening', port: config.port, env: config.env }))
})
