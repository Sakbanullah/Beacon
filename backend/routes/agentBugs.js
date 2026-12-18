/** Agent bug reporting — one shared key, no token management UI. */
const { sendJson, sendError, readJson, safeEqual } = require('../lib/http.js')
const { validateBug } = require('../lib/validation.js')
const { toPublicBug } = require('../lib/bugMapper.js')
const { logActivity } = require('../lib/audit.js')

function requireAgent(req, res, config, requestId) {
  const provided = req.headers['x-beacon-agent-key']
  if (!safeEqual(provided, config.agentKey)) {
    sendError(res, 401, 'unauthenticated', 'Invalid agent key.', { requestId })
    return false
  }
  return true
}

async function handleAgentBugs(req, res, { supabase, config, requestId }) {
  if (!requireAgent(req, res, config, requestId)) return
  if (req.method !== 'POST') {
    return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
  }

  const body = await readJson(req, config.bodyLimitBytes)
  const checked = validateBug(body)
  if (!checked.valid) {
    return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', {
      fieldErrors: checked.errors,
      requestId,
    })
  }

  const { data, error } = await supabase
    .from('bugs')
    .insert({ ...checked.value, source: 'agent' })
    .select()
    .single()
  if (error) return sendError(res, 500, 'internal', error.message, { requestId })
  await logActivity(supabase, { actor: 'agent', action: 'created', entity: 'bug', entityId: data.id, message: data.title })
  return sendJson(res, 201, { bug: toPublicBug({ ...data, bug_notes: [] }) })
}

module.exports = { handleAgentBugs }
