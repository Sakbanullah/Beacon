import { forwardRef, useId, useRef } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from './cn.js'

/** Label + control + hint/error wrapper with wiring for a11y. */
export function Field({ label, htmlFor, hint, error, required, className, children }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-xs font-medium text-muted">
          {label}
          {required && <span className="ml-0.5 text-crit">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="flex items-center gap-1 text-xs text-crit" role="alert">
          <AlertCircle aria-hidden className="size-3 shrink-0" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${htmlFor}-hint`} className="text-xs text-faint">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export const Input = forwardRef(function Input({ invalid, className, leading, ...props }, ref) {
  return (
    <div className="relative">
      {leading && <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-faint">{leading}</span>}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn('input-base', leading && 'pl-7', className)}
        {...props}
      />
    </div>
  )
})

export function Textarea({ invalid, className, ...props }) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn('input-base h-auto min-h-[64px] resize-y py-1.5 leading-relaxed', className)}
      {...props}
    />
  )
}

/** Native select styled to match the inputs (keeps platform keyboard support). */
export function Select({ className, children, invalid, ...props }) {
  return (
    <div className="relative">
      <select
        aria-invalid={invalid || undefined}
        className={cn('input-base appearance-none pr-7', className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 12 12"
        className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-faint"
      >
        <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  )
}

export function Switch({ checked, onChange, label, description, disabled, id }) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={inputId} className="cursor-pointer text-[13px] font-medium text-fg">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs text-faint">{description}</p>}
      </div>
      <button
        id={inputId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors',
          checked ? 'border-accent bg-accent' : 'border-line-strong bg-surface-3',
          'disabled:cursor-not-allowed disabled:opacity-50',
        )}
      >
        <span
          className={cn(
            'inline-block size-3.5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]',
          )}
        />
      </button>
    </div>
  )
}

export function SegmentedControl({ options, value, onChange, label, size = 'md', className }) {
  const selected = options.findIndex((option) => option.value === value)
  const group = useRef(null)
  const tabStop = selected === -1 ? 0 : selected

  // Arrow keys / Home / End move focus and selection together, as the ARIA
  // radiogroup pattern expects for radio buttons.
  const onKeyDown = (event) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    let next = null
    if (delta) next = (tabStop + delta + options.length) % options.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    if (next === null) return
    event.preventDefault()
    onChange(options[next].value)
    group.current?.querySelectorAll('[role="radio"]')[next]?.focus()
  }

  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('relative isolate inline-grid grid-flow-col auto-cols-fr rounded border border-line bg-surface-2 p-0.5', className)}
    >
      {/* Sliding indicator: equal columns, so the track needs no measuring. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0.5 left-0.5 rounded-[4px] bg-surface shadow-sm ring-1 ring-line transition-transform duration-150 ease-out motion-reduce:transition-none"
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          transform: `translateX(${tabStop * 100}%)`,
        }}
      />
      {options.map((option, i) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          title={option.title}
          tabIndex={i === tabStop ? 0 : -1}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] font-medium transition-colors [&_svg]:size-3.5',
            size === 'sm' ? 'h-6 px-2 text-xs' : 'h-7 px-2.5 text-[13px]',
            value === option.value ? 'text-fg' : 'text-muted hover:text-fg',
          )}
        >
          {option.icon}
          {option.label && <span className={option.iconOnly ? 'sr-only' : undefined}>{option.label}</span>}
        </button>
      ))}
    </div>
  )
}
