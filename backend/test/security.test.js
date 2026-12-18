const test = require('node:test')
const assert = require('node:assert/strict')
const { generateSecret, hashSecret } = require('../lib/tokens.js')
const { validateBug, validateBugNote } = require('../lib/validation.js')
const { safeEqual } = require('../lib/http.js')

function response() {
  const res = { statusCode: null, code: null }
  res.getHeader = () => []
  res.setHeader = () => {}
  res.writeHead = (status) => { res.statusCode = status }
  res.end = () => {}
  return res
}

test('validateBug mirrors frontend rules', () => {
  assert.equal(validateBug({ project: 'Gawe', title: 'Login 500' }).valid, true)
  assert.equal(validateBug({ project: 'X', title: 'Login 500' }).errors.project, 'Project must be at least 2 characters.')
  assert.equal(validateBug({ project: 'Gawe', title: 'x' }).errors.title, 'Title must be at least 3 characters.')
  assert.equal(validateBug({ project: 'Gawe', title: 'Valid bug', status: 'unknown' }).value.status, 'open')
})

test('validateBugNote requires non-empty body', () => {
  assert.equal(validateBugNote({ body: '' }).valid, false)
  assert.equal(validateBugNote({ body: 'confirmed' }).valid, true)
})

test('safeEqual checks strings in constant time', () => {
  assert.equal(safeEqual('same', 'same'), true)
  assert.equal(safeEqual('same', 'different'), false)
  assert.equal(safeEqual(null, 'same'), false)
})

test('generateSecret hashes are unique and one-way', () => {
  const a = generateSecret()
  const b = generateSecret()
  assert.notEqual(a, b)
  assert.notEqual(hashSecret(a), a)
  assert.equal(hashSecret(a).length, 64)
})

test('agent credential lookup hashes the provided token', async () => {
  const { handleAgentBugs } = require('../routes/agentBugs.js')
  const calls = []
  const db = {
    withClient: async (fn) => fn({
      query: async (sql, params = []) => {
        calls.push({ sql, params })
        return { rows: [] }
      },
    }),
  }
  const res = response()
  await handleAgentBugs(
    { method: 'POST', headers: { 'x-beacon-agent-key': 'agent-token' } },
    res,
    { db, config: { bodyLimitBytes: 1000 }, requestId: 'req', supabase: {} },
  )
  assert.equal(res.statusCode, 401)
  assert.equal(calls[0].params[0], hashSecret('agent-token'))
})
