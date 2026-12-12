import { useEffect, useMemo, useState } from 'react'
import { SettingsContext } from './SettingsContext.js'
import { settingsService } from '../services/settingsService.js'

/**
 * Thin subscription adapter over settingsService — the single source of truth.
 * Holds no settings of its own; `settings` here is always the service's copy.
 */
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => settingsService.getSettings())

  useEffect(() => {
    return settingsService.subscribe(setSettings)
  }, [])

  // Apply the resolved theme to <html>. "system" follows the OS preference and
  // reacts to changes live.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme])

  const value = useMemo(() => ({ settings, update: settingsService.updateSettings, reset: settingsService.resetSettings }), [settings])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
