#!/usr/bin/env node
/**
 * Report a confirmed bug to the Beacon bug log from any project.
 *
 * Usage:
 *   node D:\Beacon\frontend\scripts\report-bug.mjs \
 *     --project "Gawe" \
 *     --title "Login returns 500" \
 *     --description "Steps: ... Expected: ... Actual: ... Error: ..."
 *
 * Optional: --status open|in_progress|resolved (default open)
 * Optional: --severity critical|high|medium|low (default medium)
 */
import { enqueueBug } from './bugInbox.mjs'

const HELP = `Usage: node scripts/report-bug.mjs --project <name> --title <title> [--description <text>] [--status open|in_progress|resolved] [--severity critical|high|medium|low]`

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

const args = parseArgs(process.argv.slice(2))

if (args.help) {
  process.stdout.write(`${HELP}\n`)
  process.exit(0)
}

const text = (value) => (typeof value === 'string' ? value : '')

const input = {
  project: text(args.project),
  title: text(args.title),
  description: text(args.description) || text(args.desc),
  status: text(args.status) || 'open',
  severity: text(args.severity) || 'medium',
}

const result = await enqueueBug(input)

if (result.errors) {
  for (const [field, message] of Object.entries(result.errors)) {
    process.stderr.write(`${field}: ${message}\n`)
  }
  process.stderr.write(`${HELP}\n`)
  process.exit(1)
}

process.stdout.write(`Queued bug for ${result.bug.project}: ${result.bug.title} (${result.bug.id})\n`)
