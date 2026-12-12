/**
 * Settings service — THE authoritative settings store.
 *
 * There is exactly one copy of the settings in the app: this module's state.
 * - It reads/writes persistence (localStorage today, an HTTP settings endpoint
 *   later) and sanitizes whatever was stored.
 * - It exposes `getSettings()` and a subscription so React views re-render.
 * - `SettingsProvider` is a thin subscription adapter; it holds no state.
 *
 * This module deliberately works synchronously (settings are needed before the
 * first paint) and therefore does not go through the async adapter, which is
 * reserved for monitoring data.
 */
import { DEFAULT_SETTINGS, normalizeSettings, sanitizePatch } from '../lib/settings.js'
import { storage } from './api.js'
/** Test hook: replace the persistence backing settings. */
export function __setSettingsStorage(store) {
  storeRef = store
  current = null
  listeners.clear()
}
let storeRef = storage

const STORAGE_KEY = 'beacon.settings'
const THEME_KEY = 'beacon.theme'

let current = null
const listeners = new Set()

function load() {
  if (current) return current
  try {
    current = normalizeSettings(JSON.parse(storeRef.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    current = { ...DEFAULT_SETTINGS }
  }
  // Also publish the resolved theme under its own key so the pre-paint script
  // in index.html can apply it without parsing the full settings object.
  storeRef.setItem(THEME_KEY, current.theme)
  return current
}

function publish(next) {
  current = next
  storeRef.setItem(STORAGE_KEY, JSON.stringify(next))
  storeRef.setItem(THEME_KEY, next.theme)
  for (const listener of listeners) listener(next)
}

export const settingsService = {
  getSettings() {
    return { ...load() }
  },

  /**
   * @param {Partial<typeof DEFAULT_SETTINGS>} patch
   * @returns {Promise<typeof DEFAULT_SETTINGS>} the settings after the update
   */
  async updateSettings(patch) {
    const safe = sanitizePatch(patch)
    const next = { ...load(), ...safe }
    publish(next)
    return { ...next }
  },

  async resetSettings() {
    publish({ ...DEFAULT_SETTINGS })
    return { ...current }
  },

  /** @param {(settings: typeof DEFAULT_SETTINGS) => void} listener @returns {() => void} */
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

export { DEFAULT_SETTINGS }
