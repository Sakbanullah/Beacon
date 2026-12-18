/** Very small session store; replace with DB-backed sessions before production. */
const { randomBytes } = require('node:crypto')

const sessions = new Map()

function createSession({ csrfToken, ttlMs, email, source }) {
  const token = randomBytes(32).toString('hex')
  sessions.set(token, {
    csrfToken,
    email,
    source,
    expiresAt: Date.now() + ttlMs,
  })
  return token
}

function getSession(token) {
  const session = sessions.get(token)
  if (!session) return null
  if (Date.now() > session.expiresAt) {
    sessions.delete(token)
    return null
  }
  return session
}

function deleteSession(token) {
  sessions.delete(token)
}

module.exports = { createSession, getSession, deleteSession }
