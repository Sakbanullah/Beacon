import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { cn } from './cn.js'
import { IconButton } from './Button.jsx'

/**
 * Compact action menu. Closes on outside click, Esc, or item selection.
 * Items are buttons so keyboard users can Tab/Enter through them.
 */
export function ActionMenu({ label = 'Actions', items, align = 'right' }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <IconButton
        ref={triggerRef}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(open && 'bg-surface-3 text-fg')}
      >
        <MoreHorizontal />
      </IconButton>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            'absolute top-full z-20 mt-1 min-w-44 animate-slide-up rounded-lg border border-line-strong bg-surface p-1 shadow-pop',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item) =>
            item.separator ? (
              <div key={item.key} className="my-1 h-px bg-line" role="separator" />
            ) : (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  item.onSelect()
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-3.5 [&_svg]:shrink-0',
                  item.tone === 'danger' ? 'text-crit hover:bg-crit/10' : 'text-fg hover:bg-surface-2',
                )}
              >
                {item.icon}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
