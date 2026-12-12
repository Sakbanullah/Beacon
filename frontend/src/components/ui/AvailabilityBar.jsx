import { useId, useState } from 'react'
import { cn } from './cn.js'
import { formatPercent } from '../../lib/format.js'

const STATE_STYLE = {
  up: 'bg-ok/80',
  degraded: 'bg-warn',
  down: 'bg-crit',
  none: 'bg-surface-3',
}

const bucketTime = (bucket) =>
  `${new Date(bucket.start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${new Date(bucket.start).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}`

const bucketDetail = (bucket) =>
  bucket.state === 'none'
    ? `${bucketTime(bucket)}: no data`
    : `${bucketTime(bucket)}: ${formatPercent(bucket.uptime, 2)} up, ${bucket.checks} checks`

/**
 * Availability strip. One tab stop for the whole strip: arrow keys move a
 * cursor and a live region reads the bucket, so 120 segments never flood the
 * tab order. Hover highlights the same cursor for pointer users.
 */
export function AvailabilityBar({ buckets = [], className }) {
  const [index, setIndex] = useState(null)
  const helpId = useId()
  const active = index === null ? null : buckets[index]

  const onKeyDown = (event) => {
    const current = index ?? buckets.length - 1
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? Math.min(buckets.length - 1, current + 1)
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? Math.max(0, current - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buckets.length - 1
              : null
    if (next === null) return
    event.preventDefault()
    setIndex(next)
  }

  return (
    <div className={className}>
      <div
        role="group"
        tabIndex={0}
        aria-label="Availability over the last 30 days, 6-hour buckets"
        aria-describedby={helpId}
        onKeyDown={onKeyDown}
        onFocus={() => setIndex((i) => i ?? buckets.length - 1)}
        onBlur={() => setIndex(null)}
        className="flex h-7 gap-[2px]"
      >
        {buckets.map((bucket, i) => (
          <span
            key={bucket.start}
            title={bucketDetail(bucket)}
            aria-hidden
            onMouseEnter={() => setIndex(i)}
            onMouseLeave={() => setIndex(null)}
            className={cn(
              'flex-1 rounded-[1px] transition-colors',
              STATE_STYLE[bucket.state] ?? STATE_STYLE.none,
              i === index && 'ring-1 ring-fg ring-offset-1 ring-offset-surface',
            )}
          />
        ))}
      </div>
      <p id={helpId} aria-live="polite" className="sr-only">
        Use the arrow keys to read each bucket. {active ? bucketDetail(active) : ''}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-2xs text-faint">
        <span>30 days ago</span>
        <span className="flex flex-wrap items-center gap-3">
          <Legend state="up" label="Up" />
          <Legend state="degraded" label="Degraded" />
          <Legend state="down" label="Down" />
          <Legend state="none" label="No data" />
        </span>
        <span>Now</span>
      </div>
    </div>
  )
}

function Legend({ state, label }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className={cn('size-2 rounded-[1px]', STATE_STYLE[state])} />
      {label}
    </span>
  )
}
