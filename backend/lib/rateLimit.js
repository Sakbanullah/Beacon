/** Rate limiter backed by PostgreSQL so limits are shared across instances. */
function rateLimit(db, key, { limit, windowMs }) {
  if (!db) return Promise.resolve(true)
  if (!Number.isInteger(limit) || limit < 1) throw new Error('rateLimit limit must be a positive integer')
  if (!Number.isInteger(windowMs) || windowMs < 1000) throw new Error('rateLimit windowMs must be at least 1000ms')
  return db.withClient(async (client) => {
    const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs)
    const result = await client.query(
      `insert into public.rate_limit_counters (bucket_key, window_started_at, hits)
       values ($1, $2, 1)
       on conflict (bucket_key, window_started_at)
       do update set hits = public.rate_limit_counters.hits + 1
       returning hits`,
      [key, windowStart],
    )
    return Number(result.rows[0].hits) <= limit
  })
}

module.exports = { rateLimit }
