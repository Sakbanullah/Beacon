import { useState } from 'react'
import { Plus } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Panel } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { SegmentedControl } from '../components/ui/Form.jsx'
import { SearchInput, FilterSelect, Toolbar } from '../components/ui/Controls.jsx'
import { Table, Th, Td, Pagination } from '../components/ui/Table.jsx'
import { BugStatusBadge } from '../components/ui/Badge.jsx'
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States.jsx'
import { useBugs, useBugsChanged } from '../features/bugs/api.js'
import { BugFormDialog } from '../features/bugs/BugFormDialog.jsx'
import { BugDetailDialog } from '../features/bugs/BugDetailDialog.jsx'
import { useDebounce } from '../hooks/useDebounce.js'
import { useSettings } from '../features/settings/api.js'
import { formatTimestamp } from '../lib/format.js'
import {
  BUG_STATUSES,
  BUG_STATUS_LABEL,
  BUG_PROJECTS,
} from '../lib/constants.js'

const PAGE_SIZE = 10
const FILTERS = [
  { value: '', label: 'All' },
  ...BUG_STATUSES.map((s) => ({ value: s, label: BUG_STATUS_LABEL[s] })),
]

export function BugsPage() {
  const { settings } = useSettings()
  const [status, setStatus] = useState('')
  const [project, setProject] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 150)
  const [sort, setSort] = useState({ key: 'updatedAt', order: 'desc' })
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [selectedId, setSelectedId] = useState(null)

  const query = useBugs({
    status: status || undefined,
    project: project || undefined,
    search: debouncedSearch || undefined,
    sort: sort.key,
    order: sort.order,
  })

  useBugsChanged(query.reload)

  const all = query.data ?? []
  const selected = all.find((b) => b.id === selectedId) ?? null

  // Custom projects typed in the form show up in the filter too.
  const projects = Array.from(
    new Set([...BUG_PROJECTS, ...all.map((b) => b.project), project].filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b))

  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const rows = all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const changeFilter = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  const onSort = (key) => {
    setSort((s) => ({ key, order: s.key === key && s.order === 'asc' ? 'desc' : 'asc' }))
    setPage(1)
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

  const saved = () => query.reload()
  const changed = () => query.reload()
  const deleted = () => {
    setSelectedId(null)
    query.reload()
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Bug log"
        description="Personal record of project bugs. Capture them now so they do not disappear tomorrow."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus /> Add bug
          </Button>
        }
      />

      <Panel bodyClassName="">
        <Toolbar className="border-b border-line">
          <SegmentedControl label="Bug status" value={status} onChange={changeFilter(setStatus)} options={FILTERS} size="sm" />
          <FilterSelect
            label="Project"
            value={project}
            onChange={changeFilter(setProject)}
            options={projects.map((p) => ({ value: p, label: p }))}
            allLabel="All projects"
          />
          <SearchInput
            value={search}
            onChange={changeFilter(setSearch)}
            placeholder="Search title, description or notes…"
            className="w-full sm:w-72"
          />
        </Toolbar>

        {query.error ? (
          <ErrorState title="Could not load bugs" error={query.error} onRetry={query.reload} />
        ) : query.loading && !query.data ? (
          <TableSkeleton rows={8} cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No bugs here"
            description={all.length === 0 ? 'Log the first bug so you will not forget it.' : 'No bug matches the current filters.'}
            action={all.length === 0 ? <Button size="sm" variant="primary" onClick={openCreate}><Plus /> Add bug</Button> : undefined}
          />
        ) : (
          <>
            <Table minWidth={720} caption="Logged bugs">
              <thead>
                <tr>
                  <Th sortKey="title" sort={sort} onSort={onSort}>Bug</Th>
                  <Th sortKey="project" sort={sort} onSort={onSort}>Project</Th>
                  <Th sortKey="status" sort={sort} onSort={onSort}>Status</Th>
                  <Th sortKey="updatedAt" sort={sort} onSort={onSort}>Updated</Th>
                  <Th align="right">Notes</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((bug) => (
                  <tr
                    key={bug.id}
                    tabIndex={0}
                    data-clickable="true"
                    onClick={() => setSelectedId(bug.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setSelectedId(bug.id) }}
                  >
                    <Td className="max-w-[22rem]">
                      <p className="truncate font-medium text-fg">{bug.title}</p>
                      {bug.description && <p className="truncate text-2xs text-faint">{bug.description}</p>}
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{bug.project}</Td>
                    <Td><BugStatusBadge status={bug.status} /></Td>
                    <Td className="whitespace-nowrap text-muted">{formatTimestamp(bug.updatedAt, settings)}</Td>
                    <Td align="right" className="tnum text-muted">{bug.notes?.length ?? 0}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={current} pages={pages} pageSize={PAGE_SIZE} total={all.length} onPageChange={setPage} />
          </>
        )}
      </Panel>

      <BugFormDialog open={formOpen} bug={editing} onClose={() => setFormOpen(false)} onSaved={saved} />
      <BugDetailDialog
        open={Boolean(selected)}
        bug={selected}
        onClose={() => setSelectedId(null)}
        onEdit={openEdit}
        onDeleted={deleted}
        onChanged={changed}
      />
    </div>
  )
}
