/** Secret generation and one-way hashing for sessions and agent credentials. */
const { randomBytes, createHash } = require('node:crypto')

/** Opaque URL-safe secret. Never store the returned value directly. */
function generateSecret(bytes = 32) {
  return randomBytes(bytes).toString('base64url')
}

/** SHA-256 hex digest. Used for session/agent token lookup without plaintext storage. */
function hashSecret(value) {
  return createHash('sha256').update(String(value ?? '')).digest('hex')
}

module.exports = { generateSecret, hashSecret }
