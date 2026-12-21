import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { MetricCard } from '../components/ui/MetricCard.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { IncidentStatusBadge, SeverityBadge, BugStatusBadge } from '../components/ui/Badge.jsx'
import { ErrorState, Skeleton } from '../components/ui/States.jsx'
import { cn } from '../components/ui/cn.js'
import { ResponseTimeChart } from '../components/charts/ResponseTimeChart.jsx'
import { UptimeChart } from '../components/charts/UptimeChart.jsx'
import { ServicesAttention } from '../features/dashboard/ServicesAttention.jsx'
import { useDashboardMetrics } from '../features/dashboard/api.js'
import { useBugs } from '../features/bugs/api.js'
import { useSettings } from '../features/settings/api.js'
import { useNow } from '../hooks/useNow.js'
import { formatMs, formatPercent, formatTimestamp } from '../lib/format.js'
import { ENVIRONMENT_LABEL, RANGES, RANGE_LABEL } from '../lib/constants.js'

const RANGE_OPTIONS = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
]

function KpiBand({ metrics }) {
  const { operational, monitored, degraded, down, unknown, paused, activeIncidents } = metrics
  return (
    <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricCard
        variant="primary"
        label="Operational"
        value={`${operational}/${monitored}`}
        tone="ok"
        detail={
          unknown > 0
            ? `${unknown} awaiting first check`
            : paused > 0
              ? `${paused} paused, not counted`
              : 'All monitored services healthy'
        }
        to="/services"
      />
      <MetricCard
        variant="primary"
        label="Degraded"
        value={degraded}
        tone={degraded > 0 ? 'warn' : 'default'}
        detail={degraded > 0 ? 'Slow or partially failing' : 'None degraded'}
        to="/services?status=degraded"
      />
      <MetricCard
        variant="primary"
        label="Down"
        value={down}
        tone={down > 0 ? 'crit' : 'default'}
        detail={down > 0 ? 'Failing checks' : 'None failing'}
        to="/services?status=down"
      />
      <MetricCard
        variant="primary"
        label="Active incidents"
        value={activeIncidents}
        tone={activeIncidents > 0 ? 'crit' : 'default'}
        detail={activeIncidents > 0 ? 'Unresolved' : 'None open'}
        to="/incidents?status=active"
      />
    </section>
  )
}

function ActiveIncidents({ incidents, settings, now }) {
  if (!incidents.length) return null
  return (
    <Panel
      title={incidents.length === 1 ? 'Active incident' : 'Active incidents'}
      description={`${incidents.length} unresolved`}
      actions={
        <Link to="/incidents?status=active" className="text-xs text-muted hover:text-fg">
          All incidents
        </Link>
      }
    >
      <ul className="divide-y divide-line">
        {incidents.slice(0, 3).map((incident) => (
          <li key={incident.id}>
            <Link
              to={`/incidents?incidentId=${incident.id}`}
              className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-2/50"
            >
              <SeverityBadge severity={incident.severity} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-fg">{incident.title}</p>
                <p className="truncate text-2xs text-faint">
                  {incident.serviceName} · {ENVIRONMENT_LABEL[incident.environment] ?? incident.environment} · started{' '}
                  {formatTimestamp(incident.startedAt, settings, now)}
                </p>
              </div>
              <IncidentStatusBadge status={incident.status} className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function OpenBugs({ bugs, settings, now }) {
  if (!bugs.length) return null
  return (
    <Panel
      title={bugs.length === 1 ? 'Open finding' : 'Open findings'}
      description={`${bugs.length} waiting on you`}
      actions={
        <Link to="/findings" className="text-xs text-muted hover:text-fg">
          All findings
        </Link>
      }
    >
      <ul className="divide-y divide-line">
        {bugs.slice(0, 3).map((bug) => (
          <li key={bug.id}>
            <Link
              to="/findings"
              className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-2/50"
            >
              <BugStatusBadge status={bug.status} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-fg">{bug.title}</p>
                <p className="truncate text-2xs text-faint">
                  {bug.project} · updated {formatTimestamp(bug.updatedAt, settings, now)}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function OverviewSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card flex min-h-[104px] flex-col justify-between gap-2 px-3.5 py-3.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-[26px] w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="card">
        <div className="surface-header">
          <div className="min-w-0 space-y-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-2.5 w-32" />
          </div>
        </div>
        <div className="divide-y divide-line/70">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-start gap-3 px-4 py-3">
              <Skeleton className="h-4 w-16 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3 w-3/5" />
                <Skeleton className="h-2.5 w-2/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {[
          { label: 'Response time', span: 'xl:col-span-2' },
          { label: 'Uptime', span: '' },
        ].map(({ label, span }) => (
          <div key={label} className={cn('card', span)}>
            <div className="surface-header">
              <div className="min-w-0 space-y-1">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-2.5 w-48" />
              </div>
            </div>
            <div className="px-2 pb-3 pt-4">
              <Skeleton className="h-[232px] w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function OverviewPage() {
  const { settings, update } = useSettings()
  const [range, setRange] = useState(settings.dashboardRange)
  const now = useNow()
  const hours = RANGES[range] ?? 24
  const metrics = useDashboardMetrics(hours)
  const bugs = useBugs()
  const m = metrics.data

  const refresh = () => {
    void metrics.refetch()
    void bugs.refetch()
  }
  const changeRange = (value) => {
    setRange(value)
    update({ dashboardRange: value })
  }

  const active = (m?.recentIncidents ?? []).filter((i) => i.status !== 'resolved')
  const attention = (m?.services ?? []).filter((s) => s.status === 'down' || s.status === 'degraded')
  const openBugs = (bugs.data ?? []).filter((b) => b.status !== 'resolved')

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        description="Live health across every monitored service."
        actions={
          <>
            <SegmentedControl label="Time range" value={range} onChange={changeRange} options={RANGE_OPTIONS} size="sm" />
            <Button variant="ghost" size="sm" onClick={refresh} loading={metrics.isFetching} aria-label="Refresh system data">
              <RefreshCw />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </>
        }
      />

      {metrics.error ? (
        <Panel>
          <ErrorState title="Could not load the dashboard" error={metrics.error} onRetry={refresh} />
        </Panel>
      ) : !m || bugs.isPending ? (
        <OverviewSkeleton />
      ) : (
        <>
          <KpiBand metrics={m} />
          <ActiveIncidents incidents={active} settings={settings} now={now} />
          <OpenBugs bugs={openBugs} settings={settings} now={now} />

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel
              className="xl:col-span-2"
              title="Response time"
              description={`Average ${formatMs(m.avgResponseTimeMs)} · ${RANGE_LABEL[range] ?? 'Last 24 hours'}`}
            >
              <div className="px-2 pb-3 pt-4">
                <ResponseTimeChart data={m.responseSeries} range={range} height={232} />
              </div>
            </Panel>
            <Panel
              title="Uptime"
              description={`${formatPercent(m.uptime)} across monitored checks · SLO 99.9%`}
            >
              <div className="px-2 pb-3 pt-4">
                <UptimeChart data={m.uptimeSeries} height={232} />
              </div>
            </Panel>
          </div>

          {attention.length > 0 && (
            <Panel
              title="Services requiring attention"
              description={`${attention.length} ${attention.length === 1 ? 'service is' : 'services are'} degraded or down`}
              actions={
                <Link to="/services" className="text-xs text-muted hover:text-fg">
                  All services
                </Link>
              }
            >
              <ServicesAttention services={attention} settings={settings} />
            </Panel>
          )}
        </>
      )}
    </div>
  )
}
