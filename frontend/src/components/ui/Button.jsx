import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from './cn.js'

const VARIANTS = {
  primary: 'bg-accent text-accent-fg border-accent/80 hover:bg-accent/90 active:bg-accent/95 shadow-soft',
  secondary: 'bg-surface text-fg border-line hover:bg-surface-2 hover:border-line-strong',
  ghost: 'bg-transparent text-muted border-transparent hover:bg-surface-2/80 hover:text-fg',
  danger: 'bg-crit text-crit-fg border-crit/80 hover:bg-crit/90',
  'danger-ghost': 'bg-transparent text-crit border-transparent hover:bg-crit/10',
}

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-[13px] gap-1.5',
  lg: 'h-10 px-4 text-sm gap-2',
  icon: 'size-9 p-0',
  'icon-sm': 'size-8 p-0',
}

export const Button = forwardRef(function Button(
  { variant = 'secondary', size = 'md', loading = false, className, children, type = 'button', disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded border font-medium transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        '[&_svg]:size-4 [&_svg]:shrink-0',
        size === 'icon-sm' && '[&_svg]:size-3.5',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
})

export function IconButton({ label, className, ...props }) {
  return (
    <Button
      aria-label={label}
      title={label}
      size="icon-sm"
      variant="ghost"
      className={className}
      {...props}
    />
  )
}
