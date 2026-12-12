import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import { cn } from './cn.js'
import { Button } from './Button.jsx'

const TONE = {
  ok: 'bg-ok/80',
  warn: 'bg-warn/80',
  crit: 'bg-crit/80',
  idle: 'bg-surface-3',
}

function Skel({ className, tone = 'idle' }) {
  return <div className={cn('skeleton', TONE[tone], className)} />
}

export function Skeleton({ className }) {
  return <div className={cn('skeleton h-4', className)} />
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="divide-y divide-line/70" aria-hidden>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4 px-3 py-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <Skel key={c} className={cn('h-3.5', c === 0 ? 'w-4/5' : c === cols - 1 ? 'ml-auto w-1/2' : 'w-3/5')} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-14 text-center', className)}>
      <span className="flex size-9 items-center justify-center rounded-full border border-line bg-surface-2 text-faint">
        <Icon aria-hidden className="size-4" />
      </span>
      <h3 className="text-[13px] font-medium text-fg">{title}</h3>
      {description && <p className="max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', error, onRetry, className }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center gap-2 px-6 py-12 text-center', className)}>
      <span className="flex size-9 items-center justify-center rounded-full border border-crit/30 bg-crit/10 text-crit">
        <AlertTriangle aria-hidden className="size-4" />
      </span>
      <h3 className="text-[13px] font-medium text-fg">{title}</h3>
      <p className="max-w-sm text-xs leading-relaxed text-muted">{error?.message ?? 'An unexpected error occurred.'}</p>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry} className="mt-1">
          <RefreshCw /> Retry
        </Button>
      )}
    </div>
  )
}
