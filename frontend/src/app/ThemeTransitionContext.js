import { createContext, useContext } from 'react'

export const ThemeTransitionContext = createContext(null)

export function useThemeTransition() {
  const ctx = useContext(ThemeTransitionContext)
  if (!ctx) throw new Error('useThemeTransition must be used inside ThemeTransitionProvider')
  return ctx
}
