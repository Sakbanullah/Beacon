import { cn } from './cn.js'
import {
  SERVICE_STATUS_LABEL,
  SEVERITY_LABEL,
  ENVIRONMENT_LABEL,
  INCIDENT_STATUS_LABEL,
  BUG_STATUS_LABEL,
} from '../../lib/constants.js'

const STATUS_STYLE = {
  operational: 'text-ok border-ok/30 bg-ok/10',
  degraded: 'text-warn border-warn/30 bg-warn/10',
  down: 'text-crit border-crit/30 bg-crit/10',
  paused: 'text-idle border-line-strong bg-surface-2',
  unknown: 'text-idle border-line-strong bg-surface-2',
}

const SEVERITY_STYLE = {
  critical: 'text-crit border-crit/40 bg-crit/10',
  major: 'text-warn border-warn/40 bg-warn/10',
  minor: 'text-info border-info/35 bg-info/10',
  warning: 'text-muted border-line-strong bg-surface-2',
  high: 'text-warn border-warn/40 bg-warn/10',
  medium: 'text-info border-info/35 bg-info/10',
  low: 'text-idle border-line-strong bg-surface-2',
}

const INCIDENT_STYLE = {
  active: 'text-crit border-crit/40 bg-crit/10',
  acknowledged: 'text-warn border-warn/40 bg-warn/10',
  resolved: 'text-ok border-ok/30 bg-ok/10',
}

const BUG_STYLE = {
  open: 'text-crit border-crit/40 bg-crit/10',
  in_progress: 'text-warn border-warn/40 bg-warn/10',
  resolved: 'text-ok border-ok/30 bg-ok/10',
}

const DOT = {
  operational: 'bg-ok',
  degraded: 'bg-warn',
  down: 'bg-crit animate-live',
  paused: 'bg-idle',
  unknown: 'bg-idle',
  critical: 'bg-crit animate-live',
  major: 'bg-warn',
  minor: 'bg-info',
  warning: 'bg-idle',
  high: 'bg-warn',
  medium: 'bg-info',
  low: 'bg-idle',
}

export function BugStatusBadge({ status, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-1.5 py-0.5 text-2xs font-medium',
        BUG_STYLE[status] ?? BUG_STYLE.open,
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', status === 'resolved' ? 'bg-ok' : status === 'in_progress' ? 'bg-warn' : 'bg-crit')} />
      {BUG_STATUS_LABEL[status] ?? status}
    </span>
  )
}

const HEAVY_STATUS = { 4: 'operational', 3: 'degraded', 2: 'down' }

export function StatusDot({ status, heavy = false, className }) {
  const resolved = HEAVY_STATUS[status] ?? status
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2 shrink-0 rounded-full', DOT[resolved] ?? 'bg-idle', heavy && 'size-2.5', className)}
    />
  )
}

export function StatusBadge({ status, className }) {
  const resolved = HEAVY_STATUS[status] ?? status
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-2xs font-medium leading-4',
        STATUS_STYLE[resolved] ?? STATUS_STYLE.unknown,
        className,
      )}
    >
      <StatusDot status={resolved} />
      {SERVICE_STATUS_LABEL[resolved] ?? resolved}
    </span>
  )
}

export function SeverityBadge({ severity, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-2xs font-medium capitalize leading-4',
        SEVERITY_STYLE[severity] ?? SEVERITY_STYLE.warning,
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', DOT[severity])} />
      {SEVERITY_LABEL[severity] ?? severity}
    </span>
  )
}

export function IncidentStatusBadge({ status, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-1.5 py-0.5 text-2xs font-medium leading-4',
        INCIDENT_STYLE[status],
        className,
      )}
    >
      {INCIDENT_STATUS_LABEL[status] ?? status}
    </span>
  )
}

const ENV_STYLE = {
  production: 'text-crit/90 border-crit/25 bg-crit/5',
  staging: 'text-warn/90 border-warn/25 bg-warn/5',
  development: 'text-info border-info/25 bg-info/5',
}

export function EnvBadge({ environment, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-1.5 py-0.5 text-2xs font-medium capitalize leading-4',
        ENV_STYLE[environment] ?? ENV_STYLE.development,
        className,
      )}
    >
      {ENVIRONMENT_LABEL[environment] ?? environment}
    </span>
  )
}

export function Tag({ children }) {
  return (
    <span className="inline-flex items-center rounded bg-surface-2 px-1.5 py-0.5 text-2xs text-muted ring-1 ring-inset ring-line">
      {children}
    </span>
  )
}

/**
 * Neutral metadata label used in dense list rows (category, severity,
 * confidence, source agent). Tone is conveyed by the text, not by colour.
 */
export function MetaBadge({ label, value, tone = 'neutral', className }) {
  if (value === null || value === undefined || value === '') return null
  const toneClass = {
    neutral: 'text-muted border-line-strong bg-surface-2',
    crit: 'text-crit border-crit/30 bg-crit/5',
    warn: 'text-warn border-warn/30 bg-warn/5',
    info: 'text-info border-info/30 bg-info/5',
    ok: 'text-ok border-ok/30 bg-ok/5',
  }[tone] ?? 'text-muted border-line-strong bg-surface-2'
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-px text-2xs leading-4',
        toneClass,
        className,
      )}
    >
      {label && <span className="text-faint">{label}</span>}
      <span className="truncate">{value}</span>
    </span>
  )
}

const SEVERITY_TONE = { critical: 'crit', major: 'warn', high: 'warn', minor: 'info', medium: 'info', warning: 'neutral', low: 'neutral' }
const CONFIDENCE_TONE = { high: 'ok', medium: 'info', low: 'warn' }
const humanize = (value) =>
  typeof value === 'string'
    ? value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : value

/** Severity badge tuned for compact rows; accepts both bug and finding scales. */
export function CompactSeverityBadge({ severity, className }) {
  if (!severity) return null
  const tone = SEVERITY_TONE[severity] ?? 'neutral'
  const label = SEVERITY_LABEL[severity] ?? (typeof severity === 'string' ? severity.charAt(0).toUpperCase() + severity.slice(1) : severity)
  return <MetaBadge value={label} tone={tone} className={className} />
}

/** Confidence badge for finding metadata. */
export function ConfidenceBadge({ confidence, className }) {
  if (!confidence) return null
  const label = typeof confidence === 'string' ? confidence.charAt(0).toUpperCase() + confidence.slice(1) : confidence
  return <MetaBadge label="Confidence" value={label} tone={CONFIDENCE_TONE[confidence] ?? 'neutral'} className={className} />
}

/** Source of a finding: manual or an agent name. */
export function SourceBadge({ source, agent, className }) {
  const value = source === 'agent' ? (agent || 'Agent') : humanize(source)
  return <MetaBadge value={value} tone="info" className={className} />
}
