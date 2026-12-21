import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeRedirectPath } from '../src/lib/navigation.js'

test('safeRedirectPath accepts same-origin absolute paths', () => {
  assert.equal(safeRedirectPath('/services/svc-1?tab=checks'), '/services/svc-1?tab=checks')
  assert.equal(safeRedirectPath('/'), '/')
})

test('safeRedirectPath rejects external, protocol-relative and non-string values', () => {
  assert.equal(safeRedirectPath('https://evil.example/'), '/')
  assert.equal(safeRedirectPath('//evil.example/'), '/')
  assert.equal(safeRedirectPath('services'), '/')
  assert.equal(safeRedirectPath(undefined), '/')
  assert.equal(safeRedirectPath(null), '/')
})
