import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { bugService } from '../../services/bugService.js'
import { useToasts } from '../../hooks/useToasts.js'

const POLL_MS = 5000
let polling = false

/**
 * Dev-only bridge: import bugs queued by scripts/report-bug.mjs.
 * Each file in the Vite inbox is created once and then acknowledged.
 */
export function useBugInbox() {
  const toasts = useToasts()
  const queryClient = useQueryClient()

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
        let created = false
        for (const item of items ?? []) {
          if (cancelled) return
          const result = await bugService.createBug({
            project: item.project,
            title: item.title,
            description: item.description,
            status: item.status,
            severity: item.severity,
          })
          // Ack after success, and after validation errors, so a bad file never loops.
          await fetch('/api/bugs/inbox/ack', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: item.id }),
          })
          if (result?.errors) continue
          created = true
          toasts.success('Bug reported by agent', `${item.project}: ${item.title}`)
        }
        if (created) void queryClient.invalidateQueries({ queryKey: ['bugs'] })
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
  }, [toasts, queryClient])
}
