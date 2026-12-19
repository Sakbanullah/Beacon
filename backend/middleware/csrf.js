/** CSRF middleware for state-changing requests. */
const { sendError, safeEqual, parseCookies } = require('../lib/http.js')
const { hashSecret } = require('../lib/tokens.js')

function requireCsrf(request, res, requestId, session, csrfHash) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return true
  if (request.url?.startsWith('/api/auth/login')) return true
  if (request.url?.startsWith('/api/agent/')) return true
  if (!session) {
    sendError(res, 401, 'unauthenticated', 'Authentication required.', { requestId })
    return false
  }
  const cookies = parseCookies(request)
  const token = request.headers['x-csrf-token']
  if (!safeEqual(token, cookies.beacon_csrf) || !safeEqual(csrfHash, hashSecret(cookies.beacon_csrf))) {
    sendError(res, 403, 'csrf_failed', 'Invalid or missing CSRF token.', { requestId })
    return false
  }
  return true
}

module.exports = { requireCsrf }
