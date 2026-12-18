/** Parse and validate backend configuration from the root .env. */
const { loadRootEnv } = require('./env.js')

function required(name, fallback) {
  const value = process.env[name] ?? fallback
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

function parseOriginList(value) {
  return String(value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function loadConfig() {
  loadRootEnv()
  const isProd = process.env.NODE_ENV === 'production'
  const config = {
    env: isProd ? 'production' : 'development',
    port: Number(process.env.PORT ?? 8081),
    supabaseUrl: required('SUPABASE_URL'),
    supabasePublishableKey: required('SUPABASE_PUBLISHABLE_KEY'),
    supabaseSecretKey: required('SUPABASE_SECRET_KEY'),
    sessionSecret: required('BEACON_SESSION_SECRET', 'dev-only-session-secret-change-me'),
    agentKey: required('BEACON_AGENT_KEY', 'dev-only-agent-key-change-me'),
    ownerEmail: process.env.BEACON_OWNER_EMAIL ?? '',
    allowedOrigins: parseOriginList(
      process.env.BEACON_ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173',
    ),
    bodyLimitBytes: Number(process.env.BEACON_BODY_LIMIT ?? 32 * 1024),
    sessionTtlMs: Number(process.env.BEACON_SESSION_TTL_MS ?? 7 * 24 * 60 * 60 * 1000),
  }
  if (isProd && config.sessionSecret.startsWith('dev-only')) {
    throw new Error('BEACON_SESSION_SECRET must be set in production')
  }
  if (isProd && config.agentKey.startsWith('dev-only')) {
    throw new Error('BEACON_AGENT_KEY must be set in production')
  }
  return config
}

module.exports = { loadConfig }
