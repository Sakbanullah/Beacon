/**
 * Local test/support harness for HTTP-level security checks.
 * Starts the real server with an in-memory DB/session/agent stub where possible;
 * for live integration checks set BEACON_TEST_LIVE=1 and use root .env.
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')

function request(port, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : undefined
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { ...headers, ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}) } }, (res) => {
      let raw = ''
      res.on('data', (chunk) => { raw += chunk })
      res.on('end', () => {
        let json = null
        try { json = JSON.parse(raw) } catch {}
        resolve({ status: res.statusCode, headers: res.headers, json })
      })
    })
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

test('local rate limit helper is deterministic', async () => {
  const calls = []
  const db = { withClient: async (fn) => fn({ query: async (sql, params) => { calls.push({ sql, params }); return { rows: [{ hits: 1 }] } } }) }
  const { rateLimit } = require('../lib/rateLimit.js')
  assert.equal(await rateLimit(db, 'test', { limit: 1, windowMs: 60_000 }), true)
  assert.equal(calls.length, 1)
})

test('HTTP security smoke checks against live server when enabled', { skip: process.env.BEACON_TEST_LIVE !== '1' }, async () => {
  const port = Number(process.env.PORT ?? 8081)
  const health = await request(port, '/api/health')
  assert.equal(health.status, 200)

  const unauth = await request(port, '/api/bugs')
  assert.equal(unauth.status, 401)

  const forged = await request(port, '/api/bugs', { headers: { Cookie: 'beacon_session=forged; beacon_csrf=x' } })
  assert.equal(forged.status, 401)

  const badOrigin = await request(port, '/api/health', { headers: { Origin: 'https://evil.example' } })
  assert.equal(badOrigin.status, 403)
})
