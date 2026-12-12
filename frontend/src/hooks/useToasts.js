import { useCallback, useContext, useMemo, useRef, useState } from 'react'
import { ToastContext } from '../app/ToastContext.js'

let counter = 0

/** Toast state lives in one provider; hooks below are thin accessors. */
export function useToastState() {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const toast = useCallback(
    ({ title, description, variant = 'info', duration = 4500 }) => {
      const id = `toast-${++counter}`
      setToasts((list) => [...list.slice(-3), { id, title, description, variant }])
      timers.current.set(id, setTimeout(() => dismiss(id), duration))
      return id
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      toast,
      dismiss,
      success: (title, description) => toast({ title, description, variant: 'success' }),
      error: (title, description) => toast({ title, description, variant: 'error', duration: 6500 }),
      info: (title, description) => toast({ title, description, variant: 'info' }),
    }),
    [toast, dismiss],
  )

  return { toasts, api }
}

export function useToasts() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToasts must be used inside ToastProvider')
  return context
}
