import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from './cn.js'

const TONE = {
  default: 'text-fg',
  ok: 'text-ok',
  warn: 'text-warn',
  crit: 'text-crit',
  accent: 'text-accent',
  idle: 'text-idle',
}

const TINT = {
  ok: 'tint-ok',
  warn: 'tint-warn',
  crit: 'tint-crit',
  idle: 'tint-idle',
}

/**
 * KPI tile: label, primary value, secondary detail, optional trend and an
 * optional sparkline ("chart" slot). Renders a link when `to` is provided.
 * `variant="primary"` gives the figure more weight for the top metric band.
 */
export function MetricCard({ label, value, detail, tone = 'default', trend, footer, to, variant = 'default', className, children }) {
  const Wrapper = to ? Link : 'div'
  const primary = variant === 'primary'
  // The KPI band stays flat unless a status needs attention; detail metrics keep their tint.
  const tint = primary
    ? (tone === 'warn' || tone === 'crit' ? TINT[tone] : undefined)
    : TINT[tone]
  return (
    <Wrapper
      {...(to ? { to } : {})}
      className={cn(
        'card group flex flex-col justify-between gap-2 px-3.5 transition-all duration-200',
        primary ? 'min-h-[104px] py-3.5' : 'min-h-[88px] py-3',
        tint,
        to && 'hover:border-line-strong hover:bg-surface-2/40 hover:shadow-soft',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-2xs font-medium uppercase tracking-wider text-muted">{label}</p>
        {trend && <Trend value={trend.value} label={trend.label} good={trend.good} />}
      </div>
      <div className="min-w-0">
        <p className={cn('stat font-semibold', primary ? 'text-[26px]' : 'text-xl', TONE[tone])}>{value}</p>
        {detail && <p className="mt-1.5 text-xs leading-snug text-muted">{detail}</p>}
      </div>
      {footer}
      {children}
    </Wrapper>
  )
}

function Trend({ value, label, good = 'up' }) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return (
      <span className="inline-flex items-center gap-0.5 text-2xs text-faint" title={label}>
        <Minus aria-hidden className="size-3" /> n/a
      </span>
    )
  }
  const flat = Math.abs(value) < 0.005
  const up = value > 0
  const positive = flat ? null : up === (good === 'up')
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn('tnum inline-flex items-center gap-0.5 text-2xs font-medium', flat ? 'text-faint' : positive ? 'text-ok' : 'text-crit')}
      title={label}
    >
      {!flat && <Icon aria-hidden className="size-3" />}
      {Math.abs(value).toFixed(2)}
    </span>
  )
}

/** A compact horizontal sparkline drawn as an SVG path. */
export function Sparkline({ values = [], tone = '--accent', className, height = 22 }) {
  const points = values.filter((v) => Number.isFinite(v))
  if (points.length < 2) return <div className={cn('w-full', className)} style={{ height }} aria-hidden />
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const w = 100
  const step = w / (points.length - 1)
  const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(2)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }} className={cn('w-full', className)} aria-hidden>
      <path d={path} fill="none" stroke={`var(${tone})`} strokeWidth="1.25" vectorEffect="non-scaling-stroke" opacity="0.85" />
    </svg>
  )
}
