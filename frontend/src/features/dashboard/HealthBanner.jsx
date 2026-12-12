import { Link } from 'react-router-dom'
import { ArrowRight, CircleCheck, CircleAlert, OctagonAlert } from 'lucide-react'
import { cn } from '../../components/ui/cn.js'
import { formatPercent } from '../../lib/format.js'

const HEALTH = {
  operational: {
    icon: CircleCheck,
    title: 'All systems operational',
    tone: 'border-ok/30 bg-ok/[0.06]',
    iconTone: 'text-ok',
  },
  degraded: {
    icon: CircleAlert,
    title: 'Degraded performance detected',
    tone: 'border-warn/30 bg-warn/[0.06]',
    iconTone: 'text-warn',
  },
  critical: {
    icon: OctagonAlert,
    title: 'Service outage in progress',
    tone: 'border-crit/30 bg-crit/[0.06]',
    iconTone: 'text-crit',
  },
}

/** Top-of-page health statement derived entirely from metrics. */
export function HealthBanner({ metrics }) {
  const state = HEALTH[metrics.health] ?? HEALTH.operational
  const Icon = state.icon
  const monitored = metrics.total - metrics.paused
  const parts = [
    `${metrics.operational} of ${monitored} monitored services operational`,
    metrics.degraded && `${metrics.degraded} degraded`,
    metrics.down && `${metrics.down} down`,
    metrics.activeIncidents && `${metrics.activeIncidents} active incident${metrics.activeIncidents === 1 ? '' : 's'}`,
    metrics.unknown && `${metrics.unknown} awaiting checks`,
  ].filter(Boolean)

  return (
    <div className={cn('flex flex-col gap-2 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between', state.tone)}>
      <div className="flex items-start gap-3">
        <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', state.iconTone)} />
        <div>
          <p className="text-[13px] font-semibold text-fg">{state.title}</p>
          <p className="text-xs text-muted">{parts.join(' · ')}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 pl-7 text-xs sm:pl-0">
        <span className="text-muted">
          Avg uptime <span className="tnum font-medium text-fg">{formatPercent(metrics.uptime)}</span>
        </span>
        <Link to="/incidents" className="inline-flex items-center gap-1 text-accent hover:underline">
          View incidents <ArrowRight aria-hidden className="size-3" />
        </Link>
      </div>
    </div>
  )
}
