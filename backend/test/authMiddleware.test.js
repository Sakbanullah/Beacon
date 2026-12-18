const test = require('node:test')
const assert = require('node:assert/strict')
const { requireAuth } = require('../middleware/auth.js')

function response() {
  const res = { statusCode: null }
  res.getHeader = () => []
  res.setHeader = () => {}
  res.writeHead = (status) => { res.statusCode = status }
  res.end = () => {}
  return res
}

test('requireAuth uses the beacon_session cookie as the source of truth', async () => {
  const calls = []
  const sessions = {
    getSession: async (token) => {
      calls.push(token)
      return { email: 'owner@example.com', csrfHash: 'hash' }
    },
  }
  const session = await requireAuth(sessions)(
    { headers: { cookie: 'other=1; beacon_session=session-token' } },
    response(),
    { requestId: 'req' },
  )
  assert.equal(session.email, 'owner@example.com')
  assert.equal(session.csrfHash, 'hash')
  assert.deepEqual(calls, ['session-token'])
})

test('requireAuth rejects a forged cookie-only session', async () => {
  const res = response()
  const session = await requireAuth({ getSession: async () => null })(
    { headers: { cookie: 'beacon_session=forged; beacon_csrf=x' } },
    res,
    { requestId: 'req' },
  )
  assert.equal(session, null)
  assert.equal(res.statusCode, 401)
})
