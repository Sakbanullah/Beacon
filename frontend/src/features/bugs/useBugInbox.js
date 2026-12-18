import { useEffect } from 'react'
import { useToasts } from '../../hooks/useToasts.js'
import { bugMutations } from './api.js'

const POLL_MS = 5000
let polling = false

/**
 * Dev-only bridge: import bugs queued by scripts/report-bug.mjs.
 * Each file in the Vite inbox is created once and then acknowledged.
 */
export function useBugInbox() {
  const toasts = useToasts()

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    let cancelled = false

    const poll = async () => {
      if (polling) return
      polling = true
      try {
        const response = await fetch('/api/bugs/inbox')
        if (!response.ok) return
        const { items } = await response.json()
        for (const item of items ?? []) {
          if (cancelled) return
          const result = await bugMutations.create({
            project: item.project,
            title: item.title,
            description: item.description,
            status: item.status,
          })
          // Ack after success, and after validation errors, so a bad file never loops.
          await fetch('/api/bugs/inbox/ack', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: item.id }),
          })
          if (result?.errors) continue
          toasts.success('Bug reported by agent', `${item.project}: ${item.title}`)
        }
      } catch {
        // Dev bridge unavailable; the next tick retries.
      } finally {
        polling = false
      }
    }

    poll()
    const id = setInterval(poll, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [toasts])
}
