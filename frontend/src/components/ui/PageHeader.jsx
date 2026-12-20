import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from './cn.js'

/** Breadcrumbs. The last crumb, and the one for the current page, have no link. */
export function Breadcrumbs({ items }) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-faint">
        {items.map((item, i) => {
          const last = i === items.length - 1
          const current = last || item.to === pathname
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight aria-hidden className="size-3 text-line-strong" />}
              {current || !item.to ? (
                <span aria-current={current ? 'page' : undefined} className={cn((last || current) && 'text-muted')}>
                  {item.label}
                </span>
              ) : (
                <Link to={item.to} className="hover:text-fg">
                  {item.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function PageHeader({ breadcrumbs, title, description, actions, meta }) {
  return (
    <header className="flex flex-col gap-3 border-b border-line pb-5 pt-1 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="truncate text-xl font-semibold tracking-tight text-fg md:text-2xl">{title}</h1>
          {meta}
        </div>
        {description && <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 md:shrink-0">{actions}</div>}
    </header>
  )
}
