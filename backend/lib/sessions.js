/** PostgreSQL-backed owner sessions. Only irreversible SHA-256 token digests are stored. */
const { randomBytes } = require('node:crypto')
const { hashSecret } = require('../lib/tokens.js')

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000

function generateToken() {
  return randomBytes(32).toString('base64url')
}

function isUsable(row) {
  if (!row || row.revoked_at) return false
  return new Date(row.expires_at).getTime() > Date.now()
}

function sessionStore(db) {
  async function createSession({ csrfToken, ttlMs = DEFAULT_TTL_MS, email, source }) {
    const token = generateToken()
    const csrfHash = hashSecret(csrfToken)
    const expiresAt = new Date(Date.now() + ttlMs)
    await db.withClient(async (client) => {
      await client.query(
        `insert into public.beacon_sessions
          (token_hash, csrf_hash, email, source, expires_at)
         values ($1, $2, $3, $4, $5)`,
        [hashSecret(token), csrfHash, email, source, expiresAt],
      )
    })
    return token
  }

  async function readSessionRow(token) {
    if (!token) return null
    return db.withClient(async (client) => {
      const result = await client.query(
        `select token_hash, csrf_hash, email, source, expires_at, revoked_at
           from public.beacon_sessions
          where token_hash = $1`,
        [hashSecret(token)],
      )
      const row = result.rows[0] ?? null
      if (!isUsable(row)) return null
      await client.query(
        `update public.beacon_sessions
            set last_seen_at = now()
          where token_hash = $1 and revoked_at is null and expires_at > now()`,
        [hashSecret(token)],
      )
      return row
    })
  }

  async function getSession(token) {
    const row = await readSessionRow(token)
    if (!row) return null
    return {
      email: row.email,
      source: row.source,
      expiresAt: new Date(row.expires_at),
      csrfHash: row.csrf_hash,
    }
  }

  async function getCsrfHash(token) {
    const row = await readSessionRow(token)
    return row?.csrf_hash ?? null
  }

  async function revokeSession(token) {
    if (!token) return false
    return db.withClient(async (client) => {
      const result = await client.query(
        `update public.beacon_sessions
            set revoked_at = now()
          where token_hash = $1 and revoked_at is null`,
        [hashSecret(token)],
      )
      return result.rowCount === 1
    })
  }

  function cleanupSessions() {
    return db.withClient(async (client) => {
      await client.query("delete from public.beacon_sessions where expires_at < now() - interval '7 days'")
    })
  }

  return { createSession, getSession, getCsrfHash, deleteSession: revokeSession, revokeSession, cleanupSessions }
}

module.exports = { sessionStore }
