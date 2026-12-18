const test = require('node:test')
const assert = require('node:assert/strict')
const { hashSecret } = require('../lib/tokens.js')

function fakeDb(row) {
  const calls = []
  const client = {
    query: async (sql, params = []) => {
      calls.push({ sql, params })
      if (/select token_hash, csrf_hash/.test(sql)) return { rows: row ? [row] : [] }
      return { rows: [], rowCount: 1 }
    },
  }
  return {
    calls,
    withClient: async (fn) => fn(client),
  }
}

async function loadSessions(row) {
  const db = fakeDb(row)
  const module = require('../lib/sessions.js')
  return { sessions: module.sessionStore(db), db }
}

test('getSession and getCsrfHash return the same csrf hash for a live session', async () => {
  const csrfHash = hashSecret('csrf-token')
  const { sessions } = await loadSessions({
    token_hash: hashSecret('session-token'),
    csrf_hash: csrfHash,
    email: 'owner@example.com',
    source: 'owner',
    expires_at: new Date(Date.now() + 60_000),
    revoked_at: null,
  })
  const session = await sessions.getSession('session-token')
  const hash = await sessions.getCsrfHash('session-token')
  assert.equal(session.csrfHash, csrfHash)
  assert.equal(hash, csrfHash)
})

test('expired session is rejected by both getSession and getCsrfHash', async () => {
  const { sessions } = await loadSessions({
    token_hash: 'hash',
    csrf_hash: 'csrf-hash',
    email: 'owner@example.com',
    source: 'owner',
    expires_at: new Date(Date.now() - 1),
    revoked_at: null,
  })
  assert.equal(await sessions.getSession('token'), null)
  assert.equal(await sessions.getCsrfHash('token'), null)
})

test('revoked session is rejected by both getSession and getCsrfHash', async () => {
  const { sessions } = await loadSessions({
    token_hash: 'hash',
    csrf_hash: 'csrf-hash',
    email: 'owner@example.com',
    source: 'owner',
    expires_at: new Date(Date.now() + 60_000),
    revoked_at: new Date(),
  })
  assert.equal(await sessions.getSession('token'), null)
  assert.equal(await sessions.getCsrfHash('token'), null)
})

test('missing session token is rejected', async () => {
  const { sessions, db } = await loadSessions(null)
  assert.equal(await sessions.getSession(null), null)
  assert.equal(await sessions.getCsrfHash(null), null)
  assert.equal(db.calls.length, 0)
})
