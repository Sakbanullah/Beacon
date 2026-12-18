/** Agent reporting with per-agent hashed bearer credentials and project binding. */
const { sendJson, sendError, readJson } = require('../lib/http.js')
const { validateBug } = require('../lib/validation.js')
const { hashSecret } = require('../lib/tokens.js')
const { toPublicBug } = require('../lib/bugMapper.js')
const { logActivity } = require('../lib/audit.js')

async function findAgent(db, providedKey) {
  if (!providedKey) return null
  const rows = await db.withClient(async (client) => {
    const result = await client.query(
      `select id, name, allowed_projects
         from public.agent_credentials
        where token_hash = $1 and active = true and revoked_at is null`,
      [hashSecret(providedKey)],
    )
    if (result.rows[0]) {
      await client.query('update public.agent_credentials set last_used_at = now() where id = $1', [result.rows[0].id])
    }
    return result.rows
  })
  return rows[0] ?? null
}

async function handleAgentBugs(req, res, { supabase, db, config, requestId }) {
  const agent = await findAgent(db, req.headers['x-beacon-agent-key'])
  if (!agent) return sendError(res, 401, 'unauthenticated', 'Invalid agent key.', { requestId })
  if (req.method !== 'POST') return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })

  const body = await readJson(req, config.bodyLimitBytes)
  const checked = validateBug(body)
  if (!checked.valid) {
    return sendError(res, 422, 'validation_failed', 'Some fields are invalid.', {
      fieldErrors: checked.errors,
      requestId,
    })
  }
  const allowed = (agent.allowed_projects ?? []).includes(checked.value.project)
  if (!allowed) {
    return sendError(res, 403, 'forbidden', 'Agent is not allowed to report for this project.', { requestId })
  }

  const { data, error } = await supabase
    .from('bugs')
    .insert({ ...checked.value, source: 'agent' })
    .select()
    .single()
  if (error) return sendError(res, 500, 'internal', 'Internal server error.', { requestId })
  await logActivity(supabase, {
    actor: 'agent',
    action: 'created',
    entity: 'bug',
    entityId: data.id,
    message: data.title,
    metadata: { agentId: agent.id, agentName: agent.name },
  })
  return sendJson(res, 201, { bug: toPublicBug({ ...data, bug_notes: [] }) })
}

module.exports = { handleAgentBugs }
