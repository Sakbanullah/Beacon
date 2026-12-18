/** Local-only request guard for Vite dev endpoints. */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

function isLocalRequest(req) {
  const host = String(req.headers.host ?? '').split(':')[0].toLowerCase()
  if (!LOCAL_HOSTS.has(host)) return false
  const origin = req.headers.origin
  if (!origin) return true
  try {
    const url = new URL(origin)
    return LOCAL_HOSTS.has(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

module.exports = { isLocalRequest }
