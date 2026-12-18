import { createContext, useCallback, useContext, useMemo } from 'react'
import { settingsService } from '../services/settingsService.js'
import { nextThemeTransition } from '../lib/themeTransition.js'

const ThemeTransitionContext = createContext(null)

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** True when the resolved theme would actually change (system can resolve to the same side). */
function resolvesToDark(theme) {
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function applyClass(dark) {
  document.documentElement.classList.toggle('dark', dark)
}

/**
 * Wraps theme settings updates in a View Transition circular reveal.
 * Falls back to a plain update when the API is unavailable or motion is reduced.
 */
export function ThemeTransitionProvider({ children }) {
  const run = useCallback(async (patch, toggleRect) => {
    const before = settingsService.getSettings().theme
    const after = patch?.theme ?? before
    const changed = patch?.theme !== undefined && resolvesToDark(before) !== resolvesToDark(after)

    const fallback = () => settingsService.updateSettings(patch)

    if (
      !changed ||
      prefersReducedMotion() ||
      typeof document.startViewTransition !== 'function'
    ) {
      return fallback()
    }

    const config = nextThemeTransition(toggleRect)
    const root = document.documentElement
    root.style.setProperty('--reveal-from', config.clipFrom)
    root.style.setProperty('--reveal-to', config.clipTo)
    root.style.setProperty('--reveal-duration', `${config.duration}ms`)
    root.style.setProperty('--reveal-easing', config.easing)
    root.style.setProperty('--reveal-delay', `${config.delay}ms`)
    root.dataset.themeReveal = config.variation

    const transition = document.startViewTransition(async () => {
      // Apply immediately inside the snapshot callback; SettingsProvider's
      // effect will apply the same value again (idempotent).
      applyClass(resolvesToDark(after))
      await fallback()
    })

    try {
      await transition.finished
    } finally {
      delete root.dataset.themeReveal
    }
    return settingsService.getSettings()
  }, [])

  const value = useMemo(() => ({ updateTheme: run }), [run])
  return (
    <ThemeTransitionContext.Provider value={value}>
      {children}
    </ThemeTransitionContext.Provider>
  )
}

export function useThemeTransition() {
  const ctx = useContext(ThemeTransitionContext)
  if (!ctx) throw new Error('useThemeTransition must be used inside ThemeTransitionProvider')
  return ctx
}
