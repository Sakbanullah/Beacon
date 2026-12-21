import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMs } from '../../lib/format.js'
import { ChartTooltip } from './ChartTheme.jsx'
import { CHART_COLORS, useThemeVersion } from './chartTheme.js'

const axisTime = (ts, range) =>
  range === '30d'
    ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : new Date(ts).toLocaleTimeString('en-US', range === '7d' ? { month: 'short', day: 'numeric' } : { hour: '2-digit', minute: '2-digit', hour12: false })

const fullTime = (ts) =>
  new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/**
 * Response-time area chart (average + p95).
 * @param {{ data: { t: number, avg: number, p95: number }[], range?: string, height?: number }} props
 */
export function ResponseTimeChart({ data, range = '24h', height = 240 }) {
  useThemeVersion()
  if (!data?.length) {
    return <div className="flex items-center justify-center text-xs text-faint" style={{ height }}>No response data in this range</div>
  }
  return (
    <div style={{ height }} role="img" aria-label="Response time over time (average and p95)">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="resp-avg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.accent} stopOpacity={0.28} />
              <stop offset="100%" stopColor={CHART_COLORS.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="2 4" />
          <XAxis dataKey="t" tickFormatter={(v) => axisTime(v, range)} tickLine={false} axisLine={false} minTickGap={28} tickMargin={6} />
          <YAxis tickFormatter={(v) => formatMs(v)} tickLine={false} axisLine={false} width={56} />
          <Tooltip
            content={<ChartTooltip labelFormatter={fullTime} formatter={(v) => formatMs(v)} />}
            cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }}
          />
          <Area type="monotone" dataKey="p95" name="p95" stroke={CHART_COLORS.warn} strokeWidth={1.25} fill="none" dot={false} strokeDasharray="4 3" isAnimationActive={false} />
          <Area type="monotone" dataKey="avg" name="Average" stroke={CHART_COLORS.accent} strokeWidth={1.75} fill="url(#resp-avg)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
