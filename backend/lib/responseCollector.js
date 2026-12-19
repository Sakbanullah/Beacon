/**
 * Collects handler output from the node:http style API used by every route.
 *
 * Handlers call setHeader / writeHead / end exactly as before; this object
 * gathers the result so a fetch runtime can build a Response from it.
 * `statusCode` is a plain property so `res.statusCode = 201` keeps working.
 */
function createResponseCollector() {
  const headers = new Map()

  const res = {
    statusCode: 200,
    statusMessage: '',
    headersSent: false,
    _body: null,

    setHeader(name, value) {
      headers.set(String(name).toLowerCase(), { name, value })
    },

    appendHeader(name, value) {
      const key = String(name).toLowerCase()
      const existing = headers.get(key)
      if (!existing) headers.set(key, { name, value: [value] })
      else if (Array.isArray(existing.value)) existing.value.push(value)
      else headers.set(key, { name, value: [existing.value, value] })
      return headers.get(key).value
    },

    getHeader(name) {
      return headers.get(String(name).toLowerCase())?.value
    },

    hasHeader(name) {
      return headers.has(String(name).toLowerCase())
    },

    removeHeader(name) {
      headers.delete(String(name).toLowerCase())
    },

    writeHead(status, extra = {}) {
      this.statusCode = status
      for (const [name, value] of Object.entries(extra)) this.setHeader(name, value)
      return this
    },

    write(chunk) {
      this.end(chunk)
      return true
    },

    end(chunk) {
      if (chunk !== undefined && chunk !== null) {
        this._body = typeof chunk === 'string' ? chunk : String(chunk)
      }
      this.headersSent = true
      return this
    },

    /** Plain header map; repeated Set-Cookie values stay as an array. */
    toHeaders() {
      const result = {}
      for (const { name, value } of headers.values()) result[name] = value
      return result
    },

    toResponse() {
      const out = new Headers()
      for (const { name, value } of headers.values()) {
        if (Array.isArray(value)) for (const entry of value) out.append(name, entry)
        else out.append(name, value)
      }
      const noBody = this.statusCode === 204 || this.statusCode === 304
      return new Response(noBody ? null : this._body, { status: this.statusCode, headers: out })
    },
  }

  return res
}

module.exports = { createResponseCollector }
