const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { loadConfig } = require('../config/config.js')
const { createPgSsl, PROJECT_ROOT, resolveProjectPath } = require('../lib/pgSsl.js')

function withEnv(overrides, fn) {
  const original = { ...process.env }
  try {
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    return fn()
  } finally {
    process.env = original
  }
}

function withCertificate(contents, fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'beacon-ca-'))
  const file = path.join(directory, 'test-ca.crt')
  fs.writeFileSync(file, contents)
  try {
    return fn(file)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
}

test('PostgreSQL TLS always verifies certificates and loads configured CA', () => {
  withCertificate('test certificate', (file) => {
    for (const env of ['production', 'development']) {
      assert.deepEqual(createPgSsl({ env, dbCaCertPath: file }), {
        ca: 'test certificate',
        rejectUnauthorized: true,
      })
    }
  })
})

test('CA path is resolved against project root, not current working directory', () => {
  assert.equal(
    resolveProjectPath('./backend/certs/prod-ca-2021.crt'),
    path.join(PROJECT_ROOT, 'backend', 'certs', 'prod-ca-2021.crt'),
  )
  withCertificate('root-relative certificate', (file) => {
    const relativePath = path.relative(PROJECT_ROOT, file)
    assert.deepEqual(createPgSsl({ dbCaCertPath: relativePath }), {
      ca: 'root-relative certificate',
      rejectUnauthorized: true,
    })
  })
})

test('CA certificate is loaded from environment configuration', () => {
  withCertificate('environment certificate', (file) => {
    withEnv({ SUPABASE_DB_CA_CERT_PATH: file }, () => {
      const ssl = createPgSsl(loadConfig())
      assert.equal(ssl.ca, 'environment certificate')
      assert.equal(ssl.rejectUnauthorized, true)
    })
  })
})

test('missing, empty, or unreadable CA certificate fails closed', () => {
  assert.throws(
    () => createPgSsl({ dbCaCertPath: '' }),
    /SUPABASE_DB_CA_CERT_PATH is required/,
  )
  assert.throws(
    () => createPgSsl({ dbCaCertPath: path.join(PROJECT_ROOT, 'backend', 'certs', 'does-not-exist.crt') }),
    /CA certificate file was not found/,
  )
  withCertificate('   ', (file) => {
    assert.throws(() => createPgSsl({ dbCaCertPath: file }), /CA certificate file is empty/)
  })
})
