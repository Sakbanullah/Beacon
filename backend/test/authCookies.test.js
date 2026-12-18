const test = require('node:test')
const assert = require('node:assert/strict')
const { cookieAttributes } = require('../routes/auth.js')

test('session cookie is HttpOnly, Secure, SameSite-aware, and domain-scoped when configured', () => {
  const session = cookieAttributes(
    { cookieSameSite: 'None', cookieSecure: true, cookieDomain: '.example.com' },
    { httpOnly: true },
  )
  assert.match(session, /HttpOnly/)
  assert.match(session, /Secure/)
  assert.match(session, /SameSite=None/)
  assert.match(session, /Domain=\.example\.com/)

  const csrf = cookieAttributes({ cookieSameSite: 'Lax', cookieSecure: true, cookieDomain: '' }, { httpOnly: false })
  assert.doesNotMatch(csrf, /HttpOnly/)
  assert.match(csrf, /SameSite=Lax/)
})
