/** Owner authentication via Supabase Auth, with cookie session + CSRF header. */
const { randomBytes } = require('node:crypto')
const { sendJson, sendError, readJson, safeEqual, parseCookies } = require('../lib/http.js')
const { createSession, getSession, deleteSession } = require('../lib/sessions.js')

const BASE_COOKIE = 'Path=/; Secure; SameSite=None; HttpOnly'
const CSRF_COOKIE = 'Path=/; Secure; SameSite=None'

function setCookie(res, name, value, maxAge) {
  const previous = res.getHeader('Set-Cookie') ?? []
  const cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; ${name === 'beacon_session' ? BASE_COOKIE : CSRF_COOKIE}`
  res.setHeader('Set-Cookie', [...previous, cookie])
}

function clearCookie(res, name) {
  const previous = res.getHeader('Set-Cookie') ?? []
  res.setHeader('Set-Cookie', [...previous, `${name}=; Max-Age=0; Path=/; Secure; SameSite=None`])
}

function createCsrf() {
  return randomBytes(32).toString('hex')
}

async function handleAuth(req, res, { pathname, config, requestId, supabase }) {
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await readJson(req, config.bodyLimitBytes)
    if (!body.password && !config.ownerEmail) {
      return sendError(res, 422, 'validation_failed', 'Password is required.', {
        fieldErrors: { password: 'Password is required.' },
        requestId,
      })
    }
    const email = config.ownerEmail
    const password = body.password
    if (!email || !password) {
      return sendError(res, 401, 'unauthenticated', 'Invalid credentials.', { requestId })
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return sendError(res, 401, 'unauthenticated', 'Invalid credentials.', { requestId })
    const csrfToken = createCsrf()
    const maxAge = Math.floor(config.sessionTtlMs / 1000)
    const sessionToken = createSession({ csrfToken, ttlMs: config.sessionTtlMs, email, source: 'owner' })
    setCookie(res, 'beacon_session', sessionToken, maxAge)
    setCookie(res, 'beacon_csrf', csrfToken, maxAge)
    return sendJson(res, 200, { csrfToken, expiresAt: new Date(Date.now() + config.sessionTtlMs).toISOString() })
  }

  if (pathname === '/api/auth/me' && req.method === 'GET') {
    const cookies = parseCookies(req)
    const session = getSession(cookies.beacon_session)
    if (!session || !safeEqual(cookies.beacon_csrf, session.csrfToken)) {
      return sendError(res, 401, 'unauthenticated', 'Authentication required.', { requestId })
    }
    return sendJson(res, 200, {
      authenticated: true,
      csrfToken: session.csrfToken,
      expiresAt: new Date(session.expiresAt).toISOString(),
    })
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    const cookies = parseCookies(req)
    deleteSession(cookies.beacon_session)
    clearCookie(res, 'beacon_session')
    clearCookie(res, 'beacon_csrf')
    res.writeHead(204)
    return res.end()
  }

  return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
}

module.exports = { handleAuth, createCsrf, setCookie, clearCookie }
