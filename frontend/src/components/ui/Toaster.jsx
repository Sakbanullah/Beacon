import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { cn } from './cn.js'

const ICON = { success: CheckCircle2, error: XCircle, info: Info }
const TONE = { success: 'text-ok', error: 'text-crit', info: 'text-info' }

/** Fixed stack of toasts, polite for screen readers. */
export function Toaster({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = ICON[toast.variant] ?? Info
        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex animate-slide-in items-start gap-2.5 rounded-lg border border-line-strong bg-surface p-3 shadow-pop"
          >
            <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', TONE[toast.variant])} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-fg">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-xs leading-relaxed text-muted">{toast.description}</p>}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-faint hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
