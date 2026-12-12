const pad = (n) => String(n).padStart(2, '0')

/** "145ms", "1.2s" */
export function formatMs(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`
}

export function formatPercent(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${value.toFixed(digits)}%`
}

export function formatDuration(ms) {
  if (ms === null || ms === undefined) return '—'
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ${m % 60}m`
  const d = Math.floor(h / 24)
  return `${d}d ${h % 24}h`
}

export function formatDate(ts, { hour12 = false, withSeconds = false } = {}) {
  const d = new Date(ts)
  const month = d.toLocaleString('en-US', { month: 'short' })
  const day = d.getDate()
  let h = d.getHours()
  const ampm = h >= 12 ? 'PM' : 'AM'
  if (hour12) h = h % 12 || 12
  const hm = `${hour12 ? h : pad(h)}:${pad(d.getMinutes())}${withSeconds ? `:${pad(d.getSeconds())}` : ''}`
  const year = d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`
  return `${month} ${day}${year}, ${hm}${hour12 ? ` ${ampm}` : ''}`
}

export function formatTime(ts, { hour12 = false } = {}) {
  const d = new Date(ts)
  let h = d.getHours()
  const ampm = h >= 12 ? 'PM' : 'AM'
  if (hour12) h = h % 12 || 12
  return `${hour12 ? h : pad(h)}:${pad(d.getMinutes())}${hour12 ? ` ${ampm}` : ''}`
}

export function timeAgo(ts, now = Date.now()) {
  if (ts === null || ts === undefined) return '—'
  const diff = now - ts
  if (diff < -5000) return formatTime(ts)
  if (diff < 45_000) return 'just now'
  if (diff < 90_000) return '1 min ago'
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)} min ago`
  if (diff < 7_200_000) return '1 hr ago'
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} hrs ago`
  if (diff < 172_800_000) return 'yesterday'
  if (diff < 2_592_000_000) return `${Math.floor(diff / 86_400_000)} days ago`
  return formatDate(ts)
}

/** Combines the user's time-format setting with relative/absolute preference. */
export function formatTimestamp(ts, settings, now = Date.now()) {
  if (!ts) return '—'
  if (settings?.timestamps === 'relative') return timeAgo(ts, now)
  return formatDate(ts, { hour12: settings?.timeFormat === '12h', withSeconds: false })
}

export function formatClock(ts, settings) {
  return formatTime(ts, { hour12: settings?.timeFormat === '12h' })
}

export function truncate(str, max) {
  if (!str) return ''
  return str.length > max ? `${str.slice(0, max - 1)}…` : str
}
