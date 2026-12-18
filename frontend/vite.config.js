import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { ackInbox, readInbox } from './scripts/bugInbox.mjs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { isLocalRequest } = require('./localAccess.cjs')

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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), bugInboxBridge()],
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
})
