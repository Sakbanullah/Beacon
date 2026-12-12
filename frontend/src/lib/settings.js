/**
 * Frontend preference defaults and validation. Pure module shared by the mock
 * settings store and the settings UI.
 */
export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'dark', // 'light' | 'dark' | 'system'
  timeFormat: '24h', // '12h' | '24h'
  timestamps: 'relative', // 'relative' | 'absolute'
  dashboardRange: '24h', // '24h' | '7d' | '30d'
  defaultView: 'table', // 'table' | 'cards'
  density: 'comfortable', // 'comfortable' | 'compact'
  showSparklines: true,
  showCheckerStatus: true, // show response-time / status columns
  checksPerPage: 25, // 10 | 25 | 50 | 100
  sidebarCollapsed: false, // manual collapse, honoured at >=1280px
})

const ENUMS = {
  theme: ['light', 'dark', 'system'],
  timeFormat: ['12h', '24h'],
  timestamps: ['relative', 'absolute'],
  dashboardRange: ['24h', '7d', '30d'],
  defaultView: ['table', 'cards'],
  density: ['comfortable', 'compact'],
  checksPerPage: [10, 25, 50, 100],
}

/**
 * Merge stored values over defaults, discarding anything invalid so a corrupt
 * or outdated entry can never break the UI.
 */
export function normalizeSettings(stored) {
  const out = { ...DEFAULT_SETTINGS }
  if (!stored || typeof stored !== 'object') return out
  for (const [key, def] of Object.entries(DEFAULT_SETTINGS)) {
    const value = stored[key]
    if (value === undefined) continue
    if (typeof def === 'boolean') {
      if (typeof value === 'boolean') out[key] = value
    } else if (ENUMS[key]) {
      if (ENUMS[key].includes(value)) out[key] = value
    }
  }
  return out
}

/** Keep only known keys with valid values (identity when already clean). */
export function sanitizePatch(patch) {
  const merged = normalizeSettings(patch)
  const out = {}
  for (const key of Object.keys(patch ?? {})) {
    if (key in DEFAULT_SETTINGS && merged[key] === patch[key]) out[key] = patch[key]
  }
  return out
}

export function isDefault(settings) {
  return Object.entries(DEFAULT_SETTINGS).every(([k, v]) => settings[k] === v)
}
