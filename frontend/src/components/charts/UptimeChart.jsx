import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatPercent } from '../../lib/format.js'
import { CHART_COLORS, ChartTooltip, useThemeVersion } from './ChartTheme.jsx'

/**
 * Daily uptime bars. The y-axis is zoomed to the interesting band (<100%) so a
 * 99.2% day is visible rather than a flat line at the top.
 */
export function UptimeChart({ data, height = 200, slo = 99.9 }) {
  useThemeVersion()
  const points = (data ?? []).filter((d) => d.uptime !== null)
  if (!points.length) {
    return <div className="flex items-center justify-center text-xs text-faint" style={{ height }}>No uptime history yet</div>
  }
  const min = Math.min(slo, ...points.map((p) => p.uptime), 100) - 0.5
  return (
    <div style={{ height }} role="img" aria-label="Daily uptime percentage">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -12 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} strokeDasharray="2 4" />
          <XAxis
            dataKey="t"
            tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            tickLine={false}
            axisLine={false}
            minTickGap={36}
          />
          <YAxis domain={[Math.max(0, min), 100]} tickFormatter={(v) => `${v.toFixed(0)}`} tickLine={false} axisLine={false} width={44} />
          <Tooltip
            content={
              <ChartTooltip
                labelFormatter={(t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                formatter={(v) => formatPercent(v, 3)}
              />
            }
            cursor={{ fill: 'color-mix(in srgb, var(--accent) 8%, transparent)' }}
          />
          <ReferenceLine y={slo} stroke={CHART_COLORS.warn} strokeDasharray="4 3" label={{ value: `SLO ${slo}%`, position: 'insideTopRight', fill: 'var(--faint)', fontSize: 10 }} />
          <Bar dataKey="uptime" name="Uptime" radius={[2, 2, 0, 0]}>
            {points.map((p) => (
              <Cell key={p.t} fill={p.uptime >= slo ? CHART_COLORS.ok : p.uptime >= slo - 0.5 ? CHART_COLORS.warn : CHART_COLORS.crit} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
