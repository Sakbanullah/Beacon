/** Map Supabase rows to the exact frontend bug contract. */
function toPublicBug(row) {
  if (!row) return null
  return {
    id: row.id,
    project: row.project,
    title: row.title,
    description: row.description ?? '',
    status: row.status,
    severity: row.severity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    notes: (row.bug_notes ?? []).map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.created_at,
    })),
  }
}

function toPublicNote(row) {
  if (!row) return null
  return { id: row.id, body: row.body, createdAt: row.created_at }
}

module.exports = { toPublicBug, toPublicNote }
