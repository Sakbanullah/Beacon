import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Filter state backed by the URL query string. List pages share the same
 * convention so a filtered view can be bookmarked or sent to another tab.
 */
export function useUrlFilters(keys) {
  const [params, setParams] = useSearchParams()
  const keyList = keys.join('&')

  const values = useMemo(() => {
    const out = {}
    for (const key of keyList.split('&')) out[key] = params.get(key) ?? ''
    return out
  }, [params, keyList])

  const patch = useCallback(
    (updates) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          let changed = false
          for (const [key, value] of Object.entries(updates)) {
            const str = value === undefined || value === null ? '' : String(value)
            if (str) {
              if (next.get(key) !== str) {
                next.set(key, str)
                changed = true
              }
            } else if (next.has(key)) {
              next.delete(key)
              changed = true
            }
          }
          return changed ? next : prev
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return { values, patch }
}
