/** PostgreSQL-backed bug repository matching the frontend bugService shape. */
const { toPublicBug } = require('./bugMapper.js')

const COLUMN_MAP = {
  title: 'title',
  project: 'project',
  status: 'status',
  severity: 'severity',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
}

function escapeLike(value) {
  return String(value).replace(/([\\%_.])/g, '\\$1')
}

function notesAggregate() {
  return `coalesce(json_agg(json_build_object(
    'id', n.id, 'body', n.body, 'created_at', n.created_at
  ) order by n.created_at, n.id) filter (where n.id is not null), '[]'::json) as bug_notes`
}

function createBugRepository(db) {
  async function listBugs(query = {}) {
    const clauses = []
    const params = []
    if (query.status) {
      params.push(query.status)
      clauses.push(`b.status = $${params.length}`)
    }
    if (query.project) {
      params.push(query.project)
      clauses.push(`b.project = $${params.length}`)
    }
    if (Array.isArray(query.projects)) {
      params.push(query.projects)
      clauses.push(`b.project = any($${params.length})`)
    }
    if (query.severity) {
      params.push(query.severity)
      clauses.push(`b.severity = $${params.length}`)
    }
    if (query.search) {
      params.push(`%${escapeLike(query.search)}%`)
      clauses.push(`(b.title ilike $${params.length} escape '\\' or b.description ilike $${params.length} escape '\\')`)
    }
    const where = clauses.length ? `where ${clauses.join(' and ')}` : ''
    const orderColumn = COLUMN_MAP[query.sort] ?? 'updated_at'
    const direction = query.order === 'asc' ? 'asc' : 'desc'
    const { rows } = await db.withClient(async (client) => client.query(
      `select b.*, ${notesAggregate()}
         from public.bugs b
         left join public.bug_notes n on n.bug_id = b.id
         ${where}
        group by b.id
        order by b.${orderColumn} ${direction}`,
      params,
    ))
    return rows.map(toPublicBug)
  }

  async function getBug(id) {
    const { rows } = await db.withClient(async (client) => client.query(
      `select b.*, ${notesAggregate()}
         from public.bugs b
         left join public.bug_notes n on n.bug_id = b.id
        where b.id = $1
        group by b.id`,
      [id],
    ))
    return rows[0] ? toPublicBug(rows[0]) : null
  }

  async function createBug(value, source) {
    const { rows } = await db.withClient(async (client) => client.query(
      `insert into public.bugs (project, title, description, status, severity, source)
       values ($1, $2, $3, $4, $5, $6)
       returning *`,
      [value.project, value.title, value.description, value.status, value.severity, source],
    ))
    return rows[0]
  }

  async function updateBug(id, value) {
    const { rows } = await db.withClient(async (client) => client.query(
      `update public.bugs
          set project=$1, title=$2, description=$3, status=$4, severity=$5, updated_at=now()
        where id=$6
        returning *`,
      [value.project, value.title, value.description, value.status, value.severity, id],
    ))
    if (!rows[0]) return null
    return getBug(id)
  }

  async function setBugStatus(id, status) {
    const { rowCount } = await db.withClient(async (client) => client.query(
      `update public.bugs set status=$1, updated_at=now() where id=$2`,
      [status, id],
    ))
    if (!rowCount) return null
    return getBug(id)
  }

  async function addBugNote(id, body) {
    const { rows } = await db.withClient(async (client) => {
      const note = await client.query(
        `insert into public.bug_notes (bug_id, body) values ($1, $2) returning *`,
        [id, body],
      )
      await client.query(`update public.bugs set updated_at=now() where id=$1`, [id])
      return note
    })
    return rows[0]
  }

  async function deleteBug(id) {
    const { rowCount } = await db.withClient(async (client) => client.query(
      `delete from public.bugs where id=$1`,
      [id],
    ))
    return rowCount === 1
  }

  return { listBugs, getBug, createBug, updateBug, setBugStatus, addBugNote, deleteBug }
}

module.exports = { createBugRepository, escapeLike }
