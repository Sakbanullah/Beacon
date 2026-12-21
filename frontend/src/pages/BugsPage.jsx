import { useMemo, useState } from 'react'
import { Plus, X, Filter } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { SearchInput, FilterSelect, Toolbar } from '../components/ui/Controls.jsx'
import { Table, Th, Td, Pagination } from '../components/ui/Table.jsx'
import { BugStatusBadge, SeverityBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States.jsx'
import { useBugs } from '../features/bugs/api.js'
import { BugFormDialog } from '../features/bugs/BugFormDialog.jsx'
import { BugDetailDialog } from '../features/bugs/BugDetailDialog.jsx'
import { useDebounce } from '../hooks/useDebounce.js'
import { useUrlFilters } from '../hooks/useUrlFilters.js'
import { useSettings } from '../features/settings/api.js'
import { formatTimestamp } from '../lib/format.js'
import { effectiveSeverity, filterFindings, paginateFindings, projectOptions, FINDING_SEVERITIES } from '../lib/findingFilters.js'
import {
  BUG_STATUSES,
  BUG_STATUS_LABEL,
  SEVERITY_LABEL,
} from '../lib/constants.js'
import { useServices } from '../features/services/api.js'

const SEVERITY_OPTIONS = FINDING_SEVERITIES.map((value) => ({
  value,
  label: SEVERITY_LABEL[value] ?? value,
}))

const toDateTime = (value) => {
  const d = value ? new Date(value) : null
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined
}

const PAGE_SIZE = 10
const FILTERS = [
  { value: '', label: 'All' },
  ...BUG_STATUSES.map((s) => ({ value: s, label: BUG_STATUS_LABEL[s] })),
]

export function BugsPage() {
  const { settings } = useSettings()
  const services = useServices()
  const { values, patch } = useUrlFilters(['status', 'project', 'severity', 'search', 'sort', 'order', 'page'])
  const { status, project, severity, search } = values
  const debouncedSearch = useDebounce(search, 150)
  const sort = { key: values.sort || 'updatedAt', order: values.order || 'desc' }
  const page = Number(values.page) > 0 ? Number(values.page) : 1
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [selectedId, setSelectedId] = useState(null)

  const query = useBugs({
    status: status || undefined,
    search: debouncedSearch || undefined,
    sort: sort.key,
    order: sort.order,
  })

  const projects = useMemo(
    () => projectOptions(services.data ?? [], query.data ?? [], project),
    [services.data, query.data, project],
  )

  const selected = (query.data ?? []).find((b) => b.id === selectedId) ?? null

  const filtered = useMemo(
    () => filterFindings(query.data ?? [], { project, severity, search: debouncedSearch }),
    [query.data, project, severity, debouncedSearch],
  )

  const {
    rows,
    page: current,
    pages,
  } = useMemo(
    () => paginateFindings(filtered, page, PAGE_SIZE),
    [filtered, page],
  )
  const hasActiveFilters = Boolean(status || project || severity || search)

  const clearFilters = () => patch({ status: '', project: '', severity: '', search: '', page: '' })

  const changeFilter = (key) => (value) => patch({ [key]: value, page: '' })

  const changePage = (next) => patch({ page: next > 1 ? next : '' })

  const onSort = (key) => {
    const order = sort.key === key && sort.order === 'asc' ? 'desc' : 'asc'
    patch({ sort: key, order, page: '' })
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (bug) => {
    setEditing(bug)
    setSelectedId(null)
    setFormOpen(true)
  }

  const retry = () => void query.refetch()

  return (
    <div className="space-y-4">
      <PageHeader
        title="Findings"
        description="Personal record of project findings. Capture them now so they do not disappear tomorrow."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus /> Add finding
          </Button>
        }
      />

      <Panel bodyClassName="">
        <Toolbar className="border-b border-line bg-surface-2/30">
          <SegmentedControl label="Bug status" value={status} onChange={changeFilter('status')} options={FILTERS} size="sm" />
          <FilterSelect
            label="Project"
            value={project}
            onChange={changeFilter('project')}
            options={projects.map((p) => ({ value: p, label: p }))}
            allLabel="All projects"
            className={project ? '!border-accent/60 !text-accent' : undefined}
          />
          <FilterSelect
            label="Severity"
            value={severity}
            onChange={changeFilter('severity')}
            options={SEVERITY_OPTIONS}
            allLabel="All severities"
            className={severity ? '!border-accent/60 !text-accent' : undefined}
          />
          <SearchInput
            value={search}
            onChange={changeFilter('search')}
            placeholder="Search title, description or notes…"
            className="w-full sm:w-64"
          />
          {hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              <X /> Clear filters
            </Button>
          )}
          {query.data && (
            <span className="tnum ml-auto text-xs text-faint" title="Matching findings">
              {filtered.length} shown
            </span>
          )}
        </Toolbar>

        {query.error ? (
          <ErrorState title="Could not load bugs" error={query.error} onRetry={retry} />
        ) : query.isPending ? (
          <TableSkeleton rows={8} cols={3} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Filter}
            title="No findings match these filters"
            description={hasActiveFilters ? 'Try a different project, severity, status or search.' : 'Log the first finding so you will not forget it.'}
            action={
              hasActiveFilters ? (
                <Button size="sm" onClick={clearFilters}>Clear filters</Button>
              ) : (
                <Button size="sm" variant="primary" onClick={openCreate}>
                  <Plus /> Add finding
                </Button>
              )
            }
          />
        ) : (
          <>
            <Table minWidth={620} caption="Logged findings" className="findings-table">
              <colgroup>
                <col className="w-auto" />
                <col className="w-28" />
                <col className="w-32" />
              </colgroup>
              <thead>
                <tr>
                  <Th sortKey="title" sort={sort} onSort={onSort}>Finding</Th>
                  <Th sortKey="status" sort={sort} onSort={onSort}>Status</Th>
                  <Th sortKey="updatedAt" sort={sort} onSort={onSort}>Updated</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((bug) => {
                  const selectedRow = bug.id === selectedId
                  return (
                    <tr
                      key={bug.id}
                      tabIndex={0}
                      data-clickable="true"
                      data-selected={selectedRow ? 'true' : undefined}
                      aria-selected={selectedRow}
                      onClick={() => setSelectedId(bug.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter') setSelectedId(bug.id) }}
                    >
                      <Td className="max-w-0">
                        <div className="min-w-0">
                          <p className="truncate text-2xs leading-4 text-faint">{bug.project}</p>
                          <p className="truncate font-medium leading-5 text-fg">{bug.title}</p>
                          <div className="mt-1">
                            <SeverityBadge severity={effectiveSeverity(bug)} />
                          </div>
                        </div>
                      </Td>
                      <Td className="align-middle"><BugStatusBadge status={bug.status} className="whitespace-nowrap" /></Td>
                      <Td className="whitespace-nowrap align-middle text-xs text-muted" title={formatTimestamp(bug.updatedAt, settings)}>
                        <time dateTime={toDateTime(bug.updatedAt)}>{formatTimestamp(bug.updatedAt, settings)}</time>
                      </Td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
            <Pagination page={current} pages={pages} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={changePage} />
          </>
        )}
      </Panel>

      <BugFormDialog open={formOpen} bug={editing} onClose={() => setFormOpen(false)} />
      <BugDetailDialog
        open={Boolean(selected)}
        bug={selected}
        onClose={() => setSelectedId(null)}
        onEdit={openEdit}
        onDeleted={() => setSelectedId(null)}
      />
    </div>
  )
}
