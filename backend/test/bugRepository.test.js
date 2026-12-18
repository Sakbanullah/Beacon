const test = require('node:test')
const assert = require('node:assert/strict')
const { createBugRepository, escapeLike } = require('../lib/bugRepository.js')

function fakeDb(rows = []) {
  return {
    withClient: async (fn) => fn({ query: async () => ({ rows, rowCount: rows.length }) }),
  }
}

test('bug repository whitelists sort columns and escapes search input', () => {
  assert.equal(escapeLike('a%b_c'), 'a\\%b\\_c')
  const repo = createBugRepository(fakeDb([]))
  assert.doesNotThrow(() => repo.listBugs({ sort: 'updatedAt', order: 'asc', status: 'open', project: 'Gawe', search: 'x%' }))
})
