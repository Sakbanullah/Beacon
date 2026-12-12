import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Activity, AlertTriangle, ChevronsLeft, ChevronsRight, Gauge, History, Layers, RadioTower, Server, Settings, X } from 'lucide-react'
import { cn } from '../components/ui/cn.js'

const NAV = [
  { to: '/', label: 'Overview', icon: Gauge, end: true },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/history', label: 'History', icon: History },
  { to: '/environments', label: 'Environments', icon: Layers },
]
const FOOTER_NAV = [{ to: '/settings', label: 'Settings', icon: Settings }]

const COLLAPSE_KEY = 'beacon.sidebar.collapsed'

function NavItem({ item, collapsed, onNavigate, badge }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex h-8 items-center gap-2.5 rounded px-2 text-[13px] font-medium transition-colors',
          collapsed && 'justify-center px-0',
          isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/70 hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span aria-hidden className="absolute left-0 top-1.5 h-5 w-0.5 rounded-r bg-accent" />}
          <Icon aria-hidden className="size-4 shrink-0" />
          {!collapsed && <span className="truncate">{item.label}</span>}
          {badge > 0 && (
            <span
              className={cn(
                'tnum ml-auto rounded-full bg-crit/15 px-1.5 text-2xs font-semibold leading-4 text-crit',
                collapsed && 'absolute -right-1 -top-1 ml-0 px-1',
              )}
              aria-label={`${badge} active`}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

export function Sidebar({ activeIncidents = 0, mobileOpen, onCloseMobile }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [collapsed])

  const body = (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-12 shrink-0 items-center gap-2 border-b border-line px-3', collapsed && 'justify-center px-0')}>
        <span className="flex size-6 shrink-0 items-center justify-center rounded bg-accent/15 text-accent">
          <RadioTower aria-hidden className="size-3.5" />
        </span>
        {!collapsed && (
          <span className="text-sm font-semibold tracking-tight">
            Beacon
          </span>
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
        {!collapsed && <p className="px-2 pb-1 pt-1 text-2xs font-semibold uppercase tracking-wider text-faint">Monitor</p>}
        {NAV.map((item) => (
          <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onCloseMobile} badge={item.to === '/incidents' ? activeIncidents : 0} />
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-line p-2">
        {FOOTER_NAV.map((item) => (
          <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onCloseMobile} />
        ))}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className={cn(
            'hidden h-8 w-full items-center gap-2.5 rounded px-2 text-[13px] text-faint hover:bg-surface-2 hover:text-fg md:flex',
            collapsed && 'justify-center px-0',
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
        <div className={cn('flex items-center gap-2 px-2 pt-2 text-2xs text-faint', collapsed && 'justify-center px-0')} title="Mock monitoring data">
          <Activity aria-hidden className="size-3 text-ok" />
          {!collapsed && <span>Demo data · mock adapter</span>}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside className={cn('hidden shrink-0 border-r border-line bg-surface md:block', collapsed ? 'w-14' : 'w-56')}>{body}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50 animate-fade-in" onClick={onCloseMobile} aria-hidden />
          <aside className="relative h-full w-60 animate-slide-in border-r border-line bg-surface shadow-pop">{body}</aside>
        </div>
      )}
    </>
  )
}
