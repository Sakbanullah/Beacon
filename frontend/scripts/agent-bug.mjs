#!/usr/bin/env node
/**
 * Report a confirmed bug or change its status from any project's coding agent.
 *
 * Requires BEACON_AGENT_KEY (or --key) from `npm run agent:create` and
 * BEACON_API_URL (default http://127.0.0.1:8081/api).
 *
 * Usage:
 *   node agent-bug.mjs --list [--status open] [--project "Gawe"] [--severity high] [--search login] [--json]
 *   node agent-bug.mjs --project "Gawe" --title "Login returns 500" [--description "..."] [--severity high]
 *   node agent-bug.mjs --id <bug-uuid> --status resolved
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HELP = `Usage:
  node agent-bug.mjs --list [--status open|in_progress|resolved] [--project <name>] [--severity critical|high|medium|low] [--search <text>] [--json]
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

async function call(method, endpoint, body) {
  let response
  try {
    response = await fetch(`${base.replace(/\/$/, '')}${endpoint}`, {
      method,
      headers: body === undefined
        ? { 'X-Beacon-Agent-Key': key }
        : { 'Content-Type': 'application/json', 'X-Beacon-Agent-Key': key },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    process.stderr.write(`Request failed: ${error.message}\n`)
    process.exit(1)
  }
  const payload = await response.json().catch(() => null)
  if (response.ok) return payload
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

if (args.list) {
  const query = new URLSearchParams()
  for (const filter of ['status', 'project', 'severity', 'search']) {
    if (typeof args[filter] === 'string') query.set(filter, args[filter])
  }
  const bugs = await call('GET', `/agent/bugs${query.size ? `?${query}` : ''}`)
  if (args.json) {
    process.stdout.write(`${JSON.stringify(bugs, null, 2)}\n`)
  } else if (!bugs.length) {
    process.stdout.write('No bugs.\n')
  } else {
    for (const bug of bugs) {
      process.stdout.write(`${bug.status}\t${bug.severity}\t${bug.project}\t${bug.id}\t${bug.title}\n`)
    }
  }
  process.exit(0)
}

if (args.id) {
  const bug = await call('PATCH', `/agent/bugs/${encodeURIComponent(text(args.id))}/status`, {
    status: text(args.status) || 'resolved',
  })
  process.stdout.write(`Status updated ${bug.id}: ${bug.project} / ${bug.title} → ${bug.status}\n`)
} else {
  const payload = await call('POST', '/agent/bugs', {
    project: text(args.project),
    title: text(args.title),
    description: text(args.description) || text(args.desc),
    status: text(args.status) || 'open',
    severity: text(args.severity) || 'medium',
  })
  const bug = payload?.bug ?? payload
  process.stdout.write(`Reported bug ${bug.id}: ${bug.project} / ${bug.title} → ${bug.status}\n`)
}
