import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LayoutGrid, List, Plus, ServerCrash } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Pagination } from '../components/ui/Table.jsx'
import { FilterSelect, SearchInput, Toolbar } from '../components/ui/Controls.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { ConfirmDialog } from '../components/ui/Dialog.jsx'
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States.jsx'
import { envOptions, statusOptions } from '../features/services/options.js'
import { useToggleServiceMonitoring, useDeleteService, useServices } from '../features/services/api.js'
import { ServiceTable } from '../features/services/ServiceTable.jsx'
import { ServiceCards } from '../features/services/ServiceCards.jsx'
import { ServiceFormDialog } from '../features/services/ServiceFormDialog.jsx'
import { useDebounce } from '../hooks/useDebounce.js'
import { useUrlFilters } from '../hooks/useUrlFilters.js'
import { useToasts } from '../hooks/useToasts.js'
import { useSettings } from '../features/settings/api.js'

const PAGE_SIZE = 10

export function ServicesPage({ createOnLoad = false }) {

  const navigate = useNavigate()
  const toasts = useToasts()
  const { settings, update } = useSettings()

  const { values, patch } = useUrlFilters(['search', 'status', 'environment', 'sort', 'order', 'page'])
  const search = values.search
  const debouncedSearch = useDebounce(search, 200)
  const status = values.status
  const environment = values.environment
  const sortKey = values.sort || 'status'
  const sortOrder = values.order || 'asc'
  const page = Number(values.page) > 0 ? Number(values.page) : 1
  const [view, setView] = useState(settings.defaultView)
  const [formOpen, setFormOpen] = useState(createOnLoad)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const query = useMemo(
    () => ({ search: debouncedSearch, status, environment, sort: sortKey, order: sortOrder }),
    [debouncedSearch, status, environment, sortKey, sortOrder],
  )
  const sort = { key: sortKey, order: sortOrder }
  const servicesQuery = useServices(query)
  const toggleService = useToggleServiceMonitoring()
  const deleteService = useDeleteService()

  const changeFilter = (key) => (value) => {
    patch({ [key]: value, page: '' })
  }

  const changePage = (next) => patch({ page: next > 1 ? next : '' })

  // The layout choice persists silently; no "save" button to remember.
  const changeView = (value) => {
    setView(value)
    update({ defaultView: value })
  }

  const onSort = (key) => {
    const order = sort.key === key && sort.order === 'asc' ? 'desc' : 'asc'
    patch({ sort: key, order, page: '' })
  }

  const all = servicesQuery.data ?? []

  const filtered = Boolean(debouncedSearch || status || environment)
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const rows = all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const toggleMonitoring = async (service) => {
    setBusyId(service.id)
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
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await deleteService.mutateAsync(deleting.id)
      toasts.success('Service deleted', `${deleting.name} was removed from monitoring.`)
      setDeleting(null)
    } catch (error) {
      toasts.error('Could not delete service', error.message)
    }
  }

  const actions = {
    navigate: (s) => navigate(`/services/${s.id}`),
    onEdit: (s) => {
      setEditing(s)
      setFormOpen(true)
    },
    onPause: toggleMonitoring,
    onResume: toggleMonitoring,
    onDelete: (s) => setDeleting(s),
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Services"
        description={servicesQuery.data ? `${all.length} registered services across ${new Set(all.map((s) => s.environment)).size} environments` : 'Registered monitoring endpoints'}
        actions={
          <>
            <SegmentedControl
              label="Layout"
              value={view}
              onChange={changeView}
              options={[
                { value: 'table', label: 'Table', icon: <List />, iconOnly: true, title: 'Table view' },
                { value: 'cards', label: 'Cards', icon: <LayoutGrid />, iconOnly: true, title: 'Card view' },
              ]}
            />
            <Button variant="primary" onClick={openCreate}>
              <Plus /> Add service
            </Button>
          </>
        }
      />

      <Panel bodyClassName="">
        <Toolbar className="border-b border-line bg-surface-2/30">
          <SearchInput value={search} onChange={changeFilter('search')} placeholder="Search name, URL or tag…" className="w-full sm:w-64" />
          <FilterSelect label="Status" value={status} onChange={changeFilter('status')} options={statusOptions} />
          <FilterSelect label="Environment" value={environment} onChange={changeFilter('environment')} options={envOptions} />
          <FilterSelect
            label="Sort"
            allLabel={null}
            value={sort.key}
            onChange={(key) => patch({ sort: key, page: '' })}
            options={[
              { value: 'name', label: 'Sort: name' },
              { value: 'status', label: 'Sort: status' },
              { value: 'uptime', label: 'Sort: uptime' },
              { value: 'response', label: 'Sort: response' },
            ]}
          />
          {filtered && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => patch({ search: '', status: '', environment: '', page: '' })}
            >
              Clear filters
            </Button>
          )}
          <span className="tnum ml-auto hidden text-xs text-faint sm:inline">{all.length} total</span>
        </Toolbar>

        {servicesQuery.isPending ? (
          <TableSkeleton rows={8} cols={7} />
        ) : servicesQuery.error ? (
          <ErrorState title="Could not load services" error={servicesQuery.error} onRetry={() => void servicesQuery.refetch()} />
        ) : all.length === 0 ? (
          <EmptyState
            icon={ServerCrash}
            title={filtered ? 'No services match these filters' : 'No services yet'}
            description={filtered ? 'Adjust the search or clear the filters to see all services.' : 'Add your first endpoint to start monitoring it.'}
            action={
              filtered ? (
                <Button
                  size="sm"
                  onClick={() => patch({ search: '', status: '', environment: '', page: '' })}
                >
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" variant="primary" onClick={openCreate}>
                  <Plus /> Add service
                </Button>
              )
            }
          />
        ) : view === 'table' ? (
          <ServiceTable services={rows} sort={sort} onSort={onSort} settings={settings} actions={actions} density={settings.density} />
        ) : (
          <ServiceCards services={rows} settings={settings} actions={actions} />
        )}

        {all.length > PAGE_SIZE && (
          <Pagination page={current} pages={pages} pageSize={PAGE_SIZE} total={all.length} onPageChange={changePage} />
        )}
      </Panel>

      {busyId && (
        <p role="status" className="text-2xs text-accent">
          Updating monitoring state…
        </p>
      )}

      <ServiceFormDialog
        open={formOpen}
        service={editing}
        existing={all}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        onSaved={(service, { created }) => {
          if (created) navigate(`/services/${service.id}`)
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name ?? 'service'}?`}
        description="The service, its check history and its incidents will be permanently removed."
        confirmLabel="Delete service"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
