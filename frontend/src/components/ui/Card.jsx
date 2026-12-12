import { cn } from './cn.js'

export function Card({ className, ...props }) {
  return <section className={cn('card', className)} {...props} />
}

/** Card with a standard header (title, optional description, actions). */
export function Panel({ title, description, actions, children, className, bodyClassName, id }) {
  return (
    <Card className={className}>
      {(title || actions) && (
        <div className="surface-header">
          <div className="min-w-0">
            {title && (
              <h2 id={id} className="truncate text-[13px] font-semibold tracking-tight text-fg">
                {title}
              </h2>
            )}
            {description && <p className="mt-0.5 truncate text-2xs text-faint">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </Card>
  )
}
