const test = require('node:test')
const assert = require('node:assert/strict')
const { rateLimit } = require('../lib/rateLimit.js')

test('rateLimit rejects invalid options', () => {
  const db = { withClient: async () => ({}) }
  assert.throws(() => rateLimit(db, 'k', { limit: 0, windowMs: 60_000 }), /positive integer/)
  assert.throws(() => rateLimit(db, 'k', { limit: 1, windowMs: 10 }), /at least 1000ms/)
})

test('rateLimit allows first hit and rejects after limit', async () => {
  let hits = 0
  const db = {
    withClient: async (fn) => fn({
      query: async () => {
        hits += 1
        return { rows: [{ hits }] }
      },
    }),
  }
  assert.equal(await rateLimit(db, 'k', { limit: 1, windowMs: 60_000 }), true)
  assert.equal(await rateLimit(db, 'k', { limit: 1, windowMs: 60_000 }), false)
})
