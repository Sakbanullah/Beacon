import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react'
import { cn } from './cn.js'
import { Button } from './Button.jsx'

/** Data table shell. `density` comes from the user's display preference. */
export function Table({ density = 'comfortable', className, minWidth, children, caption }) {
  return (
    <div className="-mx-px overflow-x-auto">
      <table
        data-density={density}
        className={cn('table-base', className)}
        style={minWidth ? { minWidth } : undefined}
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  )
}

/**
 * Column header. When `onSort` is provided the header is a sort button; the
 * caller chooses whether sorting is active via `sortKey` + `sort`.
 */
export function Th({ sortKey, sort, onSort, align = 'left', className, children, ...rest }) {
  const sortable = Boolean(onSort) && sortKey !== undefined && sortKey !== null
  const active = sortable && Boolean(sort) && sort.key === sortKey
  const ascending = active && sort.order === 'asc'
  const Icon = !sortable ? null : !active ? ChevronsUpDown : ascending ? ArrowUp : ArrowDown
  return (
    <th
      scope="col"
      aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}
      className={cn(align === 'right' && 'text-right', className)}
      {...rest}
    >
      {sortable ? (
        <button
          type="button"
          onClick={() => onSort(sortKey)}
          className={cn(
            'inline-flex items-center gap-1 uppercase tracking-wider hover:text-fg',
            active && 'text-fg',
            align === 'right' && 'flex-row-reverse',
          )}
        >
          {children}
          <Icon aria-hidden className={cn('size-3', !active && 'opacity-50')} />
        </button>
      ) : (
        children
      )}
    </th>
  )
}

export function Td({ className, align = 'left', children, ...rest }) {
  return (
    <td className={cn(align === 'right' && 'text-right', className)} {...rest}>
      {children}
    </td>
  )
}

/** Pagination footer with range info and page buttons. */
export function Pagination({ page, pages, pageSize, total, onPageChange }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-xs text-muted" aria-label="Pagination">
      <p className="tnum">
        {from}–{to} of {total.toLocaleString()}
      </p>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        <span className="tnum px-2">
          Page {page} of {pages}
        </span>
        <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <ChevronRight />
        </Button>
      </div>
    </nav>
  )
}
