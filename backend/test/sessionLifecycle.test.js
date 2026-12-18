const test = require('node:test')
const assert = require('node:assert/strict')
const { sessionStore } = require('../lib/sessions.js')
const { hashSecret } = require('../lib/tokens.js')

function memoryDb(initialRows = []) {
  const rows = [...initialRows]
  return {
    rows,
    withClient: async (fn) => fn({
      query: async (sql, params = []) => {
        if (/select token_hash, csrf_hash/.test(sql)) {
          return { rows: rows.filter((row) => row.token_hash === params[0]) }
        }
        if (/insert into public\.beacon_sessions/.test(sql)) {
          rows.push({
            token_hash: params[0],
            csrf_hash: params[1],
            email: params[2],
            source: params[3],
            expires_at: params[4],
            revoked_at: null,
          })
          return { rows: [], rowCount: 1 }
        }
        if (/update public\.beacon_sessions\s+set revoked_at/.test(sql)) {
          let count = 0
          for (const row of rows) {
            if (row.token_hash === params[0] && !row.revoked_at) {
              row.revoked_at = new Date()
              count++
            }
          }
          return { rows: [], rowCount: count }
        }
        return { rows: [], rowCount: 1 }
      },
    }),
  }
}

test('logout revokes server session and old token stops working', async () => {
  const db = memoryDb()
  const sessions = sessionStore(db)
  const token = await sessions.createSession({
    csrfToken: 'csrf',
    ttlMs: 60_000,
    email: 'owner@example.com',
    source: 'owner',
  })
  assert.ok(await sessions.getSession(token))
  assert.equal(await sessions.deleteSession(token), true)
  assert.equal(await sessions.getSession(token), null)
  assert.equal(await sessions.getCsrfHash(token), null)
  assert.equal(db.rows[0].token_hash, hashSecret(token))
  assert.notEqual(db.rows[0].token_hash, token)
})
