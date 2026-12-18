import { useEffect, useState } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Sidebar } from './Sidebar.jsx'
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx'
import { StatusDot } from '../components/ui/Badge.jsx'
import { useIncidents } from '../features/incidents/api.js'
import { useBugs, useBugsChanged } from '../features/bugs/api.js'
import { useBugInbox } from '../features/bugs/useBugInbox.js'
import { useSettings } from '../features/settings/api.js'
import { formatTime } from '../lib/format.js'

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const incidents = useIncidents()
  const bugs = useBugs()
  const { settings } = useSettings()
  const [now, setNow] = useState(() => Date.now())

  useBugsChanged(bugs.reload)
  useBugInbox()

  // The header clock must not freeze at session start.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  const active = (incidents.data ?? []).filter((i) => i.status !== 'resolved').length
  const worst = (incidents.data ?? []).find((i) => i.status !== 'resolved')?.severity
  const openBugs = (bugs.data ?? []).filter((b) => b.status !== 'resolved').length

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[70] focus:rounded focus:bg-surface focus:px-3 focus:py-1.5 focus:text-fg">
        Skip to content
      </a>
      <Sidebar activeIncidents={active} openBugs={openBugs} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface/80 px-3 backdrop-blur md:px-5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex size-8 items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-fg md:hidden"
            aria-label="Open navigation"
          >
            <Menu className="size-4" />
          </button>
          <div className="min-w-0 text-[13px] text-muted">
            <span className="hidden sm:inline">Centralized service monitoring</span>
            <span className="sm:hidden">Beacon</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <span
              className="hidden items-center gap-1.5 rounded-full border border-line px-2 py-1 text-2xs text-muted sm:inline-flex"
              title="Active incidents"
            >
              <StatusDot status={active > 0 ? (worst === 'critical' ? 'down' : 'degraded') : 'operational'} />
              {active > 0 ? `${active} active incident${active === 1 ? '' : 's'}` : 'All clear'}
            </span>
            {openBugs > 0 && (
              <Link
                to="/bugs"
                className="tnum hidden items-center gap-1.5 rounded-full border border-info/25 bg-info/5 px-2 py-1 text-2xs text-info hover:bg-info/10 sm:inline-flex"
                title="Open bugs"
              >
                {openBugs} open bug{openBugs === 1 ? '' : 's'}
              </Link>
            )}
            <span className="tnum hidden text-2xs text-faint lg:inline" title="Local time">
              {formatTime(now, { hour12: settings.timeFormat === '12h' })}
            </span>
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1440px] px-5 py-6 md:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
