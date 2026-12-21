/** Owner authentication via Supabase Auth, with cookie session + CSRF header. */
const { sendJson, sendError, readJson, parseCookies } = require('../lib/http.js')
const { generateSecret } = require('../lib/tokens.js')

function cookieAttributes(config, { httpOnly, maxAge }) {
  const parts = [`Path=/`]
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`)
  parts.push(`SameSite=${config.cookieSameSite}`)
  if (config.cookieSecure) parts.push('Secure')
  if (httpOnly) parts.push('HttpOnly')
  if (config.cookieDomain) parts.push(`Domain=${config.cookieDomain}`)
  return parts.join('; ')
}

function serializeCookie(res, name, value, config, { httpOnly, maxAge }) {
  const previous = res.getHeader('Set-Cookie') ?? []
  const attributes = cookieAttributes(config, { httpOnly, maxAge })
  res.setHeader('Set-Cookie', [...previous, `${name}=${encodeURIComponent(value)}; ${attributes}`])
}

function setCookie(res, name, value, maxAge, config) {
  serializeCookie(res, name, value, config, { httpOnly: name === 'beacon_session', maxAge })
}

function clearCookie(res, name, config) {
  serializeCookie(res, name, '', config, { httpOnly: name === 'beacon_session', maxAge: 0 })
}

async function handleAuth(req, res, { pathname, config, requestId, supabase, sessions, session }) {
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await readJson(req, config.bodyLimitBytes)
    if (!body.password) {
      return sendError(res, 422, 'validation_failed', 'Password is required.', {
        fieldErrors: { password: 'Password is required.' },
        requestId,
      })
    }
    const email = config.ownerEmail
    if (!email) {
      return sendError(res, 401, 'unauthenticated', 'Invalid credentials.', { requestId })
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password: body.password })
    if (error) return sendError(res, 401, 'unauthenticated', 'Invalid credentials.', { requestId })

    const csrfToken = generateSecret(32)
    const remember = body.remember === true
    const ttlMs = remember ? config.rememberSessionTtlMs : config.sessionTtlMs
    // "Remember me" keeps a persistent cookie; otherwise the cookie dies with the browser.
    const maxAge = remember ? Math.floor(ttlMs / 1000) : undefined
    const sessionToken = await sessions.createSession({
      csrfToken,
      ttlMs,
      email,
      source: 'owner',
    })
    setCookie(res, 'beacon_session', sessionToken, maxAge, config)
    setCookie(res, 'beacon_csrf', csrfToken, maxAge, config)
    return sendJson(res, 200, {
      authenticated: true,
      csrfToken,
      expiresAt: new Date(Date.now() + ttlMs).toISOString(),
    })
  }

  if (pathname === '/api/auth/me' && req.method === 'GET') {
    if (!session) {
      return sendError(res, 401, 'unauthenticated', 'Authentication required.', { requestId })
    }
    const cookies = parseCookies(req)
    return sendJson(res, 200, {
      authenticated: true,
      csrfToken: cookies.beacon_csrf ?? null,
      expiresAt: session.expiresAt.toISOString(),
    })
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    const cookies = parseCookies(req)
    await sessions.deleteSession(cookies.beacon_session)
    clearCookie(res, 'beacon_session', config)
    clearCookie(res, 'beacon_csrf', config)
    res.writeHead(204)
    return res.end()
  }

  return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
}

module.exports = { handleAuth, cookieAttributes, serializeCookie }
