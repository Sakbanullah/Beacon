import { Monitor, Moon, Sun } from 'lucide-react'
import { useSettings } from '../../features/settings/api.js'

const NEXT = { dark: 'light', light: 'system', system: 'dark' }
const ICON = { dark: Moon, light: Sun, system: Monitor }
const LABEL = { dark: 'Dark theme', light: 'Light theme', system: 'System theme' }

/** Cycles light → system → dark without leaving the current page. */
export function ThemeToggle() {
  const { settings, update } = useSettings()
  const Icon = ICON[settings.theme] ?? Moon
  return (
    <button
      type="button"
      onClick={() => update({ theme: NEXT[settings.theme] ?? 'dark' })}
      className="inline-flex size-8 items-center justify-center rounded border border-transparent text-muted hover:bg-surface-2 hover:text-fg"
      aria-label={`${LABEL[settings.theme] ?? 'Theme'} — switch to ${LABEL[NEXT[settings.theme]] ?? 'dark theme'}`}
      title={`${LABEL[settings.theme]} (click to change)`}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  )
}
