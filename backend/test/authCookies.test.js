const test = require('node:test')
const assert = require('node:assert/strict')
const { cookieAttributes } = require('../routes/auth.js')

test('session cookie is HttpOnly, Secure, SameSite-aware, and domain-scoped when configured', () => {
  const session = cookieAttributes(
    {
      cookieSameSite: 'None',
      cookieSecure: true,
      cookieDomain: '.example.com',
    },
    { httpOnly: true, maxAge: 604800 },
  )
  assert.match(session, /HttpOnly/)
  assert.match(session, /Secure/)
  assert.match(session, /SameSite=None/)
  assert.match(session, /Domain=\.example\.com/)
  assert.match(session, /Max-Age=604800/)

  const csrf = cookieAttributes(
    { cookieSameSite: 'Lax', cookieSecure: true, cookieDomain: '' },
    { httpOnly: false, maxAge: 0 },
  )
  assert.doesNotMatch(csrf, /HttpOnly/)
  assert.match(csrf, /SameSite=Lax/)
  assert.match(csrf, /Max-Age=0/)
})
