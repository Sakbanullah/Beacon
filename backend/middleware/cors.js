/** CORS middleware with explicit origin allowlist. */
const { sendError } = require('../lib/http.js')

function cors(config) {
  /** @returns {boolean} true when the request may continue. */
  return (request, res) => {
    const origin = request.headers.origin
    const allowed = config.allowedOrigins.includes(origin)
    if (origin && allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, X-Beacon-Agent-Key, X-Request-Id')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
    }
    if (request.method === 'OPTIONS') {
      if (!allowed) sendError(res, 403, 'forbidden', 'Origin not allowed.')
      else {
        res.writeHead(204)
        res.end()
      }
      return false
    }
    if (origin && !allowed) {
      sendError(res, 403, 'forbidden', 'Origin not allowed.')
      return false
    }
    return true
  }
}

module.exports = { cors }
