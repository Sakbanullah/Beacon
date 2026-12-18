const test = require('node:test')
const assert = require('node:assert/strict')
const { loadConfig } = require('../config/config.js')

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

test('runtime config does not expose deprecated secrets', () => {
  const config = loadConfig()
  assert.equal(Object.hasOwn(config, 'sessionSecret'), false)
  assert.equal(Object.hasOwn(config, 'agentKey'), false)
  assert.ok(config.databaseUrl)
})

test('production config requires explicit origin allowlist and owner email', () => {
  withEnv({
    NODE_ENV: 'production',
    BEACON_ALLOWED_ORIGINS: undefined,
    BEACON_OWNER_EMAIL: undefined,
  }, () => {
    assert.throws(() => loadConfig(), /BEACON_ALLOWED_ORIGINS/)
    process.env.BEACON_ALLOWED_ORIGINS = 'https://beacon.example'
    process.env.BEACON_OWNER_EMAIL = ''
    assert.throws(() => loadConfig(), /BEACON_OWNER_EMAIL/)
  })
})

test('production rejects insecure or localhost origins', () => {
  withEnv({
    NODE_ENV: 'production',
    BEACON_ALLOWED_ORIGINS: 'http://beacon.example',
    BEACON_OWNER_EMAIL: 'owner@example.com',
  }, () => {
    assert.throws(() => loadConfig(), /only HTTPS origins/)
  })
  withEnv({
    NODE_ENV: 'production',
    BEACON_ALLOWED_ORIGINS: 'https://localhost:5173',
    BEACON_OWNER_EMAIL: 'owner@example.com',
  }, () => {
    assert.throws(() => loadConfig(), /not include localhost/)
  })
})

test('invalid numeric configuration is rejected', () => {
  withEnv({ PORT: '0' }, () => {
    assert.throws(() => loadConfig(), /PORT must be a positive integer/)
  })
  withEnv({ BEACON_LOGIN_LIMIT: '0' }, () => {
    assert.throws(() => loadConfig(), /BEACON_LOGIN_LIMIT must be a positive integer/)
  })
})
