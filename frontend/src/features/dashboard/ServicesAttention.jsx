import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../../components/ui/Badge.jsx'
import { formatMs, formatPercent, formatTimestamp } from '../../lib/format.js'
import { ENVIRONMENT_LABEL } from '../../lib/constants.js'

/**
 * Compact list of the services that need a decision right now: down or
 * degraded only. Healthy and paused services stay on the Services page.
 */
export function ServicesAttention({ services, settings }) {
  const [now] = useState(() => Date.now())
  return (
    <ul className="divide-y divide-line">
      {services.map((service) => (
        <li key={service.id}>
          <Link
            to={`/services/${service.id}`}
            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/50"
          >
            <StatusBadge status={service.status} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-fg">{service.name}</p>
              <p className="truncate text-2xs text-faint">
                {ENVIRONMENT_LABEL[service.environment] ?? service.environment} · last check{' '}
                {formatTimestamp(service.lastCheckedAt, settings, now)}
              </p>
            </div>
            <div className="hidden w-28 shrink-0 text-right sm:block">
              <p className="tnum text-xs text-fg">{formatMs(service.currentResponseTimeMs)}</p>
              <p className="tnum text-2xs text-faint">{formatPercent(service.uptime30d)} uptime</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
