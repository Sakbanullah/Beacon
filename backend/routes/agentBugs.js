/** Agent reporting and status updates with per-agent hashed bearer credentials and project binding. */
const { sendJson, sendError, readJson } = require('../lib/http.js')
const { validateBug, STATUSES } = require('../lib/validation.js')
const { hashSecret } = require('../lib/tokens.js')
const { toPublicBug } = require('../lib/bugMapper.js')
const { logActivity } = require('../lib/audit.js')

async function findAgent(db, providedKey) {
  if (!providedKey) return null
  const { rows } = await db.withClient(async (client) => {
    const result = await client.query(
      `select id, name, allowed_projects
         from public.agent_credentials
        where token_hash = $1 and active = true and revoked_at is null`,
      [hashSecret(providedKey)],
    )
    if (result.rows[0]) {
      await client.query('update public.agent_credentials set last_used_at = now() where id = $1', [result.rows[0].id])
    }
    return result
  })
  return rows[0] ?? null
}

async function createAgentBug(req, res, { db, bugs, config, requestId, agent }) {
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

  const row = await bugs.createBug(checked.value, 'agent')
  await logActivity(db, {
    actor: 'agent',
    action: 'created',
    entity: 'bug',
    entityId: row.id,
    message: row.title,
    metadata: { agentId: agent.id, agentName: agent.name },
  })
  return sendJson(res, 201, { bug: toPublicBug({ ...row, bug_notes: [] }) })
}

async function listAgentBugs(req, res, { bugs, requestId, agent }) {
  const url = new URL(req.url, 'http://localhost')
  const allowed = agent.allowed_projects ?? []
  const project = url.searchParams.get('project')
  if (project && !allowed.includes(project)) {
    return sendError(res, 403, 'forbidden', 'Agent is not allowed to read bugs for this project.', { requestId })
  }
  const rows = await bugs.listBugs({
    status: url.searchParams.get('status'),
    severity: url.searchParams.get('severity'),
    search: url.searchParams.get('search'),
    sort: url.searchParams.get('sort') ?? 'updated_at',
    order: url.searchParams.get('order') === 'asc' ? 'asc' : 'desc',
    projects: project ? [project] : allowed,
  })
  return sendJson(res, 200, rows)
}

async function setAgentBugStatus(req, res, { db, bugs, config, requestId, agent, id }) {
  const body = await readJson(req, config.bodyLimitBytes)
  if (!STATUSES.includes(body?.status)) {
    return sendError(res, 422, 'validation_failed', 'Choose a valid status.', {
      fieldErrors: { status: 'Choose a valid status.' },
      requestId,
    })
  }
  const current = await bugs.getBug(id)
  if (!current) return sendError(res, 404, 'not_found', 'Bug not found.', { requestId })
  if (!(agent.allowed_projects ?? []).includes(current.project)) {
    return sendError(res, 403, 'forbidden', 'Agent is not allowed to modify bugs for this project.', { requestId })
  }
  const bug = await bugs.setBugStatus(id, body.status)
  await logActivity(db, {
    actor: 'agent',
    action: 'statusChanged',
    entity: 'bug',
    entityId: bug.id,
    message: `${bug.title} → ${body.status}`,
    metadata: { agentId: agent.id, agentName: agent.name },
  })
  return sendJson(res, 200, bug)
}

async function handleAgentBugs(req, res, ctx) {
  const { requestId } = ctx
  const agent = await findAgent(ctx.db, req.headers['x-beacon-agent-key'])
  if (!agent) return sendError(res, 401, 'unauthenticated', 'Invalid agent key.', { requestId })

  const segments = ctx.pathname.split('/').filter(Boolean)
  if (req.method === 'GET' && segments.length === 3) {
    return listAgentBugs(req, res, { ...ctx, agent })
  }
  if (req.method === 'POST' && segments.length === 3) {
    return createAgentBug(req, res, { ...ctx, agent })
  }
  if (req.method === 'PATCH' && segments.length === 5 && segments[4] === 'status') {
    return setAgentBugStatus(req, res, { ...ctx, agent, id: segments[3] })
  }
  return sendError(res, 404, 'not_found', 'Endpoint not found.', { requestId })
}

module.exports = { handleAgentBugs, findAgent }
