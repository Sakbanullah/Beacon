import { Monitor, Moon, Sun } from 'lucide-react'
import { useSettings } from '../../features/settings/api.js'
import { useThemeTransition } from '../../app/ThemeTransitionProvider.jsx'

const NEXT = { dark: 'light', light: 'system', system: 'dark' }
const ICON = { dark: Moon, light: Sun, system: Monitor }
const LABEL = { dark: 'Dark theme', light: 'Light theme', system: 'System theme' }

/** Cycles light → system → dark without leaving the current page. */
export function ThemeToggle() {
  const { settings } = useSettings()
  const { updateTheme } = useThemeTransition()
  const Icon = ICON[settings.theme] ?? Moon
  const next = NEXT[settings.theme] ?? 'dark'

  const onClick = (event) => {
    updateTheme({ theme: next }, event.currentTarget.getBoundingClientRect())
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex size-9 items-center justify-center rounded-lg border border-transparent text-muted hover:bg-surface-2 hover:text-fg"
      aria-label={`${LABEL[settings.theme] ?? 'Theme'} — switch to ${LABEL[next] ?? 'dark theme'}`}
      title={`${LABEL[settings.theme]} (click to change)`}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  )
}
