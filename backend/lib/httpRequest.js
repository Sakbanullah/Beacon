/**
 * Runtime-neutral description of an incoming request.
 *
 * Node supplies a `req`/`res` pair, Workers supply a fetch `Request`. Both are
 * reduced to this shape before any routing, so the auth, CSRF and route code
 * has exactly one input format on both runtimes.
 *
 * Shape:
 *   { method, url, headers, body, ip, socketAddress, isHttps }
 *   - headers: lower-cased plain object
 *   - body: raw text, or null for methods without a body
 *   - ip: client address for rate limiting
 *   - isHttps: true only when the terminating hop is known to be TLS
 */
const { clientIp, isHttps } = require('./clientIp.js')

// DELETE keeps its body: the bug delete route ignores it, but the contract is
// preserved from the Node runtime instead of silently dropping bytes.
const BODYLESS_METHODS = new Set(['GET', 'HEAD'])

function isCloudflareRequest(req) {
  return typeof req?.headers?.get === 'function' && typeof req.arrayBuffer === 'function'
}

function headersFromFetch(headers) {
  const result = {}
  for (const [key, value] of headers.entries()) result[key.toLowerCase()] = value
  return result
}

function readNodeBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    if (BODYLESS_METHODS.has(req.method)) {
      resolve(null)
      return
    }
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limitBytes) {
        reject(Object.assign(new Error('Request body too large.'), { status: 413, code: 'payload_too_large' }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(chunks.length ? Buffer.concat(chunks).toString('utf8') : null))
    req.on('error', reject)
  })
}

async function nodeToHttpRequest(req, config) {
  return {
    method: req.method,
    url: req.url,
    headers: { ...req.headers },
    body: await readNodeBody(req, config.bodyLimitBytes),
    ip: clientIp(req, config),
    socketAddress: req.socket?.remoteAddress ?? '',
    isHttps: isHttps(req, config),
  }
}

function cfClientIp(request) {
  // Cloudflare always sets CF-Connecting-IP on the edge; it cannot be spoofed.
  return request.headers.get('cf-connecting-ip') ?? 'unknown'
}

async function fetchToHttpRequest(request, config) {
  const method = request.method.toUpperCase()
  const raw = BODYLESS_METHODS.has(method) ? null : await request.text()
  if (raw && Buffer.byteLength(raw) > config.bodyLimitBytes) {
    throw Object.assign(new Error('Request body too large.'), { status: 413, code: 'payload_too_large' })
  }
  const url = new URL(request.url)
  return {
    method,
    url: `${url.pathname}${url.search}`,
    headers: headersFromFetch(request.headers),
    body: raw ?? null,
    ip: cfClientIp(request),
    socketAddress: cfClientIp(request),
    isHttps: url.protocol === 'https:',
  }
}

module.exports = {
  nodeToHttpRequest,
  fetchToHttpRequest,
  isCloudflareRequest,
  headersFromFetch,
  BODYLESS_METHODS,
}
