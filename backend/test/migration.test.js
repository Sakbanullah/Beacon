const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')

const ROOT = path.resolve(__dirname, '..')
const UP = path.join(ROOT, 'migrations', '002_security.up.sql')
const DOWN = path.join(ROOT, 'migrations', '002_security.down.sql')

test('security migration creates required tables with RLS and no destructive statements', () => {
  const up = fs.readFileSync(UP, 'utf8').toLowerCase()
  assert.match(up, /create table if not exists public\.beacon_sessions/)
  assert.match(up, /create table if not exists public\.agent_credentials/)
  assert.match(up, /create table if not exists public\.rate_limit_counters/)
  assert.match(up, /alter table public\.beacon_sessions enable row level security/)
  assert.match(up, /alter table public\.agent_credentials enable row level security/)
  assert.match(up, /alter table public\.rate_limit_counters enable row level security/)
  assert.match(up, /using \(false\) with check \(false\)/)
  assert.doesNotMatch(up, /\bdrop table\b/)
  assert.doesNotMatch(up, /\btruncate\b/)
})

test('security rollback only removes objects created by migration 002', () => {
  const down = fs.readFileSync(DOWN, 'utf8').toLowerCase()
  for (const table of ['rate_limit_counters', 'agent_credentials', 'beacon_sessions']) {
    assert.match(down, new RegExp(`drop table if exists public\\.${table}`))
  }
  assert.doesNotMatch(down, /public\.bugs/)
  assert.doesNotMatch(down, /public\.bug_notes/)
  assert.doesNotMatch(down, /public\.activity_log/)
})
