/** PostgreSQL TLS configuration with certificate verification always enabled. */
const fs = require('node:fs')
const path = require('node:path')

const PROJECT_ROOT = path.resolve(__dirname, '..', '..')

function resolveProjectPath(input) {
  return path.isAbsolute(input) ? input : path.resolve(PROJECT_ROOT, input)
}

function readCertificate(config = {}) {
  const configuredPath = config.dbCaCertPath ?? process.env.SUPABASE_DB_CA_CERT_PATH
  if (typeof configuredPath !== 'string' || configuredPath.trim() === '') {
    throw new Error('SUPABASE_DB_CA_CERT_PATH is required for PostgreSQL TLS certificate verification')
  }
  const certificatePath = resolveProjectPath(configuredPath)
  try {
    const certificate = fs.readFileSync(certificatePath, 'utf8')
    if (certificate.trim() === '') {
      throw new Error('CA certificate file is empty')
    }
    return certificate
  } catch (error) {
    if (error?.code === 'ENOENT') throw new Error('CA certificate file was not found')
    if (error?.code === 'EACCES') throw new Error('CA certificate file is not readable')
    throw error
  }
}

function createPgSsl(config = {}) {
  return {
    ca: readCertificate(config),
    rejectUnauthorized: true,
  }
}

module.exports = { createPgSsl, PROJECT_ROOT, resolveProjectPath }
