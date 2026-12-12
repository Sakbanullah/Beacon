import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, ShieldCheck } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { FilterSelect, SearchInput, Toolbar } from '../components/ui/Controls.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { EnvBadge, IncidentStatusBadge, SeverityBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States.jsx'
import { useIncidents } from '../features/incidents/api.js'
import { IncidentDetailDialog } from '../features/incidents/IncidentDetailDialog.jsx'
import { useServices } from '../features/services/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { useSettings } from '../features/settings/api.js'
import { formatDuration, formatTimestamp } from '../lib/format.js'
import { SEVERITIES, SEVERITY_LABEL } from '../lib/constants.js'

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'resolved', label: 'Resolved' },
]

export function IncidentsPage() {
  const [params, setParams] = useSearchParams()
  const { settings } = useSettings()
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [severity, setSeverity] = useState('')
  const [serviceId, setServiceId] = useState(params.get('serviceId') ?? '')
  const [search, setSearch] = useState('')
  const searchDebounced = useDebounce(search, 150)
  const [selectedId, setSelectedId] = useState(() => params.get('incidentId'))

  const services = useServices()
  const incidents = useIncidents({ status: status || undefined, severity: severity || undefined, serviceId: serviceId || undefined })

  const visible = useMemo(() => {
    const list = incidents.data ?? []
    if (!searchDebounced.trim()) return list
    const q = searchDebounced.toLowerCase()
    return list.filter((i) => `${i.title} ${i.serviceName} ${i.summary}`.toLowerCase().includes(q))
  }, [incidents.data, searchDebounced])

  // Read from the loaded list, not the filtered rows: a deep link must open
  // even when the current filters would hide that incident.
  const selected = (incidents.data ?? []).find((i) => i.id === selectedId) ?? null
  const [now] = useState(() => Date.now())

  const openIncident = (id) => {
    setSelectedId(id)
    const next = new URLSearchParams(params)
    next.set('incidentId', id)
    setParams(next, { replace: true })
  }

  const closeIncident = () => {
    setSelectedId(null)
    const next = new URLSearchParams(params)
    next.delete('incidentId')
    setParams(next, { replace: true })
  }

  const changeService = (value) => {
    setServiceId(value)
    const next = new URLSearchParams(params)
    if (value) next.set('serviceId', value)
    else next.delete('serviceId')
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[{ label: 'Beacon', to: '/' }, { label: 'Incidents' }]}
        title="Incidents"
        description="Recorded outages and degradations. Acknowledge to take ownership; resolve when the service is healthy."
      />

      <Panel bodyClassName="" title="Incident log" actions={incidents.data && <span className="tnum text-xs text-faint">{visible.length} shown</span>}>
        <Toolbar className="border-b border-line">
          <SegmentedControl label="Incident state" value={status} onChange={setStatus} options={FILTERS} size="sm" />
          <FilterSelect
            label="Severity"
            value={severity}
            onChange={setSeverity}
            options={SEVERITIES.map((s) => ({ value: s, label: SEVERITY_LABEL[s] }))}
          />
          <FilterSelect
            label="Service"
            value={serviceId}
            onChange={changeService}
            options={(services.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            className="min-w-[11rem]"
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search incidents…" className="w-full sm:ml-auto sm:w-56" />
        </Toolbar>

        {incidents.loading && !incidents.data ? (
          <TableSkeleton rows={8} cols={5} />
        ) : incidents.error ? (
          <ErrorState title="Could not load incidents" error={incidents.error} onRetry={incidents.reload} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={incidents.data.length ? 'No incidents match these filters' : 'No incidents recorded'}
            description={incidents.data.length ? 'Try a different state, severity or service.' : 'When a service fails or degrades, the incident appears here.'}
            action={
              (status || severity || serviceId || search) && (
                <Button size="sm" onClick={() => { setStatus(''); setSeverity(''); changeService(''); setSearch('') }}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {visible.map((incident) => {
              const open = incident.status !== 'resolved'
              const duration = (incident.resolvedAt ?? now) - incident.startedAt
              return (
                <li key={incident.id}>
                  <div className="group flex items-start gap-3 px-3 py-3 transition-colors hover:bg-surface-2/50">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${incident.severity === 'critical' ? 'bg-crit' : incident.severity === 'major' ? 'bg-warn' : 'bg-info'} ${open ? 'animate-live' : ''}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SeverityBadge severity={incident.severity} />
                        <IncidentStatusBadge status={incident.status} />
                        <EnvBadge environment={incident.environment} />
                        <span className="ml-auto tnum text-2xs text-faint">{open ? 'Ongoing' : formatDuration(duration)}</span>
                      </div>
                      <p className="mt-1 truncate">
                        <button
                          type="button"
                          onClick={() => openIncident(incident.id)}
                          className="max-w-full truncate text-left text-[13px] font-medium text-fg hover:text-accent hover:underline"
                        >
                          {incident.title}
                        </button>
                      </p>
                      <p className="truncate text-xs text-muted">
                        <Link to={`/services/${incident.serviceId}`} className="hover:underline">{incident.serviceName}</Link>
                        {' · started '}
                        {formatTimestamp(incident.startedAt, settings, now)}
                        {open && ` · ${formatDuration(now - incident.startedAt)} open`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openIncident(incident.id)}
                      title="Open details"
                      aria-label={`Open ${incident.title}`}
                    >
                      <ChevronRight />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      {selected && (
        <IncidentDetailDialog
          incident={selected}
          onClose={closeIncident}
          onChanged={() => incidents.reload()}
        />
      )}
    </div>
  )
}
