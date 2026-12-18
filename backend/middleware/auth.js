/** Strict session authentication middleware for all protected API routes. */
const { parseCookies, sendError } = require('../lib/http.js')

function sessionTokenFromRequest(req) {
  return parseCookies(req).beacon_session ?? null
}

function requireAuth(sessions) {
  return async (req, res, ctx) => {
    const session = await sessions.getSession(sessionTokenFromRequest(req))
    if (!session) {
      sendError(res, 401, 'unauthenticated', 'Authentication required.', { requestId: ctx.requestId })
      return null
    }
    return session
  }
}

module.exports = { requireAuth }
