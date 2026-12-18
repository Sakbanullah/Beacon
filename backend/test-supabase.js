/**
 * Beacon — Supabase connection smoke test.
 *
 * Reads the single root .env file (D:\Beacon\.env), then verifies that the
 * Supabase project URL, auth endpoints, and PostgREST endpoint are reachable.
 * No database schema or backend feature code is involved.
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT_ENV = path.resolve(__dirname, '..', '.env')

function loadRootEnv() {
  if (!fs.existsSync(ROOT_ENV)) {
    throw new Error(`Missing ${ROOT_ENV}`)
  }
  for (const line of fs.readFileSync(ROOT_ENV, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index === -1) continue
    const key = trimmed.slice(0, index).trim()
    let value = trimmed.slice(index + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    process.env[key] = value
  }
}

async function checkUrl(label, url, options = {}) {
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000)
  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: options.headers,
      signal: controller.signal,
    })
    const body = await response.text().catch(() => '')
    const ms = Date.now() - started
    return { label, ok: response.ok, status: response.status, ms, body: body.slice(0, 200) }
  } catch (error) {
    return { label, ok: false, status: error?.name === 'AbortError' ? 'timeout' : error?.message, ms: Date.now() - started, body: '' }
  } finally {
    clearTimeout(timer)
  }
}

async function main() {
  loadRootEnv()

  const url = process.env.SUPABASE_URL
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY
  const secret = process.env.SUPABASE_SECRET_KEY
  const missing = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'].filter((key) => !process.env[key])
  if (missing.length) throw new Error(`Missing in root .env: ${missing.join(', ')}`)

  const project = new URL(url).origin
  const jwks = process.env.SUPABASE_JWKS_URL || `${project}/auth/v1/.well-known/jwks.json`

  const results = [
    await checkUrl('Auth health', `${project}/auth/v1/health`, {
      headers: { apikey: publishable },
    }),
    await checkUrl('JWKS endpoint', jwks),
    await checkUrl('REST (service key)', `${project}/rest/v1/`, {
      headers: { apikey: secret },
    }),
  ]

  console.log('Supabase connection test')
  for (const result of results) {
    console.log(`  ${result.ok ? 'OK' : 'FAIL'}  ${result.label.padEnd(20)} ${result.status}  ${result.ms}ms`)
    if (!result.ok && result.body) console.log(`         ${result.body.replace(/\s+/g, ' ')}`)
  }
  if (results.some((result) => !result.ok)) process.exitCode = 1
}

main().catch((error) => {
  console.error(`Connection test failed: ${error.message}`)
  process.exitCode = 1
})
