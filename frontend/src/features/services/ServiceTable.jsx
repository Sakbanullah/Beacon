import { Link, useNavigate } from 'react-router-dom'
import { ExternalLink, Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { Table, Td, Th } from '../../components/ui/Table.jsx'
import { EnvBadge, StatusBadge } from '../../components/ui/Badge.jsx'
import { Sparkline } from '../../components/ui/MetricCard.jsx'
import { ActionMenu } from '../../components/ui/Menu.jsx'
import { formatMs, formatPercent, formatTimestamp } from '../../lib/format.js'
import { MONITORING_METHOD_LABEL, TONE } from '../../lib/constants.js'
import { useNow } from '../../hooks/useNow.js'

/**
 * Services data table. The row navigates on click; the name is a real link so
 * keyboard users get native Enter handling and the action menu stays reachable.
 */
export function ServiceTable({ services, sort, onSort, settings, actions, density = 'comfortable' }) {
  const now = useNow()
  return (
    <Table density={density} minWidth={860} caption="Monitored services">
      <thead>
        <tr>
          <Th sortKey="name" sort={sort} onSort={onSort}>Service</Th>
          <Th sortKey="status" sort={sort} onSort={onSort}>Status</Th>
          <Th>Environment</Th>
          <Th>Method</Th>
          <Th align="right" sortKey="response" sort={sort} onSort={onSort}>Response</Th>
          <Th align="right" sortKey="uptime" sort={sort} onSort={onSort}>Uptime 30d</Th>
          <Th>Last check</Th>
          {settings.showSparklines && <th scope="col" className="hidden xl:table-cell">Trend</th>}
          <Th align="right"><span className="sr-only">Actions</span></Th>
        </tr>
      </thead>
      <tbody>
        {services.map((service) => (
          <ServiceRow key={service.id} service={service} settings={settings} actions={actions} now={now} />
        ))}
      </tbody>
    </Table>
  )
}

function ServiceRow({ service, settings, actions, now }) {
  const navigate = useNavigate()
  const go = () => navigate(`/services/${service.id}`)

  return (
    <tr
      data-clickable="true"
      tabIndex={0}
      onClick={go}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          go()
        }
      }}
    >
      <Td>
        <div className="flex min-w-0 flex-col">
          <Link
            to={`/services/${service.id}`}
            onClick={(event) => event.stopPropagation()}
            className="truncate font-medium text-fg hover:underline"
          >
            {service.name}
          </Link>
          <span className="truncate font-mono text-2xs text-faint">{service.url}</span>
        </div>
      </Td>
      <Td><StatusBadge status={service.status} /></Td>
      <Td><EnvBadge environment={service.environment} /></Td>
      <Td><span className="text-xs text-muted">{MONITORING_METHOD_LABEL[service.method]}</span></Td>
      <Td align="right"><span className="tnum">{settings.showCheckerStatus ? formatMs(service.currentResponseTimeMs) : '—'}</span></Td>
      <Td align="right"><span className="tnum">{formatPercent(service.uptime30d)}</span></Td>
      <Td><span className="tnum text-xs text-muted">{formatTimestamp(service.lastCheckedAt, settings, now)}</span></Td>
      {settings.showSparklines && (
        <Td className="hidden w-28 xl:table-cell">
          <Sparkline values={service.sparkline} tone={service.status === 'degraded' ? TONE.warn : service.status === 'down' ? TONE.crit : TONE.accent} />
        </Td>
      )}
      <Td align="right">
        <ActionMenu
          label={`Actions for ${service.name}`}
          items={[
            { key: 'open', label: 'View details', icon: <ExternalLink />, onSelect: go },
            { key: 'edit', label: 'Edit configuration', icon: <Pencil />, onSelect: () => actions.onEdit(service) },
            service.status === 'paused'
              ? { key: 'resume', label: 'Resume monitoring', icon: <Play />, onSelect: () => actions.onResume(service) }
              : { key: 'pause', label: 'Pause monitoring', icon: <Pause />, onSelect: () => actions.onPause(service) },
            { key: 'sep', separator: true },
            { key: 'delete', label: 'Delete service', icon: <Trash2 />, tone: 'danger', onSelect: () => actions.onDelete(service) },
          ]}
        />
      </Td>
    </tr>
  )
}
