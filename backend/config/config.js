const path = require('node:path')
const { loadRootEnv } = require('./env.js')

const PROJECT_ROOT = path.resolve(__dirname, '..', '..')

function required(name, fallback) {
  const value = process.env[name] ?? fallback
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

function loadConfig() {
  loadRootEnv()
  const isProd = process.env.NODE_ENV === 'production'
  const allowedOrigins = parseList(
    process.env.BEACON_ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173',
  )
  const cookieSameSite = parseCookieSameSite(process.env.BEACON_COOKIE_SAME_SITE, 'None')
  const cookieSecure = process.env.BEACON_COOKIE_SECURE === 'false' ? false : true
  const config = {
    env: isProd ? 'production' : 'development',
    port: parsePositiveInteger(process.env.PORT, 8081, 'PORT'),
    supabaseUrl: required('SUPABASE_URL'),
    supabasePublishableKey: required('SUPABASE_PUBLISHABLE_KEY'),
    supabaseSecretKey: required('SUPABASE_SECRET_KEY'),
    databaseUrl: required('SUPABASE_DB_URL'),
    dbCaCertPath: process.env.SUPABASE_DB_CA_CERT_PATH ?? '',
    ownerEmail: process.env.BEACON_OWNER_EMAIL ?? '',
    allowedOrigins,
    bodyLimitBytes: parsePositiveInteger(process.env.BEACON_BODY_LIMIT, 32 * 1024, 'BEACON_BODY_LIMIT'),
    sessionTtlMs: parsePositiveInteger(process.env.BEACON_SESSION_TTL_MS, 7 * 24 * 60 * 60 * 1000, 'BEACON_SESSION_TTL_MS'),
    cookieSameSite,
    cookieDomain: process.env.BEACON_COOKIE_DOMAIN ?? '',
    cookieSecure,
    trustedProxies: parseList(process.env.BEACON_TRUSTED_PROXIES),
    hstsMaxAgeSeconds: parsePositiveInteger(process.env.BEACON_HSTS_MAX_AGE, 31536000, 'BEACON_HSTS_MAX_AGE'),
    projectRoot: PROJECT_ROOT,
    loginRateLimit: {
      limit: parsePositiveInteger(process.env.BEACON_LOGIN_LIMIT, 5, 'BEACON_LOGIN_LIMIT'),
      windowMs: parsePositiveInteger(process.env.BEACON_LOGIN_WINDOW_MS, 5 * 60_000, 'BEACON_LOGIN_WINDOW_MS'),
    },
    agentRateLimit: {
      limit: parsePositiveInteger(process.env.BEACON_AGENT_LIMIT, 20, 'BEACON_AGENT_LIMIT'),
      windowMs: parsePositiveInteger(process.env.BEACON_AGENT_WINDOW_MS, 60_000, 'BEACON_AGENT_WINDOW_MS'),
    },
  }
  if (isProd) {
    if (!process.env.BEACON_ALLOWED_ORIGINS) {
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

module.exports = { loadConfig }
