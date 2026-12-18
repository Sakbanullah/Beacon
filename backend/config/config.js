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

function parseCookieSameSite(value, fallback) {
  const normalized = String(value ?? fallback).trim()
  if (!['Strict', 'Lax', 'None'].includes(normalized)) return fallback
  return normalized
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
    databaseUrl: required('SUPABASE_DB_URL'),
    ownerEmail: process.env.BEACON_OWNER_EMAIL ?? '',
    allowedOrigins: parseOriginList(
      process.env.BEACON_ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173',
    ),
    bodyLimitBytes: Number(process.env.BEACON_BODY_LIMIT ?? 32 * 1024),
    sessionTtlMs: Number(process.env.BEACON_SESSION_TTL_MS ?? 7 * 24 * 60 * 60 * 1000),
    cookieSameSite: parseCookieSameSite(process.env.BEACON_COOKIE_SAME_SITE, 'None'),
    cookieDomain: process.env.BEACON_COOKIE_DOMAIN ?? '',
    cookieSecure: process.env.BEACON_COOKIE_SECURE === 'false' ? false : true,
    trustedProxies: parseOriginList(process.env.BEACON_TRUSTED_PROXIES),
    hstsMaxAgeSeconds: Number(process.env.BEACON_HSTS_MAX_AGE ?? 31536000),
  }
  if (isProd) {
    if (!process.env.BEACON_ALLOWED_ORIGINS) {
      throw new Error('BEACON_ALLOWED_ORIGINS must be set in production')
    }
    if (config.allowedOrigins.some((origin) => /^http:\/\/(localhost|127\.0\.0\.1)/.test(origin))) {
      throw new Error('BEACON_ALLOWED_ORIGINS must not include localhost in production')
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
