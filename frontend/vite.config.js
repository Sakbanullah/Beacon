import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { ackInbox, readInbox } from './scripts/bugInbox.mjs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
const require = createRequire(import.meta.url)
const { isLocalRequest } = require('./localAccess.cjs')
const __dirname = dirname(fileURLToPath(import.meta.url))
const envDir = resolve(__dirname, '..')

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** True only for absolute URLs that point the browser back at a local backend. */
function isLoopbackApiBase(value) {
  try {
    const parsed = new URL(value)
    return LOOPBACK_HOSTS.has(parsed.hostname)
  } catch {
    return false
  }
}

function cspPlugin(connectSources) {
  let devServer = null
  const buildCsp =
    `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; ` +
    `img-src 'self' data:; font-src 'self' data:; connect-src 'self'${connectSources ? ' ' + connectSources : ''}; ` +
    `object-src 'none'; base-uri 'self'; form-action 'self'`

  return {
    name: 'beacon-csp',
    enforce: 'pre',
    configureServer(server) {
      devServer = server
    },
    transformIndexHtml(html) {
      let csp = buildCsp
      if (devServer) {
        const port = devServer.config.server.port ?? 5173
        csp = csp
          .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
          .replace("connect-src 'self'", `connect-src 'self' ws://localhost:${port} ws://127.0.0.1:${port}`)
      }
      return html.replace('%BEACON_CSP%', csp)
    },
  }
}

/** Dev-only bridge that exposes the file inbox to the browser. */
function bugInboxBridge() {
  return {
    name: 'beacon-bug-inbox',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url, 'http://localhost')
        if (!pathname.startsWith('/api/bugs/inbox')) return next()
        if (!isLocalRequest(req)) {
          res.statusCode = 403
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: { code: 'forbidden', message: 'Local access only.' } }))
          return
        }

        if (pathname === '/api/bugs/inbox' && req.method === 'GET') {
          readInbox().then((items) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ items }))
          }, next)
          return
        }

        if (pathname === '/api/bugs/inbox/ack' && req.method === 'POST') {
          let body = ''
          let tooLarge = false
          req.on('data', (chunk) => {
            if (tooLarge) return
            body += chunk
            if (body.length > 16_000) {
              tooLarge = true
              res.statusCode = 413
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ error: { code: 'payload_too_large', message: 'Payload too large.' } }))
              req.destroy()
            }
          })
          req.on('end', () => {
            if (tooLarge) return
            let id = null
            try {
              id = JSON.parse(body).id
            } catch {
              // Invalid JSON is treated as a missing id.
            }
            ackInbox(id).then((ok) => {
              res.statusCode = ok ? 200 : 404
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ ok }))
            })
          })
          return
        }

        next()
      })
    },
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, envDir, 'VITE_')
  const apiOrigin = (() => {
    try {
      const value = env.VITE_API_BASE_URL ?? '/api'
      return value.startsWith('http') ? new URL(value).origin : ''
    } catch {
      return ''
    }
  })()
  // Dev-only proxy target; never allowed in the production CSP.
  const devApiOrigin = command !== 'serve' ? '' : (() => {
    try {
      return new URL(process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8081').origin
    } catch {
      return 'http://127.0.0.1:8081'
    }
  })()
  const connectSources = [apiOrigin, env.VITE_CSP_CONNECT_SRC, devApiOrigin].filter(Boolean).join(' ')

  // VITE_API_BASE_URL is baked into the browser bundle. A local absolute URL breaks
  // cookies when the page is opened through 127.0.0.1, so only same-origin loopback
  // values collapse to /api. A real deployed API origin must survive the build.
  const apiBaseUrl = String(env.VITE_API_BASE_URL ?? '/api')
  const publicApiBase = isLoopbackApiBase(apiBaseUrl) ? '/api' : apiBaseUrl

  return {
    envDir,
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(publicApiBase),
    },
    plugins: [react(), cspPlugin(connectSources), bugInboxBridge()],
    server: {
      proxy: {
        '/api': {
          target: process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8081',
          changeOrigin: true,
        },
      },
    },
    build: {
      rolldownOptions: {
        output: {
          // Keep the vendor charting library in its own cacheable chunk.
          manualChunks(id) {
            if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) return 'charts'
            return undefined
          },
        },
      },
    },
  }
})
