const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const { createServer } = require('../server.js')

function baseConfig(overrides = {}) {
  return {
    env: 'development',
    port: 0,
    allowedOrigins: [],
    bodyLimitBytes: 32 * 1024,
    sessionTtlMs: 60_000,
    rememberSessionTtlMs: 604_800_000,
    cookieSameSite: 'Lax',
    cookieSecure: true,
    cookieDomain: '',
    trustedProxies: [],
    hstsMaxAgeSeconds: 31536000,
    loginRateLimit: { limit: 5, windowMs: 300_000 },
    agentRateLimit: { limit: 20, windowMs: 60_000 },
    ...overrides,
  }
}

function query(port, path, { method = 'GET', headers = {}, body, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          ...headers,
          ...(cookie ? { Cookie: cookie } : null),
          ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : null),
        },
      },
      (res) => {
        let raw = ''
        res.on('data', (chunk) => { raw += chunk })
        res.on('end', () => {
          let json = null
          try { json = JSON.parse(raw) } catch {}
          resolve({ status: res.statusCode, headers: res.headers, json })
        })
      },
    )
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))
}

function close(server) {
  return new Promise((resolve) => server.close(resolve))
}

test('login failure returns 401 without creating cookies', async () => {
  const sets = []
  const sessions = { createSession: async () => { sets.push('session'); return 'token' } }
  const server = createServer({
    config: baseConfig({ ownerEmail: 'owner@example.com' }),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: 1 }] }) }) },
    sessions,
    supabase: { auth: { signInWithPassword: async () => ({ error: new Error('bad password') }) } },
  })
  const port = await listen(server)
  try {
    const res = await query(port, '/api/auth/login', { method: 'POST', body: { password: 'wrong' } })
    assert.equal(res.status, 401)
    assert.equal(res.headers['set-cookie'], undefined)
    assert.equal(sets.length, 0)
  } finally {
    await close(server)
  }
})

test('login success sets HttpOnly session cookie and readable CSRF cookie', async () => {
  const server = createServer({
    config: baseConfig({ ownerEmail: 'owner@example.com' }),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: 1 }] }) }) },
    sessions: { createSession: async () => 'session-token' },
    supabase: { auth: { signInWithPassword: async () => ({ error: null }) } },
  })
  const port = await listen(server)
  try {
    const res = await query(port, '/api/auth/login', { method: 'POST', body: { password: 'correct' } })
    assert.equal(res.status, 200)
    const cookies = res.headers['set-cookie']
    assert.ok(cookies.some((value) => /^beacon_session=/.test(value) && /HttpOnly/.test(value)))
    assert.ok(cookies.some((value) => /^beacon_csrf=/.test(value) && !/HttpOnly/.test(value)))
  } finally {
    await close(server)
  }
})

test('login without remember sets a session cookie and login with remember keeps it for 7 days', async () => {
  let ttl = null
  const server = createServer({
    config: baseConfig({ ownerEmail: 'owner@example.com' }),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: 1 }] }) }) },
    sessions: { createSession: async ({ ttlMs }) => { ttl = ttlMs; return 'session-token' } },
    supabase: { auth: { signInWithPassword: async () => ({ error: null }) } },
  })
  const port = await listen(server)
  try {
    const plain = await query(port, '/api/auth/login', { method: 'POST', body: { password: 'correct' } })
    assert.equal(plain.status, 200)
    assert.ok(plain.headers['set-cookie'].every((value) => !/Max-Age=/.test(value)))
    assert.equal(ttl, 60_000)

    const remembered = await query(port, '/api/auth/login', {
      method: 'POST',
      body: { password: 'correct', remember: true },
    })
    assert.equal(remembered.status, 200)
    assert.ok(remembered.headers['set-cookie'].every((value) => /Max-Age=604800/.test(value)))
    assert.equal(ttl, 604_800_000)
  } finally {
    await close(server)
  }
})

test('unauthenticated bootstrap and protected mutation return 401', async () => {
  const server = createServer({
    config: baseConfig(),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: 1 }] }) }) },
    sessions: { getSession: async () => null },
    supabase: {},
  })
  const port = await listen(server)
  try {
    assert.equal((await query(port, '/api/auth/me')).status, 401)
    const mutation = await query(port, '/api/bugs', { method: 'POST', body: { project: 'Gawe', title: 'Test bug' } })
    assert.equal(mutation.status, 401)
  } finally {
    await close(server)
  }
})

test('logout revokes session and clears cookies', async () => {
  const revoked = []
  const expectedHash = 'a58806c745411a50a426fc29be96491986d7620cdbc6e0084c75f853bb7944a1'
  const session = { email: 'owner@example.com', csrfHash: expectedHash, expiresAt: new Date(Date.now() + 60_000) }
  const server = createServer({
    config: baseConfig(),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: 1 }] }) }) },
    sessions: {
      getSession: async () => session,
      getCsrfHash: async () => expectedHash,
      deleteSession: async (token) => { revoked.push(token); return true },
    },
    supabase: {},
  })
  const port = await listen(server)
  try {
    const res = await query(port, '/api/auth/logout', {
      method: 'POST',
      cookie: 'beacon_session=session-token; beacon_csrf=csrf-token',
      headers: { 'X-CSRF-Token': 'csrf-token' },
    })
    assert.equal(res.status, 204)
    assert.deepEqual(revoked, ['session-token'])
    const cookies = res.headers['set-cookie'] ?? []
    assert.ok(cookies.some((value) => /^beacon_session=;/.test(value)))
    assert.ok(cookies.some((value) => /^beacon_csrf=;/.test(value)))
  } finally {
    await close(server)
  }
})

test('CSRF rejects a valid session with missing token', async () => {
  const session = { email: 'owner@example.com', csrfHash: 'hash', expiresAt: new Date(Date.now() + 60_000) }
  const server = createServer({
    config: baseConfig(),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: 1 }] }) }) },
    sessions: { getSession: async () => session, getCsrfHash: async () => 'hash' },
    supabase: {},
  })
  const port = await listen(server)
  try {
    const res = await query(port, '/api/bugs', {
      method: 'POST',
      cookie: 'beacon_session=session-token; beacon_csrf=csrf-token',
      body: { project: 'Gawe', title: 'Test bug' },
    })
    assert.equal(res.status, 403)
    assert.equal(res.json.error.code, 'csrf_failed')
  } finally {
    await close(server)
  }
})

test('rate limit failure returns 429 and does not dispatch the handler', async () => {
  let logins = 0
  const server = createServer({
    config: baseConfig({ ownerEmail: 'owner@example.com', loginRateLimit: { limit: 1, windowMs: 60_000 } }),
    db: { withClient: async (fn) => fn({ query: async () => ({ rows: [{ hits: ++logins }] }) }) },
    sessions: { createSession: async () => 'token' },
    supabase: { auth: { signInWithPassword: async () => ({ error: null }) } },
  })
  const port = await listen(server)
  try {
    assert.equal((await query(port, '/api/auth/login', { method: 'POST', body: { password: 'one' } })).status, 200)
    const blocked = await query(port, '/api/auth/login', { method: 'POST', body: { password: 'two' } })
    assert.equal(blocked.status, 429)
    assert.equal(logins, 2)
  } finally {
    await close(server)
  }
})

test('security headers and production HTTPS HSTS behavior', async () => {
  const dev = createServer({ config: baseConfig(), db: {}, sessions: {}, supabase: {} })
  const devPort = await listen(dev)
  try {
    const res = await query(devPort, '/api/health')
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.match(res.headers['content-security-policy'], /default-src 'none'/)
    assert.equal(res.headers['strict-transport-security'], undefined)
  } finally {
    await close(dev)
  }

  const prod = createServer({
    config: baseConfig({ env: 'production', trustedProxies: ['127.0.0.1'] }),
    db: {},
    sessions: {},
    supabase: {},
  })
  const prodPort = await listen(prod)
  try {
    const res = await query(prodPort, '/api/health', { headers: { 'X-Forwarded-Proto': 'https' } })
    assert.match(res.headers['strict-transport-security'] ?? '', /max-age=31536000/)
  } finally {
    await close(prod)
  }
})
