import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Layers, TriangleAlert } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { StatusBadge } from '../components/ui/Badge.jsx'
import { Sparkline } from '../components/ui/MetricCard.jsx'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States.jsx'
import { Button } from '../components/ui/Button.jsx'
import { useEnvironments } from '../features/dashboard/api.js'
import { useSettings } from '../features/settings/api.js'
import { formatMs, formatPercent, formatTimestamp } from '../lib/format.js'
import { ENVIRONMENT_DESCRIPTION, ENVIRONMENT_LABEL, MONITORING_METHOD_LABEL, TONE } from '../lib/constants.js'

const HEALTH_TONE = {
  operational: 'border-ok/25',
  degraded: 'border-warn/30',
  critical: 'border-crit/30',
  down: 'border-crit/30',
  unknown: 'border-line',
}

export function EnvironmentsPage() {
  const query = useEnvironments()
  const { settings } = useSettings()
  const [now] = useState(() => Date.now())

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[{ label: 'Beacon', to: '/' }, { label: 'Environments' }]}
        title="Environments"
        description="Services grouped by deployment environment, with rolled-up health."
        actions={
          <Link to="/services">
            <Button>
              Manage services <ArrowUpRight />
            </Button>
          </Link>
        }
      />

      {query.loading && !query.data ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-80 rounded-lg" />)}
        </div>
      ) : query.error ? (
        <ErrorState title="Could not load environments" error={query.error} onRetry={query.reload} />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {query.data.map((env) => {
            const monitored = env.services.filter((s) => s.status !== 'paused')
            return (
              <Panel
                key={env.environment}
                className={`border ${HEALTH_TONE[env.health] ?? 'border-line'}`}
                title={
                  <span className="flex items-center gap-2">
                    <Layers aria-hidden className="size-3.5 text-faint" />
                    {ENVIRONMENT_LABEL[env.environment]}
                  </span>
                }
                description={ENVIRONMENT_DESCRIPTION[env.environment]}
                actions={<StatusBadge status={env.health} />}
                bodyClassName=""
              >
                <dl className="grid grid-cols-3 divide-x divide-line border-b border-line text-center">
                  <Cell label="Services" value={env.services.length} sub={`${monitored.length} monitored`} />
                  <Cell label="Uptime 30d" value={formatPercent(env.uptime)} sub="mean" />
                  <Cell label="Open incidents" value={env.activeIncidents} sub={env.activeIncidents ? 'needs attention' : 'all clear'} tone={env.activeIncidents ? 'text-warn' : undefined} />
                </dl>
                {env.services.length === 0 ? (
                  <EmptyState
                    title="No services in this environment"
                    description="Register a service and assign it to this environment."
                    action={<Link to="/services/new"><Button size="sm" variant="secondary">Add service</Button></Link>}
                  />
                ) : (
                  <ul className="divide-y divide-line">
                    {env.services.map((service) => (
                      <li key={service.id}>
                        <Link to={`/services/${service.id}`} className="flex items-center gap-2.5 px-3 py-2 hover:bg-surface-2/50">
                          <span className={`size-2 shrink-0 rounded-full ${service.status === 'operational' ? 'bg-ok' : service.status === 'degraded' ? 'bg-warn' : service.status === 'down' ? 'bg-crit animate-live' : 'bg-idle'}`} aria-hidden />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] text-fg">{service.name}</p>
                            <p className="truncate text-2xs text-faint">
                              {MONITORING_METHOD_LABEL[service.method]} · checked {formatTimestamp(service.lastCheckedAt, settings, now)}
                            </p>
                          </div>
                          {settings.showSparklines && (
                            <span className="hidden w-16 shrink-0 sm:block">
                              <Sparkline values={service.sparkline} height={16} tone={service.status === 'down' ? TONE.crit : service.status === 'degraded' ? TONE.warn : TONE.accent} />
                            </span>
                          )}
                          <div className="w-16 text-right">
                            <p className="tnum text-xs text-fg">{formatPercent(service.uptime30d)}</p>
                            <p className="tnum text-2xs text-faint">{formatMs(service.avgResponseTimeMs)}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {env.activeIncidents > 0 && (
                  <div className="flex items-center gap-1.5 border-t border-line px-3 py-2 text-xs text-warn">
                    <TriangleAlert aria-hidden className="size-3.5" />
                    <Link to={`/incidents?status=active`} className="hover:underline">
                      {env.activeIncidents} incident{env.activeIncidents === 1 ? '' : 's'} in progress
                    </Link>
                  </div>
                )}
              </Panel>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Cell({ label, value, sub, tone }) {
  return (
    <div className="px-2 py-2.5">
      <dt className="text-2xs uppercase tracking-wider text-faint">{label}</dt>
      <dd className={`tnum mt-0.5 text-base font-semibold ${tone ?? 'text-fg'}`}>{value}</dd>
      <dd className="text-2xs text-faint">{sub}</dd>
    </div>
  )
}
