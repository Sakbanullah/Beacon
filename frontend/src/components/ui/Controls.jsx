import { Search, X } from 'lucide-react'
import { cn } from './cn.js'
import { Select } from './Form.jsx'

/**
 * Search input with a clear button. Submits on every keystroke; callers
 * debounce when the query is expensive.
 */
export function SearchInput({ value, onChange, placeholder = 'Search…', label = 'Search', className, id }) {
  return (
    <div className={cn('relative min-w-0', className)}>
      <Search aria-hidden className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
      <input
        id={id}
        type="search"
        role="searchbox"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-base pl-7 pr-7 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-faint hover:bg-surface-3 hover:text-fg"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}

/** Labelled select used in filter toolbars: label is visually hidden but accessible. */
export function FilterSelect({ label, value, onChange, options, className, allLabel = 'All' }) {
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn('w-auto min-w-[8.5rem]', className)}
    >
      {allLabel !== null && <option value="">{allLabel} {label.toLowerCase()}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  )
}

export function Toolbar({ children, className }) {
  return <div className={cn('flex flex-wrap items-center gap-2 px-3 py-2.5', className)}>{children}</div>
}
