/** Append a non-blocking audit record through the same Supabase PostgreSQL database. */
async function logActivity(db, { actor, action, entity, entityId = null, message = null, metadata = {} }) {
  try {
    await db.withClient(async (client) => {
      await client.query(
        `insert into public.activity_log (actor, action, entity, entity_id, message, metadata)
         values ($1, $2, $3, $4, $5, $6::jsonb)`,
        [actor, action, entity, entityId, message, JSON.stringify(metadata ?? {})],
      )
    })
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', message: 'Audit log write failed.', detail: error?.message ?? 'unknown' }))
  }
}

module.exports = { logActivity }
