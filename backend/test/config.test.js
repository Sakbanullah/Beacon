const test = require('node:test')
const assert = require('node:assert/strict')
const { loadConfig } = require('../config/config.js')

test('runtime config does not expose deprecated secrets', () => {
  const config = loadConfig()
  assert.equal(Object.hasOwn(config, 'sessionSecret'), false)
  assert.equal(Object.hasOwn(config, 'agentKey'), false)
  assert.ok(config.databaseUrl)
})

test('production config requires explicit origin allowlist and owner email', () => {
  const original = {
    NODE_ENV: process.env.NODE_ENV,
    BEACON_ALLOWED_ORIGINS: process.env.BEACON_ALLOWED_ORIGINS,
    BEACON_OWNER_EMAIL: process.env.BEACON_OWNER_EMAIL,
  }
  const originalEnv = { ...process.env }
  try {
    process.env = { ...originalEnv }
    delete process.env.BEACON_ALLOWED_ORIGINS
    delete process.env.BEACON_OWNER_EMAIL
    process.env.NODE_ENV = 'production'
    assert.throws(() => loadConfig(), /BEACON_ALLOWED_ORIGINS/)
    process.env.BEACON_ALLOWED_ORIGINS = 'https://beacon.example'
    process.env.BEACON_OWNER_EMAIL = ''
    assert.throws(() => loadConfig(), /BEACON_OWNER_EMAIL/)
  } finally {
    process.env = originalEnv
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
