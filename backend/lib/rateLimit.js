/** Simple in-memory rate limiter. Fine for a single-instance dev API. */
const hits = new Map()

function rateLimit(key, { limit, windowMs }) {
  const now = Date.now()
  const bucket = hits.get(key) ?? []
  const recent = bucket.filter((time) => now - time < windowMs)
  if (recent.length >= limit) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  return true
}

module.exports = { rateLimit }
