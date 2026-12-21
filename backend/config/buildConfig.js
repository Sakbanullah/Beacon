/** Build config from plain env bindings. No filesystem or process.env here. */
const PROJECT_ROOT = ''

function required(get, name) {
  const value = get(name)
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

function parseList(value) {
  return String(value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function parseCookieSameSite(value, fallback) {
  const normalized = String(value ?? fallback).trim()
  if (!['Strict', 'Lax', 'None'].includes(normalized)) return fallback
  return normalized
}

function isLoopbackHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1'
}

function parsePositiveInteger(value, fallback, name) {
  const parsed = Number(value ?? fallback)
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer`)
  }
  return parsed
}

function normalizeConfig(env, overrides = {}) {
  const get = (name) => env[name]
  const isProd = env.NODE_ENV === 'production'
  const allowedOrigins = parseList(
    env.BEACON_ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173',
  )
  const cookieSameSite = parseCookieSameSite(env.BEACON_COOKIE_SAME_SITE, 'None')
  const cookieSecure = env.BEACON_COOKIE_SECURE === 'false' ? false : true
  const config = {
    env: isProd ? 'production' : 'development',
    port: parsePositiveInteger(env.PORT, 8081, 'PORT'),
    supabaseUrl: required(get, 'SUPABASE_URL'),
    supabasePublishableKey: required(get, 'SUPABASE_PUBLISHABLE_KEY'),
    supabaseSecretKey: required(get, 'SUPABASE_SECRET_KEY'),
    databaseUrl: env.SUPABASE_DB_URL ?? '',
    dbCaCertPath: env.SUPABASE_DB_CA_CERT_PATH ?? '',
    ownerEmail: env.BEACON_OWNER_EMAIL ?? '',
    allowedOrigins,
    bodyLimitBytes: parsePositiveInteger(env.BEACON_BODY_LIMIT, 32 * 1024, 'BEACON_BODY_LIMIT'),
    sessionTtlMs: parsePositiveInteger(env.BEACON_SESSION_TTL_MS, 12 * 60 * 60 * 1000, 'BEACON_SESSION_TTL_MS'),
    rememberSessionTtlMs: parsePositiveInteger(env.BEACON_REMEMBER_TTL_MS, 7 * 24 * 60 * 60 * 1000, 'BEACON_REMEMBER_TTL_MS'),
    cookieSameSite,
    cookieDomain: env.BEACON_COOKIE_DOMAIN ?? '',
    cookieSecure,
    trustedProxies: parseList(env.BEACON_TRUSTED_PROXIES),
    hstsMaxAgeSeconds: parsePositiveInteger(env.BEACON_HSTS_MAX_AGE, 31536000, 'BEACON_HSTS_MAX_AGE'),
    projectRoot: PROJECT_ROOT,
    loginRateLimit: {
      limit: parsePositiveInteger(env.BEACON_LOGIN_LIMIT, 5, 'BEACON_LOGIN_LIMIT'),
      windowMs: parsePositiveInteger(env.BEACON_LOGIN_WINDOW_MS, 5 * 60_000, 'BEACON_LOGIN_WINDOW_MS'),
    },
    agentRateLimit: {
      limit: parsePositiveInteger(env.BEACON_AGENT_LIMIT, 20, 'BEACON_AGENT_LIMIT'),
      windowMs: parsePositiveInteger(env.BEACON_AGENT_WINDOW_MS, 60_000, 'BEACON_AGENT_WINDOW_MS'),
    },
    ...overrides,
  }
  if (isProd) {
    if (!env.BEACON_ALLOWED_ORIGINS) {
      throw new Error('BEACON_ALLOWED_ORIGINS must be set in production')
    }
    for (const origin of config.allowedOrigins) {
      let url
      try {
        url = new URL(origin)
      } catch {
        throw new Error('BEACON_ALLOWED_ORIGINS must contain valid absolute origins in production')
      }
      if (url.protocol !== 'https:') {
        throw new Error('BEACON_ALLOWED_ORIGINS must contain only HTTPS origins in production')
      }
      if (isLoopbackHost(url.hostname)) {
        throw new Error('BEACON_ALLOWED_ORIGINS must not include localhost in production')
      }
    }
    if (!config.ownerEmail) {
      throw new Error('BEACON_OWNER_EMAIL must be set in production')
    }
    if (!config.cookieSecure) {
      throw new Error('BEACON_COOKIE_SECURE must not be false in production')
    }
    if (config.cookieSameSite === 'None' && !config.cookieSecure) {
      throw new Error('SameSite=None requires secure cookies')
    }
  }
  return config
}

module.exports = { normalizeConfig, parsePositiveInteger, parseList, parseCookieSameSite, isLoopbackHost }
