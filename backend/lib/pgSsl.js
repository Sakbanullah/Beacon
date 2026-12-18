/** PostgreSQL TLS configuration with certificate verification always enabled. */
function createPgSsl(_config = {}) {
  return { rejectUnauthorized: true }
}

module.exports = { createPgSsl }
