/** Append a non-blocking audit record. Never include secrets in metadata. */
async function logActivity(supabase, { actor, action, entity, entityId = null, message = null, metadata = {} }) {
  try {
    await supabase.from('activity_log').insert({
      actor,
      action,
      entity,
      entity_id: entityId,
      message,
      metadata,
    })
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', message: 'Audit log write failed.', detail: error?.message ?? 'unknown' }))
  }
}

module.exports = { logActivity }
