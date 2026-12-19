/** Small HTTP helpers used by the backend handlers. */
const { timingSafeEqual } = require('node:crypto')

function sendJson(res, status, value, headers = {}) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...headers,
  })
  res.end(body)
}

function sendError(res, status, code, message, extra = {}) {
  sendJson(res, status, {
    error: {
      code,
      message,
      ...extra,
    },
  })
}

/**
 * Parse the pre-read request body.
 *
 * The body is text captured by lib/httpRequest.js, which works on both Node and
 * Workers (a Workers stream is not an EventEmitter, so never read it here).
 */
function readJson(request, limitBytes) {
  const raw = request.body
  if (raw === null || raw === undefined || raw === '') return Promise.resolve({})
  const size = Buffer.byteLength(raw)
  if (size > limitBytes) {
    return Promise.reject(Object.assign(new Error('Request body too large.'), { status: 413, code: 'payload_too_large' }))
  }
  try {
    return Promise.resolve(JSON.parse(raw))
  } catch {
    return Promise.reject(Object.assign(new Error('Invalid JSON body.'), { status: 400, code: 'invalid_json' }))
  }
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

function parseCookies(source) {
  const result = {}
  const raw = typeof source === 'string' ? source : source?.headers?.cookie
  if (!raw) return result
  for (const part of String(raw).split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue
    const key = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    try {
      result[key] = decodeURIComponent(value)
    } catch {
      result[key] = value
    }
  }
  return result
}

module.exports = { sendJson, sendError, readJson, safeEqual, parseCookies }
