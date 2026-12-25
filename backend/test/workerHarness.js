/**
 * Node test harness for the Worker code path.
 *
 * The Worker module is CommonJS and loaded in place, so its relative requires
 * resolve against the real backend directory. Tests pass stubbed deps, so no
 * request here reaches Supabase or PostgreSQL.
 */
const path = require('node:path')

const WORKER_SOURCE = path.resolve(__dirname, '..', 'worker', 'index.js')

/** In-memory DB stub exposing the same withClient contract as pg. */
function createFakeDb() {
  const calls = []
  const counters = new Map()
  return {
    calls,
    async withClient(fn) {
      return fn({
        query: async (sql, params = []) => {
          calls.push({ sql: String(sql), params })
          // Shared rate-limit counter: mirror the upsert the real query does.
          if (String(sql).includes('rate_limit_counters')) {
            const key = `${params[0]}|${params[1]}`
            const hits = (counters.get(key) ?? 0) + 1
            counters.set(key, hits)
            return { rows: [{ hits }], rowCount: 1 }
          }
          return { rows: [], rowCount: 0 }
        },
      })
    },
    async end() {},
  }
}

function buildEnv(overrides = {}) {
  return {
    NODE_ENV: 'development',
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'publishable',
    SUPABASE_SECRET_KEY: 'secret',
    BEACON_OWNER_EMAIL: 'owner@example.com',
    BEACON_ALLOWED_ORIGINS: 'http://localhost:5173',
    BEACON_COOKIE_SECURE: 'false',
    BEACON_COOKIE_SAME_SITE: 'Lax',
    HYPERDRIVE: { connectionString: 'postgres://stub' },
    ...overrides,
  }
}

function jsonRequest(route, { method = 'GET', body, headers = {}, origin } = {}) {
  return new Request(`https://beacon-api.example.com${route}`, {
    method,
    headers: {
      ...(origin ? { Origin: origin } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function loadCreateWorker() {
  return require(WORKER_SOURCE).createWorker
}

module.exports = { loadCreateWorker, buildEnv, createFakeDb, jsonRequest }
