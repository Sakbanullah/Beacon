import assert from 'node:assert/strict'
import test from 'node:test'
import {
  effectiveSeverity,
  filterFindings,
  paginateFindings,
  projectOptions,
} from '../src/lib/findingFilters.js'

const findings = [
  { id: '1', project: 'AgroLedger', title: 'Broken export', description: 'CSV export fails', severity: 'critical', status: 'open' },
  { id: '2', project: 'AgroLedger', title: 'Minor copy issue', description: 'Typo on dashboard', severity: 'low', status: 'resolved' },
  { id: '3', project: 'TryoutSim', title: 'Broken export', description: 'CSV export fails', severity: 'critical', status: 'in_progress' },
  { id: '4', project: 'Gawe', title: 'Legacy finding', description: 'No severity on record', status: 'open' },
  { id: '5', project: 'AgroLedger', title: 'Token refresh', description: 'Refresh flow', severity: 'medium', status: 'in_progress', notes: [{ body: 'recovery token' }] },
  { id: '6', project: 'TryoutSim', title: 'Token refresh', description: 'Refresh flow', severity: 'medium', status: 'in_progress' },
]

const ids = (list) => list.map((f) => f.id)

test('no filters return all findings', () => {
  assert.deepEqual(ids(filterFindings(findings)), ['1', '2', '3', '4', '5', '6'])
})

test('project only filters by exact project', () => {
  assert.deepEqual(ids(filterFindings(findings, { project: 'AgroLedger' })), ['1', '2', '5'])
})

test('severity only spans multiple projects', () => {
  assert.deepEqual(ids(filterFindings(findings, { severity: 'critical' })), ['1', '3'])
})

test('project and severity combine with AND logic', () => {
  assert.deepEqual(ids(filterFindings(findings, { project: 'AgroLedger', severity: 'critical' })), ['1'])
})

test('no matching combination returns an empty list', () => {
  assert.deepEqual(filterFindings(findings, { project: 'Gawe', severity: 'low' }), [])
})

test('one project can contain multiple severities', () => {
  assert.deepEqual(ids(filterFindings(findings, { project: 'AgroLedger', severity: 'low' })), ['2'])
  assert.deepEqual(ids(filterFindings(findings, { project: 'AgroLedger', severity: 'medium' })), ['5'])
})

test('multiple projects can share the same severity', () => {
  assert.deepEqual(ids(filterFindings(findings, { severity: 'medium' })), ['5', '6'])
})

test('missing and null severities fall back safely', () => {
  assert.equal(effectiveSeverity(findings[3]), 'high')
  assert.equal(effectiveSeverity({ severity: null, status: 'resolved' }), 'low')
  assert.equal(effectiveSeverity({ severity: 'unknown', status: 'in_progress' }), 'medium')
  assert.deepEqual(ids(filterFindings(findings, { severity: 'high' })), ['4'])
})

test('search combines with project, severity and note text', () => {
  assert.deepEqual(ids(filterFindings(findings, { project: 'AgroLedger', severity: 'medium', search: 'refresh' })), ['5'])
  assert.deepEqual(ids(filterFindings(findings, { project: 'TryoutSim', search: 'broken export' })), ['3'])
  assert.deepEqual(ids(filterFindings(findings, { severity: 'medium', search: 'refresh' })), ['5', '6'])
})

test('clearing filters restores the full list', () => {
  assert.deepEqual(ids(filterFindings(findings, { project: '', severity: '', search: '' })), ['1', '2', '3', '4', '5', '6'])
})

test('pagination operates on the filtered result set', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    id: `c${i + 1}`,
    project: i % 2 === 0 ? 'AgroLedger' : 'Gawe',
    title: `Critical ${i + 1}`,
    severity: 'critical',
    status: 'open',
  }))
  const filtered = filterFindings(many, { severity: 'critical', project: 'AgroLedger' })
  assert.equal(filtered.length, 6)
  assert.deepEqual(ids(paginateFindings(filtered, 2, 3).rows), ['c7', 'c9', 'c11'])
  assert.equal(paginateFindings(filtered, 2, 3).pages, 2)
  assert.deepEqual(ids(paginateFindings(filtered, 9, 3).rows), ['c7', 'c9', 'c11'])
})

test('project options merge registered services with loaded findings', () => {
  assert.deepEqual(
    projectOptions([{ project: 'AgroLedger' }, { name: 'Gawe' }], findings, 'Obsolete'),
    ['AgroLedger', 'Gawe', 'Obsolete', 'TryoutSim'],
  )
})
