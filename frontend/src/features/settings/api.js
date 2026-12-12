/**
 * Settings are owned by settingsService (single source of truth). This hook is
 * a thin subscription adapter over it.
 */
import { useContext } from 'react'
import { SettingsContext } from '../../app/SettingsContext.js'
import { settingsService } from '../../services/settingsService.js'
import { serviceService } from '../../services/serviceService.js'

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used inside SettingsProvider')
  return context
}

export const settingsMutations = {
  update: (patch) => settingsService.updateSettings(patch),
  reset: () => settingsService.resetSettings(),
  /** Demo-only: drop monitoring data before resetting preferences. */
  resetDemo: () => serviceService.resetDemo(),
}
