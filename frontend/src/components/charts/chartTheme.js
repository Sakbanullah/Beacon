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
