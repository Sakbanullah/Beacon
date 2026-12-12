import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { Sparkline } from '../../components/ui/MetricCard.jsx'
import { cn } from '../../components/ui/cn.js'
import { formatMs, formatPercent, formatTimestamp } from '../../lib/format.js'
import { TONE } from '../../lib/constants.js'

/** At-a-glance grid of every service, sorted by severity then name. */
export function ServiceStatusGrid({ services, settings, limit = 12 }) {
  const rank = { down: 0, degraded: 1, unknown: 2, operational: 3, paused: 4 }
  const sorted = [...services].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || a.name.localeCompare(b.name))
  const shown = sorted.slice(0, limit)
  const [now] = useState(() => Date.now())
  return (
    <div>
      <ul className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
        {shown.map((service, i) => (
          <li key={service.id} className={cn('border-line', i % 2 === 1 && 'sm:border-l', i >= 2 && 'sm:border-t')}>
            <Link to={`/services/${service.id}`} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2/50">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-medium text-fg">{service.name}</span>
                  <span className="shrink-0 text-2xs capitalize text-faint">{service.environment}</span>
                </div>
                <p className="truncate text-2xs text-faint">
                  {service.status === 'paused' ? 'Monitoring paused' : `Last check ${formatTimestamp(service.lastCheckedAt, settings, now)}`}
                </p>
              </div>
              {settings.showSparklines && (
                <div className="hidden w-20 shrink-0 sm:block">
                  <Sparkline values={service.sparkline} height={18} tone={service.status === 'down' ? TONE.crit : service.status === 'degraded' ? TONE.warn : TONE.accent} />
                </div>
              )}
              <div className="w-16 shrink-0 text-right">
                <p className="tnum text-xs text-fg">{formatMs(service.currentResponseTimeMs)}</p>
                <p className="tnum text-2xs text-faint">{formatPercent(service.uptime30d)}</p>
              </div>
              <StatusBadge status={service.status} className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
      {services.length > limit && (
        <div className="border-t border-line px-3 py-2 text-right">
          <Link to="/services" className="text-xs text-accent hover:underline">
            View all {services.length} services →
          </Link>
        </div>
      )}
    </div>
  )
}
