const test = require('node:test')
const assert = require('node:assert/strict')
const { requireCsrf } = require('../middleware/csrf.js')
const { hashSecret } = require('../lib/tokens.js')

function response() {
  const res = { statusCode: null, code: null }
  res.getHeader = () => undefined
  res.setHeader = () => {}
  res.writeHead = (status) => { res.statusCode = status }
  res.end = () => {}
  return res
}

function request({ body = false, header, cookie } = {}) {
  return {
    method: body ? 'POST' : 'GET',
    url: '/api/bugs',
    headers: {
      ...(header === undefined ? {} : { 'x-csrf-token': header }),
      ...(cookie === undefined ? {} : { cookie: `beacon_csrf=${cookie}` }),
    },
  }
}

test('CSRF accepts matching header, cookie, and session hash', () => {
  const res = response()
  const token = 'csrf-token'
  assert.equal(
    requireCsrf(request({ body: true, header: token, cookie: token }), res, 'req', { email: 'owner' }, hashSecret(token)),
    true,
  )
  assert.equal(res.statusCode, null)
})

test('CSRF rejects missing, mismatched, or invalid token', () => {
  for (const cookie of [undefined, 'wrong', 'csrf-token']) {
    for (const header of [undefined, 'wrong', 'csrf-token']) {
      const input = request({ body: true, header, cookie })
      if (header === 'csrf-token' && cookie === 'csrf-token') continue
      const res = response()
      const expectedHash = hashSecret('csrf-token')
      assert.equal(requireCsrf(input, res, 'req', { email: 'owner' }, expectedHash), false)
      assert.equal(res.statusCode, 403)
    }
  }
})

test('CSRF rejects mutation without a valid session', () => {
  const res = response()
  assert.equal(requireCsrf(request({ body: true }), res, 'req', null, null), false)
  assert.equal(res.statusCode, 401)
})
