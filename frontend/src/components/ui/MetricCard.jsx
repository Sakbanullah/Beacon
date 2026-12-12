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

/**
 * KPI tile: label, primary value, secondary detail, optional trend and an
 * optional sparkline ("chart" slot). Renders a link when `to` is provided.
 */
export function MetricCard({ label, value, detail, tone = 'default', trend, footer, to, className, children }) {
  const Wrapper = to ? Link : 'div'
  return (
    <Wrapper
      {...(to ? { to } : {})}
      className={cn(
        'card group flex min-h-[88px] flex-col justify-between gap-2 px-3.5 py-3 transition-colors',
        to && 'hover:border-line-strong hover:bg-surface-2/40',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-2xs font-medium uppercase tracking-wider text-faint">{label}</p>
        {trend && <Trend value={trend.value} label={trend.label} good={trend.good} />}
      </div>
      <div>
        <p className={cn('tnum text-xl font-semibold leading-none tracking-tight', TONE[tone])}>{value}</p>
        {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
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
  if (points.length < 2) return <div className={cn('h-[22px]', className)} aria-hidden />
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const w = 100
  const step = w / (points.length - 1)
  const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(2)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={cn('h-[22px] w-full', className)} aria-hidden>
      <path d={path} fill="none" stroke={`var(${tone})`} strokeWidth="1.25" vectorEffect="non-scaling-stroke" opacity="0.85" />
    </svg>
  )
}
