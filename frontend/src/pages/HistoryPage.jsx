import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { History as HistoryIcon } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { FilterSelect, Toolbar } from '../components/ui/Controls.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { Pagination, Table, Td } from '../components/ui/Table.jsx'
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States.jsx'
import { TimezoneNote } from '../components/ui/TimezoneNote.jsx'
import { useHistory } from '../features/history/api.js'
import { useServices } from '../features/services/api.js'
import { useSettings } from '../features/settings/api.js'
import { formatMs, formatTimestamp } from '../lib/format.js'
import { MONITORING_METHOD_LABEL } from '../lib/constants.js'

const RANGE_OPTIONS = [
  { value: '1h', label: '1h' },
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
]
const RANGE_HOURS = { '1h': 1, '24h': 24, '7d': 168, '30d': 720 }
const PAGE_SIZES = [10, 25, 50, 100]

const STATUS_TEXT = {
  up: 'text-ok',
  degraded: 'text-warn',
  down: 'text-crit',
}

const CHECK_STATUS_LABEL = { up: 'Up', degraded: 'Degraded', down: 'Down' }

export function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const { settings } = useSettings()
  const services = useServices()
  const [serviceId, setServiceId] = useState(params.get('serviceId') ?? '')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [range, setRange] = useState(RANGE_HOURS[params.get('range')] ? params.get('range') : '24h')
  const [page, setPage] = useState(Number(params.get('page')) > 0 ? Number(params.get('page')) : 1)
  const [pageSize, setPageSize] = useState(settings.checksPerPage)

  // URL is the shareable source of the filter state.
  useEffect(() => {
    const next = new URLSearchParams()
    if (serviceId) next.set('serviceId', serviceId)
    if (status) next.set('status', status)
    if (range !== '24h') next.set('range', range)
    if (page > 1) next.set('page', String(page))
    setParams(next, { replace: true })
  }, [serviceId, status, range, page, setParams])

  const [to] = useState(() => Date.now())
  const from = to - RANGE_HOURS[range] * 3_600_000
  const query = useHistory({ serviceId: serviceId || undefined, status: status || undefined, from, to, page, pageSize })
  const rows = query.data?.rows ?? []
  const selectedService = (services.data ?? []).find((s) => s.id === serviceId)

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[{ label: 'Beacon', to: '/' }, { label: 'History' }]}
        title="Monitoring history"
        description="Individual health checks recorded across all monitored endpoints."
      />

      <Panel bodyClassName="" title="Checks" actions={<span className="tnum text-xs text-faint">{query.data ? `${query.data.total.toLocaleString()} checks` : '…'}</span>}>
        <Toolbar className="border-b border-line">
          <SegmentedControl label="Time range" value={range} onChange={(v) => { setRange(v); setPage(1) }} options={RANGE_OPTIONS} size="sm" />
          <FilterSelect
            label="Service"
            value={serviceId}
            onChange={(v) => { setServiceId(v); setPage(1) }}
            options={(services.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            className="min-w-[11rem]"
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={(v) => { setStatus(v); setPage(1) }}
            options={[
              { value: 'up', label: 'Up' },
              { value: 'degraded', label: 'Degraded' },
              { value: 'down', label: 'Down' },
            ]}
          />
          <FilterSelect
            label="Rows"
            allLabel={null}
            value={pageSize}
            onChange={(v) => { setPageSize(Number(v)); setPage(1) }}
            options={PAGE_SIZES.map((n) => ({ value: n, label: `${n} per page` }))}
            className="ml-auto"
          />
        </Toolbar>

        {query.loading && !query.data ? (
          <TableSkeleton rows={10} cols={6} />
        ) : query.error ? (
          <ErrorState title="Could not load check history" error={query.error} onRetry={query.reload} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title="No checks in this window"
            description={selectedService ? `No ${selectedService.name} checks match these filters in the last ${range}.` : 'Try a wider time range or clear the status filter.'}
            action={<Button size="sm" onClick={() => { setStatus(''); setRange('30d') }}>Search 30 days</Button>}
          />
        ) : (
          <>
            <Table density={settings.density} minWidth={720} caption="Health check history">
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Service</th>
                  <th scope="col">Environment</th>
                  <th scope="col">Method</th>
                  <th scope="col" className="text-right">Status</th>
                  <th scope="col" className="text-right">Response</th>
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <Td><span className="tnum whitespace-nowrap text-xs text-muted">{formatTimestamp(row.timestamp, { ...settings, timestamps: 'absolute' })}</span></Td>
                    <Td><span className="truncate text-[13px] text-fg">{row.serviceName}</span></Td>
                    <Td><span className="text-xs capitalize text-muted">{row.environment}</span></Td>
                    <Td><span className="text-xs text-muted">{MONITORING_METHOD_LABEL[row.method]}</span></Td>
                    <Td align="right">
                      <span className="inline-flex items-baseline justify-end gap-1.5">
                        <span className={`text-xs font-medium ${STATUS_TEXT[row.status] ?? 'text-muted'}`}>{CHECK_STATUS_LABEL[row.status] ?? row.status}</span>
                        {row.statusCode !== null && <span className="tnum text-2xs text-faint">{row.statusCode}</span>}
                      </span>
                    </Td>
                    <Td align="right"><span className="tnum text-xs">{formatMs(row.responseTimeMs)}</span></Td>
                    <Td><span className="truncate text-xs text-faint">{row.error ?? 'OK'}</span></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={query.data.page} pages={query.data.pages} pageSize={query.data.pageSize} total={query.data.total} onPageChange={setPage} />
          </>
        )}
        <div className="border-t border-line px-3 py-2">
          <TimezoneNote />
        </div>
      </Panel>
    </div>
  )
}
