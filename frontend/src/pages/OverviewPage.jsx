import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, RefreshCw } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { MetricCard } from '../components/ui/MetricCard.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { EnvBadge, IncidentStatusBadge, SeverityBadge } from '../components/ui/Badge.jsx'
import { ErrorState, Skeleton, TableSkeleton } from '../components/ui/States.jsx'
import { ResponseTimeChart } from '../components/charts/ResponseTimeChart.jsx'
import { UptimeChart } from '../components/charts/UptimeChart.jsx'
import { HealthBanner } from '../features/dashboard/HealthBanner.jsx'
import { EventsFeed } from '../features/dashboard/EventsFeed.jsx'
import { ServiceStatusGrid } from '../features/dashboard/ServiceStatusGrid.jsx'
import { useDashboardMetrics, useEvents } from '../features/dashboard/api.js'
import { useSettings } from '../features/settings/api.js'
import { formatDuration, formatMs, formatPercent, formatTimestamp } from '../lib/format.js'
import { RANGE_LABEL } from '../lib/constants.js'

const HOURS = { '24h': 24, '7d': 168, '30d': 720 }

export function OverviewPage() {
  const { settings } = useSettings()
  const [range, setRange] = useState(settings.dashboardRange)
  const hours = HOURS[range] ?? 24
  const metrics = useDashboardMetrics(hours)
  const events = useEvents(8)
  const [now] = useState(() => Date.now())
  const m = metrics.data

  const refresh = () => {
    metrics.reload()
    events.reload()
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[{ label: 'Beacon', to: '/' }, { label: 'Overview' }]}
        title="Overview"
        description={m ? `System health across ${m.total} services · ${RANGE_LABEL[range]?.toLowerCase() ?? 'last 24 hours'}` : 'System health across all monitored services'}
        actions={
          <>
            <Button variant="ghost" onClick={refresh} title="Refresh data" aria-label="Refresh system data">
              <RefreshCw />
            </Button>
            <SegmentedControl
              label="Time range"
              value={range}
              onChange={setRange}
              options={[
                { value: '24h', label: '24h' },
                { value: '7d', label: '7d' },
                { value: '30d', label: '30d' },
              ]}
              size="sm"
            />
            <Link to="/services/new">
              <Button variant="primary">
                <Plus /> Add service
              </Button>
            </Link>
          </>
        }
      />

      {metrics.loading && !m ? (
        <OverViewSkeleton />
      ) : metrics.error ? (
        <ErrorState title="Could not load dashboard metrics" error={metrics.error} onRetry={metrics.reload} />
      ) : (
        <>
          <HealthBanner metrics={m} />

          <section aria-label="Needs attention" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              variant="primary"
              label="Down"
              value={m.down}
              tone={m.down ? 'crit' : 'ok'}
              detail={m.down ? 'Failing checks' : 'None failing'}
              to="/services?status=down"
            />
            <MetricCard
              variant="primary"
              label="Degraded"
              value={m.degraded}
              tone={m.degraded ? 'warn' : 'ok'}
              detail={m.degraded ? 'Slow or partial' : 'None degraded'}
              to="/services?status=degraded"
            />
            <MetricCard
              variant="primary"
              label="Active incidents"
              value={m.activeIncidents}
              tone={m.activeIncidents ? 'crit' : 'ok'}
              detail={m.activeIncidents ? 'Unresolved' : 'None open'}
              to="/incidents"
            />
            <MetricCard
              variant="primary"
              label="Operational"
              value={`${m.operational}/${m.total - m.paused}`}
              tone="ok"
              detail={`${m.total} services · ${m.paused} paused`}
              to="/services?status=operational"
            />
          </section>

          <section aria-label="Measured coverage" className="card grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
            <Stat label="Total services" value={m.total} detail={`${m.paused} paused`} to="/services" />
            <Stat label="Uptime · 30 days" value={formatPercent(m.uptime)} detail="Mean across services" />
            <Stat label="Response · 30 days" value={formatMs(m.avgResponseTimeMs)} detail="Mean latency" />
            <Stat label="Checks · last 24h" value={m.checksLast24h.toLocaleString()} detail="Probes executed" />
          </section>

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel
              className="xl:col-span-2"
              title="Response time"
              description="Average and p95 latency across all monitored services"
              actions={<span className="text-2xs text-faint">{RANGE_LABEL[range]}</span>}
            >
              <div className="px-2 py-3">
                <ResponseTimeChart data={m.responseSeries} range={range} height={250} />
              </div>
            </Panel>
            <Panel title="Uptime history" description="Daily availability, last 30 days">
              <div className="px-2 py-3">
                <UptimeChart data={m.uptimeSeries} height={250} />
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel
              className="xl:col-span-2"
              title="Service status"
              description={`${m.down} down · ${m.degraded} degraded · ${m.operational} operational`}
              actions={<Link to="/services" className="text-xs text-accent hover:underline">All services</Link>}
              bodyClassName=""
            >
              <ServiceStatusGrid services={m.services} settings={settings} />
            </Panel>

            <div className="space-y-4">
              <Panel title="Recent incidents" bodyClassName="" actions={<Link to="/incidents" className="text-xs text-accent hover:underline">All</Link>}>
                {m.recentIncidents.length ? (
                  <ul className="divide-y divide-line">
                    {m.recentIncidents.slice(0, 4).map((incident) => (
                      <li key={incident.id} className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <SeverityBadge severity={incident.severity} />
                          <IncidentStatusBadge status={incident.status} />
                          <span className="tnum ml-auto text-2xs text-faint">
                            {formatTimestamp(incident.startedAt, settings, now)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-fg">{incident.title}</p>
                        <p className="truncate text-2xs text-faint">
                          {incident.serviceName} · <EnvBadge environment={incident.environment} className="ml-0.5" />{' '}
                          {incident.resolvedAt ? formatDuration(incident.resolvedAt - incident.startedAt) : 'ongoing'}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-3 py-8 text-center text-xs text-faint">No incidents recorded.</p>
                )}
              </Panel>

              <Panel title="Recent events" description="Last 24 hours" bodyClassName="">
                {events.loading && !events.data ? <TableSkeleton rows={5} cols={2} /> : events.error ? <ErrorState error={events.error} onRetry={events.reload} /> : <EventsFeed events={events.data ?? []} settings={settings} />}
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, detail, to }) {
  const body = (
    <>
      <p className="text-2xs font-medium uppercase tracking-wider text-faint">{label}</p>
      <p className="stat mt-1.5 text-xl font-semibold">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{detail}</p>
    </>
  )
  return to ? (
    <Link to={to} className="block px-3.5 py-3 transition-colors hover:bg-surface-2/50">
      {body}
    </Link>
  ) : (
    <div className="px-3.5 py-3">{body}</div>
  )
}

function OverViewSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-14 rounded-lg" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-lg" />)}
      </div>
      <Skeleton className="h-[76px] rounded-lg" />
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-72 rounded-lg xl:col-span-2" />
        <Skeleton className="h-72 rounded-lg" />
      </div>
    </div>
  )
}
