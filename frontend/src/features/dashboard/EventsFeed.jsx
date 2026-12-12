import { Link } from 'react-router-dom'
import { CircleAlert, CheckCircle2, Eye, OctagonAlert, PauseCircle, PlusCircle, Settings2, Trash2, Radio } from 'lucide-react'
import { formatTimestamp } from '../../lib/format.js'

const ICON = {
  detected: { icon: Radio, tone: 'text-crit' },
  recovered: { icon: CheckCircle2, tone: 'text-ok' },
  resolved: { icon: CheckCircle2, tone: 'text-ok' },
  acknowledged: { icon: Eye, tone: 'text-warn' },
  paused: { icon: PauseCircle, tone: 'text-idle' },
  resumed: { icon: Radio, tone: 'text-info' },
  created: { icon: PlusCircle, tone: 'text-info' },
  updated: { icon: Settings2, tone: 'text-muted' },
  deleted: { icon: Trash2, tone: 'text-muted' },
  error: { icon: OctagonAlert, tone: 'text-crit' },
  warning: { icon: CircleAlert, tone: 'text-warn' },
}

/** Dense feed of recent monitoring events (incidents + user actions). */
export function EventsFeed({ events, settings }) {
  if (!events.length) {
    return <p className="px-3 py-6 text-center text-xs text-faint">No events in the last 24 hours.</p>
  }
  return (
    <ul className="divide-y divide-line">
      {events.map((event) => {
        const style = ICON[event.type] ?? ICON.updated
        const Icon = style.icon
        return (
          <li key={event.id} className="flex items-start gap-2.5 px-3 py-2">
            <Icon aria-hidden className={`mt-0.5 size-3.5 shrink-0 ${style.tone}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-fg" title={event.message}>{event.message}</p>
              <p className="text-2xs text-faint">
                {event.serviceId ? (
                  <Link to={`/services/${event.serviceId}`} className="hover:text-fg hover:underline">{event.serviceName}</Link>
                ) : (
                  event.serviceName
                )}
                {' · '}
                {formatTimestamp(event.at, settings)}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
