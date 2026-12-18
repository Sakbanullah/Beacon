/** Bug handlers backed by Supabase PostgREST, matching frontend bugService shape. */
const { sendJson, sendError, readJson } = require('../lib/http.js')
const { validateBug, validateBugNote, STATUSES } = require('../lib/validation.js')
const { toPublicBug, toPublicNote } = require('../lib/bugMapper.js')
const { logActivity } = require('../lib/audit.js')

function requireSession(req, res, requestId) {
  const cookieHeader = req.headers.cookie ?? ''
  if (!cookieHeader.includes('beacon_session=') || !cookieHeader.includes('beacon_csrf=')) {
    sendError(res, 401, 'unauthenticated', 'Authentication required.', { requestId })
    return null
  }
  return true
}

function escapeFilter(value) {
  return String(value).replace(/([%,.\\])/g, '\\$1')
}

async function handleBugs(req, res, { supabase, config, pathname, requestId }) {
  if (!requireSession(req, res, requestId)) return

  const segments = pathname.split('/').filter(Boolean)
  const id = segments[2]
  const action = segments[3]

  if (req.method === 'GET' && !id) {
    let query = supabase.from('bugs').select('*, bug_notes(*)')
    const url = new URL(req.url, 'http://localhost')
    const status = url.searchParams.get('status')
    const project = url.searchParams.get('project')
    const search = url.searchParams.get('search')
    const sort = url.searchParams.get('sort') ?? 'updated_at'
    const order = url.searchParams.get('order') === 'asc'
    const columnMap = {
      title: 'title',
      project: 'project',
      status: 'status',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
    if (status && STATUSES.includes(status)) query = query.eq('status', status)
    if (project) query = query.eq('project', project)
    if (search) {
      const term = escapeFilter(search)
      query = query.or(`title.ilike.*${term}*,description.ilike.*${term}*`)
    }
    const { data, error } = await query.order(columnMap[sort] ?? 'updated_at', { ascending: order })
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    return sendJson(res, 200, (data ?? []).map(toPublicBug))
  }

  if (req.method === 'GET' && id) {
    const { data, error } = await supabase.from('bugs').select('*, bug_notes(*)').eq('id', id).maybeSingle()
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    if (!data) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    return sendJson(res, 200, toPublicBug(data))
  }

  if (req.method === 'POST' && !id) {
    const body = await readJson(req, config.bodyLimitBytes)
    const checked = validateBug(body)
    if (!checked.valid) return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', { fieldErrors: checked.errors, requestId })
    const { data, error } = await supabase
      .from('bugs')
      .insert({ ...checked.value, source: 'manual' })
      .select()
      .single()
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    await logActivity(supabase, { actor: 'owner', action: 'created', entity: 'bug', entityId: data.id, message: data.title })
    return sendJson(res, 201, { bug: toPublicBug({ ...data, bug_notes: [] }) })
  }

  if (req.method === 'PUT' && id) {
    const body = await readJson(req, config.bodyLimitBytes)
    const checked = validateBug(body)
    if (!checked.valid) return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', { fieldErrors: checked.errors, requestId })
    const { data, error } = await supabase
      .from('bugs')
      .update({ ...checked.value, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*, bug_notes(*)')
      .maybeSingle()
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    if (!data) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(supabase, { actor: 'owner', action: 'updated', entity: 'bug', entityId: data.id, message: data.title })
    return sendJson(res, 200, { bug: toPublicBug(data) })
  }

  if (req.method === 'PATCH' && id && action === 'status') {
    const body = await readJson(req, config.bodyLimitBytes)
    if (!STATUSES.includes(body.status)) {
      return sendError(res, 422, 'validation_failed', 'Choose a valid status.', { fieldErrors: { status: 'Choose a valid status.' }, requestId })
    }
    const { data, error } = await supabase
      .from('bugs')
      .update({ status: body.status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*, bug_notes(*)')
      .maybeSingle()
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    if (!data) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(supabase, { actor: 'owner', action: 'statusChanged', entity: 'bug', entityId: data.id, message: `${data.title} → ${body.status}` })
    return sendJson(res, 200, toPublicBug(data))
  }

  if (req.method === 'POST' && id && action === 'notes') {
    const body = await readJson(req, config.bodyLimitBytes)
    const checked = validateBugNote(body)
    if (!checked.valid) return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', { fieldErrors: checked.errors, requestId })
    const { data, error } = await supabase
      .from('bug_notes')
      .insert({ bug_id: id, body: checked.value.body })
      .select()
      .single()
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    await supabase.from('bugs').update({ updated_at: new Date().toISOString() }).eq('id', id)
    await logActivity(supabase, { actor: 'owner', action: 'noteAdded', entity: 'bug', entityId: id })
    return sendJson(res, 201, { note: toPublicNote(data) })
  }

  if (req.method === 'DELETE' && id) {
    const { data, error } = await supabase.from('bugs').delete().eq('id', id).select('id').maybeSingle()
    if (error) return sendError(res, 500, 'internal', error.message, { requestId })
    if (!data) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
    await logActivity(supabase, { actor: 'owner', action: 'deleted', entity: 'bug', entityId: data.id })
    res.writeHead(204)
    return res.end()
  }

  return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
}

module.exports = { handleBugs }
