const test = require('node:test')
const assert = require('node:assert/strict')
const { loadCreateWorker, buildEnv, createFakeDb, jsonRequest } = require('./workerHarness.js')

const okBug = {
  id: '11111111-1111-4111-8111-111111111111',
  project: 'Gawe',
  title: 'Login returns 500',
  description: 'Steps: open login. Expected: 200. Actual: 500.',
  status: 'open',
  severity: 'high',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  notes: [],
}

async function stubbedWorker(deps = {}) {
  const createWorker = await loadCreateWorker()
  return createWorker(deps)
}

function agentDb(extra = async () => undefined) {
  const db = createFakeDb()
  const baseDb = createFakeDb()
  db.withClient = async (fn) => fn({
    query: async (sql, params = []) => {
      if (String(sql).includes('rate_limit_counters')) return baseDb.withClient((c) => c.query(sql, params))
      if (String(sql).includes('agent_credentials')) {
        return { rows: [{ id: 'agent-1', name: 'gawe-agent', allowed_projects: ['Gawe'] }] }
      }
      const custom = await extra(sql, params)
      return custom ?? { rows: [], rowCount: 1 }
    },
  })
  return db
}

test('worker agent list returns only allowed projects and passes filters through', async () => {
  const queries = []
  const w = await stubbedWorker({
    db: agentDb(),
    bugs: {
      listBugs: async (query) => {
        queries.push(query)
        return [okBug]
      },
    },
  })

  const res = await w.fetch(
    jsonRequest('/api/agent/bugs?status=open&search=login', { headers: { 'X-Beacon-Agent-Key': 'valid-key' } }),
    buildEnv(),
    {},
  )
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), [okBug])
  assert.deepEqual(queries[0], {
    status: 'open',
    severity: null,
    search: 'login',
    sort: 'updated_at',
    order: 'desc',
    projects: ['Gawe'],
  })

  const forbidden = await w.fetch(
    jsonRequest('/api/agent/bugs?project=TryoutSim', { headers: { 'X-Beacon-Agent-Key': 'valid-key' } }),
    buildEnv(),
    {},
  )
  assert.equal(forbidden.status, 403)
  assert.equal((await forbidden.json()).error.code, 'forbidden')
  assert.equal(queries.length, 1)
})

test('worker agent status update resolves a bug in an allowed project and logs agent actor', async () => {
  const logged = []
  const db = agentDb(async (sql, params) => {
    if (String(sql).includes('activity_log')) {
      logged.push({ sql: String(sql), params })
    }
  })
  const statusCalls = []
  const w = await stubbedWorker({
    db,
    bugs: {
      getBug: async () => ({ ...okBug, status: 'open' }),
      setBugStatus: async (id, status) => {
        statusCalls.push({ id, status })
        return { ...okBug, status }
      },
    },
  })
  const res = await w.fetch(
    jsonRequest(`/api/agent/bugs/${okBug.id}/status`, {
      method: 'PATCH',
      body: { status: 'resolved' },
      headers: { 'X-Beacon-Agent-Key': 'valid-key' },
    }),
    buildEnv(),
    {},
  )
  assert.equal(res.status, 200)
  assert.equal((await res.json()).status, 'resolved')
  assert.deepEqual(statusCalls, [{ id: okBug.id, status: 'resolved' }])
  assert.equal(logged.length, 1)
  assert.equal(logged[0].params[0], 'agent')
  assert.equal(logged[0].params[1], 'statusChanged')
  assert.equal(logged[0].params[2], 'bug')
  assert.ok(logged[0].params[5].includes('gawe-agent'))
})

test('worker agent status update rejects invalid status and disallowed projects', async () => {
  const db = agentDb()
  const w = await stubbedWorker({
    db,
    bugs: { getBug: async () => ({ ...okBug, project: 'TryoutSim' }), setBugStatus: async () => { throw new Error('must not be called') } },
  })
  const badStatus = await w.fetch(
    jsonRequest(`/api/agent/bugs/${okBug.id}/status`, {
      method: 'PATCH',
      body: { status: 'unknown' },
      headers: { 'X-Beacon-Agent-Key': 'valid-key' },
    }),
    buildEnv(),
    {},
  )
  assert.equal(badStatus.status, 422)
  assert.equal((await badStatus.json()).error.fieldErrors.status, 'Choose a valid status.')

  const forbidden = await w.fetch(
    jsonRequest(`/api/agent/bugs/${okBug.id}/status`, {
      method: 'PATCH',
      body: { status: 'resolved' },
      headers: { 'X-Beacon-Agent-Key': 'valid-key' },
    }),
    buildEnv(),
    {},
  )
  assert.equal(forbidden.status, 403)
  assert.equal((await forbidden.json()).error.code, 'forbidden')
})
