const test = require('node:test')
const assert = require('node:assert/strict')
const { clientIp, isHttps } = require('../lib/clientIp.js')

test('X-Forwarded-For is ignored unless the peer is a trusted proxy', () => {
  const req = { socket: { remoteAddress: '203.0.113.10' }, headers: { 'x-forwarded-for': '10.0.0.1' } }
  assert.equal(clientIp(req, { trustedProxies: ['10.0.0.1'] }), '203.0.113.10')
})

test('trusted proxy resolves the rightmost untrusted XFF hop', () => {
  const req = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'x-forwarded-for': '198.51.100.4, 10.0.0.2, 10.0.0.1' },
  }
  assert.equal(clientIp(req, { trustedProxies: ['127.0.0.1', '10.0.0.1', '10.0.0.2'] }), '198.51.100.4')
})

test('loopback direct connections cannot spoof X-Forwarded-For without a configured proxy', () => {
  const req = {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'x-forwarded-for': '198.51.100.4' },
  }
  assert.equal(clientIp(req, { trustedProxies: [] }), '127.0.0.1')
  assert.equal(clientIp(req, { trustedProxies: ['127.0.0.1'] }), '198.51.100.4')
})

test('forwarded proto is used only from trusted proxies', () => {
  const forwarded = { socket: { remoteAddress: '203.0.113.10' }, headers: { 'x-forwarded-proto': 'https' } }
  assert.equal(isHttps(forwarded, { trustedProxies: [] }), false)
  const proxied = { socket: { remoteAddress: '127.0.0.1' }, headers: { 'x-forwarded-proto': 'https' } }
  assert.equal(isHttps(proxied, { trustedProxies: ['127.0.0.1'] }), true)
})
