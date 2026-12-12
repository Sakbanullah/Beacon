import { Clock } from 'lucide-react'


/** Small caption showing the viewer's timezone, used under time-based tables. */
export function TimezoneNote({ className }) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  return (
    <span className={`inline-flex items-center gap-1 text-2xs text-faint ${className ?? ''}`}>
      <Clock aria-hidden className="size-3" />
      Times shown in {tz.replace(/_/g, ' ')}
    </span>
  )
}
