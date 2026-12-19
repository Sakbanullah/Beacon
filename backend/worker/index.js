/**
 * Cloudflare Workers entry point for the Beacon API.
 *
 * The Worker builds the same runtime-neutral request shape the Node server
 * uses and hands it to createApi, so routes, auth, CSRF, rate limits and error
 * envelopes stay in one place.
 *
 * CommonJS on purpose: the shared backend modules are CommonJS too, and Node
 * test runs must load this file without a bundler. Wrangler loads it through
 * worker/entry.mjs, which re-exports the default handler.
 */
const { normalizeConfig } = require('../config/buildConfig.js')
const { createApi } = require('../lib/api.js')
const { createHyperdriveDb } = require('../lib/db.js')
const { createSupabase } = require('../lib/supabase.js')
const { fetchToHttpRequest } = require('../lib/httpRequest.js')

function jsonError(status, code, message) {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/** Build the Worker handler with optional dependency overrides (tests only). */
function createWorker(deps = {}) {
  return {
    async fetch(request, env = {}, ctx = {}) {
      const path = new URL(request.url).pathname
      const isHealth = path === '/api/health' && request.method === 'GET'

      let config
      try {
        config = normalizeConfig({ ...env, NODE_ENV: env.NODE_ENV ?? 'production' })
      } catch {
        // Misconfiguration fails closed and never echoes a value.
        return jsonError(500, 'internal', 'Server is not configured correctly.')
      }

      if (!isHealth && !deps.db && !env.HYPERDRIVE?.connectionString) {
        return jsonError(500, 'internal', 'Database binding is not configured.')
      }

      const db = deps.db ?? createHyperdriveDb(env.HYPERDRIVE, { dbCaCertPath: env.SUPABASE_DB_CA_CERT_PATH ?? '' })
      const api = createApi({
        config,
        supabase: deps.supabase ?? createSupabase(config),
        db,
        bugs: deps.bugs,
        sessions: deps.sessions,
      })

      try {
        const httpRequest = await fetchToHttpRequest(request, config)
        return await api.handle(httpRequest)
      } catch (error) {
        if (error?.status === 413) return jsonError(413, 'payload_too_large', 'Request body too large.')
        if (error?.status === 400) return jsonError(400, 'invalid_json', 'Invalid JSON body.')
        console.error(JSON.stringify({ level: 'error', message: 'Worker request failed.', detail: error?.message ?? 'unknown' }))
        return jsonError(500, 'internal', 'Internal server error.')
      } finally {
        if (typeof ctx?.waitUntil === 'function') ctx.waitUntil(db.end())
      }
    },
  }
}

const worker = createWorker()

module.exports = { createWorker, default: worker, fetch: worker.fetch }
