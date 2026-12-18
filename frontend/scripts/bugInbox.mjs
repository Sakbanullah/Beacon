/**
 * File-backed inbox for agent-reported bugs.
 *
 * Agents on other projects run scripts/report-bug.mjs, which writes one JSON
 * file per bug into .beacon/inbox/. While the Beacon dev server is running,
 * Vite serves those files at /api/bugs/inbox and the browser imports them
 * through the normal bug service. Files stay until acknowledged, so reports
 * survive a closed dev server.
 */
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateBug } from '../src/lib/validation.js'

const INBOX_DIR = fileURLToPath(new URL('../.beacon/inbox/', import.meta.url))
const ID_RE = /^[a-zA-Z0-9-]+$/

/** Validate and enqueue one bug report. Returns `{ bug }` or `{ errors }`. */
export async function enqueueBug(input) {
  const { valid, errors, value } = validateBug(input)
  if (!valid) return { errors }
  const id = `bug-${randomUUID()}`
  await mkdir(INBOX_DIR, { recursive: true })
  await writeFile(path.join(INBOX_DIR, `${id}.json`), JSON.stringify({ id, ...value }), 'utf8')
  return { bug: { id, ...value } }
}

/** Read all valid reports, oldest file first. Invalid files are skipped. */
export async function readInbox() {
  let files
  try {
    files = await readdir(INBOX_DIR)
  } catch {
    return []
  }
  const items = []
  for (const file of files.filter((name) => name.endsWith('.json')).sort()) {
    try {
      const raw = JSON.parse(await readFile(path.join(INBOX_DIR, file), 'utf8'))
      const { valid, value } = validateBug(raw)
      if (!valid) continue
      items.push({ id: file.slice(0, -5), ...value })
    } catch {
      // Skip unreadable files; the agent can re-report.
    }
  }
  return items
}

/** Remove one report after the browser imported it. */
export async function ackInbox(id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return false
  try {
    await unlink(path.join(INBOX_DIR, `${id}.json`))
    return true
  } catch {
    return false
  }
}
