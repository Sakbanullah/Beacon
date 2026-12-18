import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  AlertTriangle,
  Bug,
  ChevronsLeft,
  ChevronsRight,
  History,
  LayoutDashboard,
  Radar,
  Server,
  Settings,
  Boxes,
  X,
} from 'lucide-react'
import { cn } from '../components/ui/cn.js'
import { useSettings } from '../features/settings/api.js'

const NAV = [
  { to: '/', label: 'Overview', end: true, icon: LayoutDashboard },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/bugs', label: 'Bugs', icon: Bug },
  { to: '/history', label: 'History', icon: History },
  { to: '/environments', label: 'Environments', icon: Boxes },
]
const FOOTER_NAV = [{ to: '/settings', label: 'Settings', icon: Settings }]

// At 768–1279px the sidebar is always a rail (AGENTS §6); the manual
// preference only applies once there is room for it.
const WIDE = '(min-width: 1280px)'

function NavItem({ item, collapsed, onNavigate, badge, badgeTone = 'crit' }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-200',
          collapsed ? 'justify-center px-0' : 'justify-between gap-2',
          isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/70 hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span aria-hidden className="absolute left-0 top-2 h-5 w-0.5 rounded-r bg-accent" />}
          <span className={cn('flex items-center gap-2.5 truncate', collapsed && 'gap-0')}>
            <item.icon className="size-4 shrink-0" aria-hidden />
            <span className={cn('truncate', collapsed && 'sr-only')}>{item.label}</span>
          </span>
          {badge > 0 && (
            <span
              className={cn(
                'tnum rounded-full px-1.5 text-2xs font-semibold leading-4',
                badgeTone === 'info' ? 'bg-info/15 text-info' : 'bg-crit/15 text-crit',
                collapsed && 'absolute -right-1 -top-1 px-1',
              )}
              aria-label={`${badge} ${badgeTone === 'info' ? 'open bugs' : 'active'}`}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

export function Sidebar({ activeIncidents = 0, openBugs = 0, mobileOpen, onCloseMobile }) {
  const { settings, update } = useSettings()
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)

  useEffect(() => {
    const query = window.matchMedia(WIDE)
    const onChange = (event) => setWide(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  // The mobile drawer must be dismissible from the keyboard.
  useEffect(() => {
    if (!mobileOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseMobile()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, onCloseMobile])

  const collapsed = settings.sidebarCollapsed || !wide

  const body = (rail) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-12 shrink-0 items-center border-b border-line px-3', rail && 'justify-center px-0')}>
        {rail ? (
          <span className="text-fg" title="Beacon">
            <Radar className="size-4" aria-hidden />
          </span>
        ) : (
          <span className="text-sm font-semibold tracking-tight">Beacon</span>
        )}
        <button
          type="button"
          className="ml-auto inline-flex size-7 items-center justify-center rounded text-faint hover:bg-surface-2 hover:text-fg md:hidden"
          onClick={onCloseMobile}
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>
      <nav aria-label="Primary" className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {!rail && <p className="px-2 pb-1 pt-1 text-2xs font-semibold uppercase tracking-wider text-faint">Monitor</p>}
        {NAV.map((item) => (
          <NavItem
            key={item.to}
            item={item}
            collapsed={rail}
            onNavigate={onCloseMobile}
            badge={item.to === '/incidents' ? activeIncidents : item.to === '/bugs' ? openBugs : 0}
            badgeTone={item.to === '/bugs' ? 'info' : 'crit'}
          />
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-line p-2">
        {!rail && <p className="px-2 pb-1 pt-1 text-2xs font-semibold uppercase tracking-wider text-faint">Configure</p>}
        {FOOTER_NAV.map((item) => (
          <NavItem key={item.to} item={item} collapsed={rail} onNavigate={onCloseMobile} />
        ))}
        <button
          type="button"
          onClick={() => update({ sidebarCollapsed: !settings.sidebarCollapsed })}
          className={cn(
            'hidden h-8 w-full items-center gap-2.5 rounded px-2 text-[13px] text-faint hover:bg-surface-2 hover:text-fg xl:flex',
            rail && 'justify-center px-0',
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          {!rail && <span>Collapse</span>}
        </button>
        <p className={cn('truncate px-2 pt-2 text-2xs text-faint', rail && 'sr-only')} title="Mock monitoring data">
          Demo data · mock adapter
        </p>
      </div>
    </div>
  )

  return (
    <>
      <aside className={cn('hidden shrink-0 border-r border-line bg-surface md:block', collapsed ? 'w-14' : 'w-56')}>
        {body(collapsed)}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={onCloseMobile} aria-hidden />
          <aside className="relative h-full w-60 animate-slide-in border-r border-line bg-surface shadow-pop">{body(false)}</aside>
        </div>
      )}
    </>
  )
}
