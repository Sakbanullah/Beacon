import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCheck, Eye } from 'lucide-react'
import { Dialog } from '../../components/ui/Dialog.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { EnvBadge, IncidentStatusBadge, SeverityBadge } from '../../components/ui/Badge.jsx'
import { IncidentTimeline } from './IncidentTimeline.jsx'
import { useAcknowledgeIncident, useResolveIncident } from './api.js'
import { useToasts } from '../../hooks/useToasts.js'
import { useSettings } from '../settings/api.js'
import { useNow } from '../../hooks/useNow.js'
import { formatDuration, formatTimestamp } from '../../lib/format.js'

/** Incident detail with timeline and the acknowledge / resolve actions. */
export function IncidentDetailDialog({ incident, onClose, onChanged }) {
  // Keyed by id so each incident gets fresh state; safe to track a resolve
  // that changes status without remounting the dialog.
  return <IncidentDialogBody key={incident.id} incident={incident} onClose={onClose} onChanged={onChanged} />
}

function IncidentDialogBody({ incident, onClose, onChanged }) {
  const toasts = useToasts()
  const { settings } = useSettings()
  const acknowledge = useAcknowledgeIncident()
  const resolve = useResolveIncident()
  const [busy, setBusy] = useState(null)
  const [current, setCurrent] = useState(incident)

  const now = useNow()
  const open = current.status !== 'resolved'
  const duration = (current.resolvedAt ?? now) - current.startedAt

  const act = async (kind) => {
    setBusy(kind)
    try {
      const updated = kind === 'acknowledge' ? await acknowledge.mutateAsync(current.id) : await resolve.mutateAsync(current.id)
      setCurrent(updated)
      toasts[kind === 'acknowledge' ? 'info' : 'success'](
        kind === 'acknowledge' ? 'Incident acknowledged' : 'Incident resolved',
        `“${current.title}” was ${kind === 'acknowledge' ? 'acknowledged' : 'resolved'}.`,
      )
      onChanged?.(updated)
    } catch (error) {
      toasts.error(`Could not ${kind} incident`, error.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={current.title}
      size="lg"
      footer={
        open ? (
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button
              variant="secondary"
              disabled={current.status !== 'active'}
              loading={busy === 'acknowledge'}
              onClick={() => act('acknowledge')}
              title={current.status === 'acknowledged' ? 'Already acknowledged' : undefined}
            >
              <Eye /> {current.status === 'acknowledged' ? 'Acknowledged' : 'Acknowledge'}
            </Button>
            <Button variant="primary" loading={busy === 'resolve'} onClick={() => act('resolve')}>
              <CheckCheck /> Resolve incident
            </Button>
          </>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SeverityBadge severity={current.severity} />
          <IncidentStatusBadge status={current.status} />
          <EnvBadge environment={current.environment} />
          <Link to={`/services/${current.serviceId}`} className="ml-1 text-xs text-accent hover:underline">
            {current.serviceName}
          </Link>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-line bg-surface-2/40 p-3 text-xs sm:grid-cols-4">
          <Stat label="Started" value={formatTimestamp(current.startedAt, settings, now)} />
          <Stat label="Duration" value={formatDuration(duration)} />
          <Stat label="Acknowledged" value={current.acknowledgedAt ? formatTimestamp(current.acknowledgedAt, settings, now) : '—'} />
          <Stat label="Resolved" value={current.resolvedAt ? formatTimestamp(current.resolvedAt, settings, now) : '—'} />
        </dl>

        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-faint">Summary</h3>
          <p className="text-[13px] leading-relaxed text-muted">{current.summary}</p>
          {current.detection?.codes && (
            <p className="mt-1 text-xs text-faint">
              Observed status codes: <span className="font-mono text-muted">{current.detection.codes}</span>
            </p>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-faint">Timeline</h3>
          <IncidentTimeline incident={current} settings={settings} />
        </section>
      </div>
    </Dialog>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-faint">{label}</dt>
      <dd className="tnum mt-0.5 text-fg">{value}</dd>
    </div>
  )
}
