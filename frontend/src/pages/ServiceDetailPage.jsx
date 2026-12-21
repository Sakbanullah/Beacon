import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, Pause, Pencil, Play, RefreshCw, Trash2 } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { EnvBadge, SeverityBadge, IncidentStatusBadge, StatusBadge, Tag } from '../components/ui/Badge.jsx'
import { MetricCard } from '../components/ui/MetricCard.jsx'
import { AvailabilityBar } from '../components/ui/AvailabilityBar.jsx'
import { Table, Td } from '../components/ui/Table.jsx'
import { ConfirmDialog } from '../components/ui/Dialog.jsx'
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from '../components/ui/States.jsx'
import { ResponseTimeChart } from '../components/charts/ResponseTimeChart.jsx'
import { useService, useServices, useToggleServiceMonitoring, useDeleteService } from '../features/services/api.js'
import { ServiceFormDialog } from '../features/services/ServiceFormDialog.jsx'
import { useSettings } from '../features/settings/api.js'
import { useToasts } from '../hooks/useToasts.js'
import { useNow } from '../hooks/useNow.js'
import { formatDuration, formatMs, formatPercent, formatTimestamp } from '../lib/format.js'
import { MONITORING_METHOD_LABEL } from '../lib/constants.js'

const CHECK_STATUS_LABEL = { up: 'Up', degraded: 'Degraded', down: 'Down' }
const CHECK_STATUS_TONE = { up: 'text-ok', degraded: 'text-warn', down: 'text-crit' }

export function ServiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toasts = useToasts()
  const { settings } = useSettings()
  const query = useService(id)
  const services = useServices({}, { poll: false })
  const toggleService = useToggleServiceMonitoring()
  const deleteService = useDeleteService()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const now = useNow()

  if (query.isPending) {
    return <DetailSkeleton />
  }
  if (query.error) {
    return <ErrorState title="Could not load this service" error={query.error} onRetry={() => void query.refetch()} />
  }
  if (!query.data) {
    return (
      <div className="space-y-4">
        <PageHeader breadcrumbs={[{ label: 'Beacon', to: '/' }, { label: 'Services', to: '/services' }, { label: 'Not found' }]} title="Service not found" />
        <Panel>
          <EmptyState
            title="This service does not exist"
            description="It may have been deleted. Return to the services list to pick another endpoint."
            action={
              <Button onClick={() => navigate('/services')}>
                <ArrowLeft /> Back to services
              </Button>
            }
          />
        </Panel>
      </div>
    )
  }

  const { service, incidents, availability, response, recentChecks, intervalMinutes } = query.data
  const openIncidents = incidents.filter((i) => i.status !== 'resolved')

  const toggle = async () => {
    setBusy(true)
    try {
      await toggleService.mutateAsync(service)
      if (service.status === 'paused') {
        toasts.success('Monitoring resumed', `${service.name} is being probed again.`)
      } else {
        toasts.info('Monitoring paused', `${service.name} will not raise new incidents.`)
      }
    } catch (error) {
      toasts.error('Could not change monitoring state', error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: 'Beacon', to: '/' },
          { label: 'Services', to: '/services' },
          { label: service.name },
        ]}
        title={service.name}
        meta={<StatusBadge status={service.status} />}
        description={service.description || `${MONITORING_METHOD_LABEL[service.method]} checks every ${intervalMinutes} min`}
        actions={
          <>
            <Button variant="ghost" onClick={() => void query.refetch()} aria-label="Refresh data" title="Refresh">
              <RefreshCw />
            </Button>
            <Button onClick={toggle} loading={busy} variant="secondary">
              {service.status === 'paused' ? <Play /> : <Pause />}
              {service.status === 'paused' ? 'Resume' : 'Pause'}
            </Button>
            <Button onClick={() => setEditOpen(true)} variant="primary">
              <Pencil /> Edit
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Current response" value={formatMs(service.currentResponseTimeMs)} detail={`Timeout ${formatMs(service.timeoutMs)}`} tone={service.status === 'degraded' ? 'warn' : 'default'} />
        <MetricCard label="Average (30d)" value={formatMs(service.avgResponseTimeMs)} detail={`Checked every ${intervalMinutes} min`} />
        <MetricCard label="Uptime (30d)" value={formatPercent(service.uptime30d)} tone={service.uptime30d !== null && service.uptime30d < 99 ? 'warn' : 'default'} detail="Weighted degraded = 35%" />
        <MetricCard label="Open incidents" value={openIncidents.length} tone={openIncidents.some((i) => i.severity === 'critical') ? 'crit' : openIncidents.length ? 'warn' : 'default'} detail={openIncidents.length ? 'Requires attention' : 'None in progress'} />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Response time"
          description="Average and p95 per 6 hours, last 30 days"
          actions={<span className="text-2xs text-faint">{response.reduce((n, p) => n + p.checks, 0).toLocaleString()} samples</span>}
        >
          <div className="px-2 py-3">
            <ResponseTimeChart data={response} range="30d" height={230} />
          </div>
        </Panel>

        <Panel title="Monitoring configuration" bodyClassName="p-0">
          <dl className="divide-y divide-line text-[13px]">
            <Row label="Environment"><EnvBadge environment={service.environment} /></Row>
            <Row label="Method">{MONITORING_METHOD_LABEL[service.method]}</Row>
            <Row label="Endpoint"><span className="break-all font-mono text-xs text-muted">{service.url}</span></Row>
            <Row label="Interval">{intervalMinutes} min</Row>
            <Row label="Timeout">{formatMs(service.timeoutMs)}</Row>
            {service.expectedStatus && <Row label="Expected status"><span className="tnum">{service.expectedStatus}</span></Row>}
            <Row label="Last check">{formatTimestamp(service.lastCheckedAt, settings, now)}</Row>
            <Row label="Created">{formatTimestamp(service.createdAt, settings, now)}</Row>
            <Row label="Slug"><span className="font-mono text-xs text-muted">{service.slug}</span></Row>
            {service.tags?.length > 0 && (
              <Row label="Tags">
                <span className="flex flex-wrap justify-end gap-1">
                  {service.tags.map((t) => <Tag key={t}>{t}</Tag>)}
                </span>
              </Row>
            )}
          </dl>
          <div className="flex items-center justify-between border-t border-line px-3 py-2.5">
            <Link to={`/history?serviceId=${service.id}`} className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
              <ExternalLink className="size-3" /> Full check history
            </Link>
            <Button size="sm" variant="danger-ghost" onClick={() => setDeleteOpen(true)}>
              <Trash2 /> Delete
            </Button>
          </div>
        </Panel>
      </div>

      <Panel title="Availability" description="Last 30 days, 6-hour buckets (colour = coverage)">
        <div className="px-3 py-3">
          <AvailabilityBar buckets={availability} />
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Recent checks" description="Latest 40 probes" bodyClassName="p-0">
          {recentChecks.length ? (
            <Table density="compact" minWidth={420} caption="Recent health checks">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col" className="text-right">Status</th>
                  <th scope="col" className="text-right">Latency</th>
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {recentChecks.slice(0, 12).map((check) => (
                  <tr key={check.id}>
                    <Td><span className="tnum text-xs text-muted">{formatTimestamp(check.timestamp, settings, now)}</span></Td>
                    <Td align="right">
                      <span className="inline-flex items-baseline justify-end gap-1.5">
                        <span className={`text-xs font-medium ${CHECK_STATUS_TONE[check.status] ?? 'text-muted'}`}>
                          {CHECK_STATUS_LABEL[check.status] ?? check.status}
                        </span>
                        {check.statusCode !== null && <span className="tnum text-2xs text-faint">{check.statusCode}</span>}
                      </span>
                    </Td>
                    <Td align="right"><span className="tnum text-xs">{formatMs(check.responseTimeMs)}</span></Td>
                    <Td><span className="truncate text-xs text-faint">{check.error ?? '—'}</span></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="No checks recorded" description="Checks appear here once monitoring runs." />
          )}
        </Panel>

        <Panel title="Incidents" description={`${openIncidents.length} open · ${incidents.length - openIncidents.length} resolved in 30 days`} bodyClassName="p-0">
          {incidents.length ? (
            <ul className="divide-y divide-line">
              {incidents.slice(0, 6).map((inc) => (
                <li key={inc.id} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SeverityBadge severity={inc.severity} />
                    <IncidentStatusBadge status={inc.status} />
                    <span className="ml-auto tnum text-2xs text-faint">
                      {formatTimestamp(inc.startedAt, settings, now)}
                      {' · '}
                      {inc.resolvedAt ? formatDuration(inc.resolvedAt - inc.startedAt) : `${formatDuration(now - inc.startedAt)} so far`}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] text-fg">{inc.title}</p>
                  <p className="truncate text-xs text-faint">{inc.summary}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No incidents" description="This service has not had a recorded outage in the last 30 days." />
          )}
          <div className="border-t border-line px-3 py-2">
            <Link to={`/incidents?serviceId=${service.id}`} className="text-xs text-accent hover:underline">
              All incidents for this service
            </Link>
          </div>
        </Panel>
      </div>

      <ServiceFormDialog
        open={editOpen}
        service={service}
        existing={services.data ?? []}
        onClose={() => setEditOpen(false)}
      />
      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${service.name}?`}
        description="The service, its check history and its incidents will be permanently removed."
        confirmLabel="Delete service"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await deleteService.mutateAsync(service.id)
            toasts.success('Service deleted', `${service.name} was removed from monitoring.`)
            navigate('/services')
          } catch (error) {
            toasts.error('Could not delete service', error.message)
          }
        }}
      />
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-3 px-3 py-2">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-fg">{children}</dd>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="space-y-2 border-b border-line pb-4">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-56" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[88px] rounded-lg" />)}
      </div>
      <TableSkeleton rows={6} />
    </div>
  )
}
