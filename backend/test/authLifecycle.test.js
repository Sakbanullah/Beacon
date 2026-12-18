/** Frontend authentication smoke checks against a running backend.
 *
 * Set BEACON_TEST_LIVE=1 and start the backend with the root .env before running.
 * This test never signs in to production; supply BEACON_TEST_PASSWORD explicitly.
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')

const LIVE = process.env.BEACON_TEST_LIVE === '1' && Boolean(process.env.BEACON_TEST_PASSWORD)
const BASE = Number(process.env.PORT ?? 8081)

function request(path, { method = 'GET', headers = {}, body, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body)
    const req = http.request(
      {
        host: '127.0.0.1',
        port: BASE,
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

test('live auth lifecycle keeps tokens in HttpOnly cookies and invalidates on logout', { skip: !LIVE }, async () => {
  const login = await request('/api/auth/login', { method: 'POST', body: { password: process.env.BEACON_TEST_PASSWORD } })
  assert.equal(login.status, 200)
  const cookies = login.headers['set-cookie'] ?? []
  assert.ok(cookies.some((value) => /^beacon_session=/.test(value) && /HttpOnly/.test(value)))
  assert.ok(cookies.some((value) => /^beacon_csrf=/.test(value) && !/HttpOnly/.test(value)))

  const cookie = cookies.map((value) => value.split(';')[0]).join('; ')
  const csrf = decodeURIComponent(cookie.split('; ').find((value) => value.startsWith('beacon_csrf='))?.split('=')[1] ?? '')
  const me = await request('/api/auth/me', { cookie })
  assert.equal(me.status, 200)
  assert.equal(me.json.authenticated, true)

  const logout = await request('/api/auth/logout', { method: 'POST', cookie, headers: { 'X-CSRF-Token': csrf } })
  assert.equal(logout.status, 204)
  const after = await request('/api/auth/me', { cookie })
  assert.equal(after.status, 401)
})
