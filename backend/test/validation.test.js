const test = require('node:test')
const assert = require('node:assert/strict')
const { validateBug, validateBugNote } = require('../lib/validation.js')
const { safeEqual } = require('../lib/http.js')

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
