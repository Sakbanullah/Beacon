#!/usr/bin/env node
/**
 * Report a confirmed bug or change its status from any project's coding agent.
 *
 * Requires BEACON_AGENT_KEY (or --key) from `npm run agent:create` and
 * BEACON_API_URL (default http://127.0.0.1:8081/api).
 *
 * Usage:
 *   node agent-bug.mjs --project "Gawe" --title "Login returns 500" [--description "..."] [--severity high]
 *   node agent-bug.mjs --id <bug-uuid> --status resolved
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HELP = `Usage:
  node agent-bug.mjs --project <name> --title <title> [--description <text>] [--severity critical|high|medium|low]
  node agent-bug.mjs --id <bug-uuid> --status open|in_progress|resolved

Auth: BEACON_AGENT_KEY in root .env or --key <token>, BEACON_API_URL (default http://127.0.0.1:8081/api).`

const ROOT_ENV = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env')

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) continue
    const key = arg.slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) {
      args[key] = true
      continue
    }
    args[key] = next
    i++
  }
  return args
}

function rootEnv() {
  const out = {}
  try {
    for (const line of readFileSync(ROOT_ENV, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const index = trimmed.indexOf('=')
      if (index === -1) continue
      const key = trimmed.slice(0, index).trim()
      let value = trimmed.slice(index + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      out[key] = value
    }
  } catch {
    // No root .env; --key or process.env still works.
  }
  return out
}

const args = parseArgs(process.argv.slice(2))
if (args.help) {
  process.stdout.write(`${HELP}\n`)
  process.exit(0)
}

const env = rootEnv()
const key = args.key || process.env.BEACON_AGENT_KEY || env.BEACON_AGENT_KEY
const base = args.api || process.env.BEACON_API_URL || env.BEACON_API_URL || 'http://127.0.0.1:8081/api'
if (!key) {
  process.stderr.write(`BEACON_AGENT_KEY is required (root .env or --key).\n`)
  process.exit(1)
}

const text = (value) => (typeof value === 'string' ? value : '')

let method
let endpoint
let body
if (args.id) {
  method = 'PATCH'
  endpoint = `/bugs/${encodeURIComponent(text(args.id))}/status`
  body = { status: text(args.status) || 'resolved' }
} else {
  method = 'POST'
  endpoint = '/bugs'
  body = {
    project: text(args.project),
    title: text(args.title),
    description: text(args.description) || text(args.desc),
    status: text(args.status) || 'open',
    severity: text(args.severity) || 'medium',
  }
}

let response
try {
  response = await fetch(`${base.replace(/\/$/, '')}/agent${endpoint}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Beacon-Agent-Key': key },
    body: JSON.stringify(body),
  })
} catch (error) {
  process.stderr.write(`Request failed: ${error.message}\n`)
  process.exit(1)
}

const payload = await response.json().catch(() => null)
if (!response.ok) {
  const error = payload?.error
  if (error?.fieldErrors) {
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      process.stderr.write(`${field}: ${message}\n`)
    }
  } else {
    process.stderr.write(`${error?.code ?? 'request_failed'}: ${error?.message ?? `HTTP ${response.status}`}\n`)
  }
  process.stderr.write(`${HELP}\n`)
  process.exit(1)
}

const bug = payload?.bug ?? payload
process.stdout.write(`${method === 'PATCH' ? 'Status updated' : 'Reported bug'} ${bug.id}: ${bug.project} / ${bug.title} → ${bug.status}\n`)
