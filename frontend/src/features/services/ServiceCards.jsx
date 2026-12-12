import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { EnvBadge, StatusBadge, Tag } from '../../components/ui/Badge.jsx'
import { Sparkline } from '../../components/ui/MetricCard.jsx'
import { ActionMenu } from '../../components/ui/Menu.jsx'
import { formatMs, formatPercent, formatTimestamp } from '../../lib/format.js'
import { TONE } from '../../lib/constants.js'

/** Card view of services, used on narrow screens or when the user prefers it. */
export function ServiceCards({ services, settings, actions }) {
  const [now] = useState(() => Date.now())
  return (
    <ul className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Monitored services">
      {services.map((service) => (
        <li key={service.id} className="group relative flex flex-col gap-2 rounded-lg border border-line bg-surface p-3 transition-colors hover:border-line-strong">
          <div className="flex items-start justify-between gap-2">
            <Link to={`/services/${service.id}`} className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-fg group-hover:text-accent">{service.name}</p>
              <p className="truncate font-mono text-2xs text-faint">{service.url}</p>
            </Link>
            <ActionMenu
              label={`Actions for ${service.name}`}
              items={[
                { key: 'open', label: 'View details', icon: <ExternalLink />, onSelect: () => actions.navigate(service) },
                { key: 'edit', label: 'Edit configuration', icon: <Pencil />, onSelect: () => actions.onEdit(service) },
                service.status === 'paused'
                  ? { key: 'resume', label: 'Resume monitoring', icon: <Play />, onSelect: () => actions.onResume(service) }
                  : { key: 'pause', label: 'Pause monitoring', icon: <Pause />, onSelect: () => actions.onPause(service) },
                { key: 'sep', separator: true },
                { key: 'delete', label: 'Delete service', icon: <Trash2 />, tone: 'danger', onSelect: () => actions.onDelete(service) },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={service.status} />
            <EnvBadge environment={service.environment} />
            {(service.tags ?? []).slice(0, 2).map((tag) => <Tag key={tag}>{tag}</Tag>)}
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-line pt-2 text-2xs">
            <Stat label="Response" value={formatMs(service.currentResponseTimeMs)} />
            <Stat label="Uptime" value={formatPercent(service.uptime30d)} />
            <Stat label="Checked" value={formatTimestamp(service.lastCheckedAt, settings, now)} />
          </div>
          {settings.showSparklines && <Sparkline values={service.sparkline} height={18} tone={service.status === 'down' ? TONE.crit : service.status === 'degraded' ? TONE.warn : TONE.accent} />}
        </li>
      ))}
    </ul>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-faint">{label}</p>
      <p className="tnum truncate text-fg">{value}</p>
    </div>
  )
}
