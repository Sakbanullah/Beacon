/** Bug handlers backed by Supabase PostgreSQL, matching frontend bugService shape. */
const { sendJson, sendError, readJson } = require('../lib/http.js')
const { validateBug, validateBugNote, STATUSES } = require('../lib/validation.js')
const { toPublicBug, toPublicNote } = require('../lib/bugMapper.js')
const { logActivity } = require('../lib/audit.js')

function safeMessage(error) {
  return error?.status === 500 ? 'Internal server error.' : error?.message ?? 'Request failed.'
}

async function handleBugs(req, res, { db, bugs, config, pathname, requestId }) {
  const segments = pathname.split('/').filter(Boolean)
  const id = segments[2]
  const action = segments[3]

  if (req.method === 'GET' && !id) {
    const url = new URL(req.url, 'http://localhost')
    const query = {
      status: url.searchParams.get('status'),
      project: url.searchParams.get('project'),
      severity: url.searchParams.get('severity'),
      search: url.searchParams.get('search'),
      sort: url.searchParams.get('sort') ?? 'updated_at',
      order: url.searchParams.get('order') === 'asc' ? 'asc' : 'desc',
    }
    const rows = await bugs.listBugs(query)
    return sendJson(res, 200, rows)
  }

  if (req.method === 'GET' && id) {
    const bug = await bugs.getBug(id)
    if (!bug) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    return sendJson(res, 200, bug)
  }

  if (req.method === 'POST' && !id) {
    const body = await readJson(req, config.bodyLimitBytes)
    const checked = validateBug(body)
    if (!checked.valid) return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', { fieldErrors: checked.errors, requestId })
    const row = await bugs.createBug(checked.value, 'manual')
    await logActivity(db, { actor: 'owner', action: 'created', entity: 'bug', entityId: row.id, message: row.title })
    return sendJson(res, 201, { bug: toPublicBug({ ...row, bug_notes: [] }) })
  }

  if (req.method === 'PUT' && id) {
    const body = await readJson(req, config.bodyLimitBytes)
    const checked = validateBug(body)
    if (!checked.valid) return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', { fieldErrors: checked.errors, requestId })
    const bug = await bugs.updateBug(id, checked.value)
    if (!bug) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(db, { actor: 'owner', action: 'updated', entity: 'bug', entityId: bug.id, message: bug.title })
    return sendJson(res, 200, { bug })
  }

  if (req.method === 'PATCH' && id && action === 'status') {
    const body = await readJson(req, config.bodyLimitBytes)
    if (!STATUSES.includes(body.status)) {
      return sendError(res, 422, 'validation_failed', 'Choose a valid status.', { fieldErrors: { status: 'Choose a valid status.' }, requestId })
    }
    const bug = await bugs.setBugStatus(id, body.status)
    if (!bug) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(db, { actor: 'owner', action: 'statusChanged', entity: 'bug', entityId: bug.id, message: `${bug.title} → ${body.status}` })
    return sendJson(res, 200, bug)
  }

  if (req.method === 'POST' && id && action === 'notes') {
    const body = await readJson(req, config.bodyLimitBytes)
    const checked = validateBugNote(body)
    if (!checked.valid) return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', { fieldErrors: checked.errors, requestId })
    const note = await bugs.addBugNote(id, checked.value.body)
    if (!note) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(db, { actor: 'owner', action: 'noteAdded', entity: 'bug', entityId: id })
    return sendJson(res, 201, { note: toPublicNote(note) })
  }

  if (req.method === 'DELETE' && id) {
    const deleted = await bugs.deleteBug(id)
    if (!deleted) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(db, { actor: 'owner', action: 'deleted', entity: 'bug', entityId: id })
    res.writeHead(204)
    return res.end()
  }

  return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
}

module.exports = { handleBugs, safeMessage }
