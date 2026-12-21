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

test('validateBug keeps a valid severity and defaults unknown values to medium', () => {
  assert.equal(validateBug({ project: 'Gawe', title: 'Login 500', severity: 'critical' }).value.severity, 'critical')
  assert.equal(validateBug({ project: 'Gawe', title: 'Login 500', severity: 'low' }).value.severity, 'low')
  assert.equal(validateBug({ project: 'Gawe', title: 'Login 500' }).value.severity, 'medium')
  assert.equal(validateBug({ project: 'Gawe', title: 'Login 500', severity: 'urgent' }).value.severity, 'medium')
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
