import { useEffect, useState } from 'react'

export const CHART_COLORS = {
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  crit: 'var(--crit)',
  idle: 'var(--idle)',
  accent: 'var(--accent)',
  info: 'var(--info)',
}

/** Re-renders when the theme class on <html> changes, for theme-aware charts. */
export function useThemeVersion() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return dark
}

/** Shared tooltip used by every chart so hover detail reads the same. */
export function ChartTooltip({ active, payload, label, formatter, labelFormatter }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line-strong bg-surface px-2.5 py-2 shadow-pop">
      <p className="mb-1 text-2xs font-medium uppercase tracking-wider text-faint">
        {labelFormatter ? labelFormatter(label) : label}
      </p>
      <ul className="space-y-0.5">
        {payload.map((entry) => (
          <li key={entry.dataKey ?? entry.name} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-muted">
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: entry.color ?? entry.stroke ?? entry.fill }} />
              {entry.name}
            </span>
            <span className="tnum font-medium text-fg">{formatter ? formatter(entry.value, entry) : entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
