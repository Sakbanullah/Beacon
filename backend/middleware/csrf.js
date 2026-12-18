/** CSRF middleware for state-changing requests. */
const { sendError, safeEqual, parseCookies } = require('../lib/http.js')
const { getSession } = require('../lib/sessions.js')

function requireCsrf(req, res, requestId) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return true
  if (req.url?.startsWith('/api/auth/login')) return true
  if (req.url?.startsWith('/api/agent/')) return true
  const cookies = parseCookies(req)
  const token = req.headers['x-csrf-token']
  const session = getSession(cookies.beacon_session)
  if (!session || !safeEqual(token, cookies.beacon_csrf) || !safeEqual(cookies.beacon_csrf, session.csrfToken)) {
    sendError(res, 403, 'csrf_failed', 'Invalid or missing CSRF token.', { requestId })
    return false
  }
  return true
}

module.exports = { requireCsrf }
