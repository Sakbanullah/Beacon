import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { FilterSelect, SearchInput, Toolbar } from '../components/ui/Controls.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { Pagination } from '../components/ui/Table.jsx'
import { EnvBadge, IncidentStatusBadge, SeverityBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States.jsx'
import { useIncidents } from '../features/incidents/api.js'
import { IncidentDetailDialog } from '../features/incidents/IncidentDetailDialog.jsx'
import { useServices } from '../features/services/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { useNow } from '../hooks/useNow.js'
import { useUrlFilters } from '../hooks/useUrlFilters.js'
import { useSettings } from '../features/settings/api.js'
import { formatDuration, formatTimestamp } from '../lib/format.js'
import { SEVERITIES, SEVERITY_LABEL } from '../lib/constants.js'

const PAGE_SIZE = 10

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'resolved', label: 'Resolved' },
]

export function IncidentsPage() {
  const { settings } = useSettings()
  const { values, patch } = useUrlFilters(['status', 'severity', 'serviceId', 'search', 'incidentId', 'page'])
  const { status, severity, serviceId, search, incidentId: selectedId } = values
  const searchDebounced = useDebounce(search, 150)
  const page = Number(values.page) > 0 ? Number(values.page) : 1
  const changePage = (next) => patch({ page: next > 1 ? next : '' })

  const services = useServices()
  const incidents = useIncidents({ status: status || undefined, severity: severity || undefined, serviceId: serviceId || undefined })

  const visible = useMemo(() => {
    const list = incidents.data ?? []
    if (!searchDebounced.trim()) return list
    const q = searchDebounced.toLowerCase()
    return list.filter((i) => `${i.title} ${i.serviceName} ${i.summary}`.toLowerCase().includes(q))
  }, [incidents.data, searchDebounced])

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const rows = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  // Read from the loaded list, not the filtered rows: a deep link must open
  // even when the current filters would hide that incident.
  const selected = (incidents.data ?? []).find((i) => i.id === selectedId) ?? null
  const now = useNow()

  const openIncident = (id) => patch({ incidentId: id })

  const closeIncident = () => patch({ incidentId: '' })

  const changeService = (value) => patch({ serviceId: value, page: '' })

  const changeFilter = (key) => (value) => patch({ [key]: value, page: '' })

  return (
    <div className="space-y-4">
      <PageHeader
        title="Incidents"
        description="Recorded outages and degradations. Acknowledge to take ownership; resolve when the service is healthy."
      />

      <Panel bodyClassName="">
        <Toolbar className="border-b border-line bg-surface-2/30">
          <SegmentedControl label="Incident state" value={status} onChange={changeFilter('status')} options={FILTERS} size="sm" />
          <FilterSelect
            label="Severity"
            value={severity}
            onChange={changeFilter('severity')}
            options={SEVERITIES.map((s) => ({ value: s, label: SEVERITY_LABEL[s] }))}
          />
          <FilterSelect
            label="Service"
            value={serviceId}
            onChange={changeService}
            options={(services.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            className="min-w-[11rem]"
          />
          <SearchInput value={search} onChange={changeFilter('search')} placeholder="Search incidents…" className="w-full sm:ml-auto sm:w-56" />
          {incidents.data && <span className="tnum hidden text-xs text-faint md:inline">{visible.length} shown</span>}
        </Toolbar>

        {incidents.isPending ? (
          <TableSkeleton rows={8} cols={5} />
        ) : incidents.error ? (
          <ErrorState title="Could not load incidents" error={incidents.error} onRetry={() => void incidents.refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={incidents.data.length ? 'No incidents match these filters' : 'No incidents recorded'}
            description={incidents.data.length ? 'Try a different state, severity or service.' : 'When a service fails or degrades, the incident appears here.'}
            action={
              (status || severity || serviceId || search) && (
                <Button size="sm" onClick={() => patch({ status: '', severity: '', serviceId: '', search: '', page: '' })}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((incident) => {
              const open = incident.status !== 'resolved'
              const duration = (incident.resolvedAt ?? now) - incident.startedAt
              return (
                <li key={incident.id} className="px-4 py-3 transition-colors hover:bg-surface-2/50">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SeverityBadge severity={incident.severity} />
                    <IncidentStatusBadge status={incident.status} />
                    <EnvBadge environment={incident.environment} />
                    <span className="tnum ml-auto text-2xs text-faint">{open ? `${formatDuration(duration)} so far` : formatDuration(duration)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openIncident(incident.id)}
                    className="mt-1.5 block max-w-full truncate text-left text-[13px] font-medium text-fg hover:text-accent hover:underline"
                  >
                    {incident.title}
                  </button>
                  <p className="mt-0.5 truncate text-2xs text-faint">
                    <Link to={`/services/${incident.serviceId}`} className="hover:text-fg hover:underline">{incident.serviceName}</Link>
                    {' · started '}
                    {formatTimestamp(incident.startedAt, settings, now)}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
        {visible.length > PAGE_SIZE && (
          <Pagination page={current} pages={pages} pageSize={PAGE_SIZE} total={visible.length} onPageChange={changePage} />
        )}
      </Panel>

      {selected && (
        <IncidentDetailDialog
          incident={selected}
          onClose={closeIncident}
        />
      )}
    </div>
  )
}
