import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  AlertTriangle,
  Bug,
  ChevronsLeft,
  ChevronsRight,
  History,
  LayoutDashboard,
  LogOut,
  Radar,
  Server,
  Settings,
  Boxes,
  X,
} from 'lucide-react'
import { cn } from '../components/ui/cn.js'
import { useSettings } from '../features/settings/api.js'
import { useAuth } from '../app/AuthContext.jsx'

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
      className={({ isActive }) =>
        cn(
          'group relative flex h-8 items-center gap-2.5 rounded px-2 text-[13px] transition-colors',
          collapsed && 'justify-center px-0',
          isActive ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg',
        )
      }
      aria-label={item.label}
      title={item.label}
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute -left-2 top-1 h-6 w-0.5 rounded-full bg-accent" />}
          <item.icon className="size-4 shrink-0" aria-hidden />
          {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
          {!collapsed && badge > 0 && (
            <span
              className={cn(
                'rounded px-1.5 py-0.5 text-2xs font-semibold tabular-nums',
                badgeTone === 'crit' ? 'bg-crit/15 text-crit' : 'bg-accent/15 text-accent',
              )}
            >
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

export function Sidebar({ activeIncidents = 0, openBugs = 0, mobileOpen, onCloseMobile }) {
  const { settings, update } = useSettings()
  const { status, logout, adapter } = useAuth()
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)
  const dataModeLabel = adapter === 'http' ? 'Live API · HTTP adapter' : 'Demo data · mock adapter'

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

  const collapsed = !wide && settings.sidebarCollapsed
  const rail = !wide || collapsed

  const body = (isCollapsed) => (
    <div className="flex h-full flex-col bg-surface">
      <div className={cn('flex h-12 shrink-0 items-center border-b border-line px-3', isCollapsed && 'justify-center px-0')}>
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-accent/15 text-accent">
          <Radar className="size-4" aria-hidden />
        </span>
        {!isCollapsed && (
          <>
            <span className="ml-2 min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight text-fg">Beacon</span>
            <button type="button" onClick={onCloseMobile} className="rounded p-1 text-faint hover:text-fg md:hidden" aria-label="Close navigation">
              <X className="size-4" />
            </button>
          </>
        )}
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
        {adapter === 'http' && status === 'authenticated' && (
          <button
            type="button"
            onClick={logout}
            className={cn(
              'flex h-8 w-full items-center gap-2.5 rounded px-2 text-[13px] text-faint hover:bg-surface-2 hover:text-fg',
              rail && 'justify-center px-0',
            )}
            aria-label="Sign out"
          >
            <LogOut className="size-4" />
            {!rail && <span>Sign out</span>}
          </button>
        )}
        <button
          type="button"
          onClick={() => update({ sidebarCollapsed: !settings.sidebarCollapsed })}
          className={cn(
            'flex h-8 w-full items-center gap-2.5 rounded px-2 text-[13px] text-faint hover:bg-surface-2 hover:text-fg',
            rail && 'justify-center px-0',
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          {!rail && <span>Collapse</span>}
        </button>
        <p className={cn('truncate px-2 pt-2 text-2xs text-faint', rail && 'sr-only')} title={dataModeLabel}>
          {dataModeLabel}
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
