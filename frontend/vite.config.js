import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { ackInbox, readInbox } from './scripts/bugInbox.mjs'

/** Dev-only bridge that exposes the file inbox to the browser. */
function bugInboxBridge() {
  return {
    name: 'beacon-bug-inbox',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url, 'http://localhost')

        if (pathname === '/api/bugs/inbox' && req.method === 'GET') {
          readInbox().then((items) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ items }))
          }, next)
          return
        }

        if (pathname === '/api/bugs/inbox/ack' && req.method === 'POST') {
          let body = ''
          req.on('data', (chunk) => {
            if (body.length < 16_000) body += chunk
          })
          req.on('end', () => {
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
