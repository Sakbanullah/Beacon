import { Circle, CircleCheck, CircleDot, Eye, Radar } from 'lucide-react'
import { cn } from '../../components/ui/cn.js'
import { formatTimestamp } from '../../lib/format.js'

const TYPE = {
  detected: { icon: Radar, tone: 'text-crit border-crit/40 bg-crit/10' },
  acknowledged: { icon: Eye, tone: 'text-warn border-warn/40 bg-warn/10' },
  recovered: { icon: CircleCheck, tone: 'text-ok border-ok/40 bg-ok/10' },
  resolved: { icon: CircleCheck, tone: 'text-ok border-ok/40 bg-ok/10' },
}

function relative(ms) {
  const s = Math.round(ms / 1000)
  if (Math.abs(s) < 60) return `+${s}s`
  const m = Math.round(s / 60)
  return `+${m}m`
}

/** Vertical timeline of an incident's events. */
export function IncidentTimeline({ incident, settings }) {
  const started = incident.startedAt
  return (
    <ol className="relative space-y-0" aria-label="Incident timeline">
      {incident.timeline.map((event, i) => {
        const style = TYPE[event.type] ?? { icon: CircleDot, tone: 'text-muted border-line bg-surface-2' }
        const Icon = style.icon
        const last = i === incident.timeline.length - 1
        return (
          <li key={`${event.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && <span aria-hidden className="absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-px bg-line" />}
            <span className={cn('relative z-[1] flex size-6 shrink-0 items-center justify-center rounded-full border', style.tone)}>
              <Icon aria-hidden className="size-3" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <p className="text-[13px] font-medium capitalize text-fg">{event.type}</p>
                <p className="tnum text-2xs text-faint">
                  {formatTimestamp(event.at, settings)} <span className="text-line-strong">·</span> {event.at >= started ? relative(event.at - started) : 'before start'}
                </p>
              </div>
              <p className="text-xs leading-relaxed text-muted">{event.message}</p>
            </div>
          </li>
        )
      })}
      {incident.status !== 'resolved' && (
        <li className="flex items-center gap-2 pl-9 text-2xs text-faint">
          <Circle aria-hidden className="size-2 animate-live fill-crit text-crit" /> Ongoing
        </li>
      )}
    </ol>
  )
}
