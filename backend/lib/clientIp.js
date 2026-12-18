/** Resolve the client IP for rate limiting without trusting arbitrary headers. */
function parseList(value) {
  return String(value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function normalize(address) {
  if (!address) return ''
  const value = String(address).trim().replace(/^\[/, '').replace(/\]$/, '')
  if (value.startsWith('::ffff:')) return value.slice(7)
  return value
}

function isLoopbackAddress(address) {
  const value = normalize(address)
  return value === '127.0.0.1' || value === '::1' || value === 'localhost'
}

function trustedProxyAddresses(req, config) {
  const socketAddress = normalize(req?.socket?.remoteAddress)
  const configured = parseList(config?.trustedProxies).map(normalize)
  const trusted = configured.includes(socketAddress)
  return { socketAddress, configured, trusted }
}

function clientIp(req, config) {
  const { socketAddress, configured, trusted } = trustedProxyAddresses(req, config)
  if (!trusted) return socketAddress || 'unknown'
  const chain = parseList(req?.headers?.['x-forwarded-for']).map(normalize).filter(Boolean)
  for (let index = chain.length - 1; index >= 0; index -= 1) {
    if (!configured.includes(chain[index]) && !isLoopbackAddress(chain[index])) return chain[index]
  }
  return chain.at(-1) ?? socketAddress ?? 'unknown'
}

function isHttps(req, config) {
  if (req?.socket?.encrypted) return true
  if (!trustedProxyAddresses(req, config).trusted) return false
  const proto = String(req?.headers?.['x-forwarded-proto'] ?? '').split(',')[0].trim().toLowerCase()
  return proto === 'https'
}

module.exports = { clientIp, isHttps, trustedProxyAddresses, isLoopbackAddress }
