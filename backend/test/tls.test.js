const test = require('node:test')
const assert = require('node:assert/strict')
const { createPgSsl } = require('../lib/pgSsl.js')

test('PostgreSQL TLS always verifies certificates', () => {
  assert.deepEqual(createPgSsl({ env: 'production' }), { rejectUnauthorized: true })
  assert.deepEqual(createPgSsl({ env: 'development' }), { rejectUnauthorized: true })
})
