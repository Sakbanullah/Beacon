import { useEffect, useRef } from 'react'
import { useAsync } from '../../hooks/useAsync.js'
import { bugService } from '../../services/bugService.js'

export function useBugs(query = {}) {
  const { status, project, search, sort, order } = query
  return useAsync(
    () => bugService.listBugs({ status, project, search, sort, order }),
    [status, project, search, sort, order],
  )
}

export function useBug(id) {
  return useAsync(() => (id ? bugService.getBug(id) : Promise.resolve(null)), [id])
}

/**
 * Mutations broadcast a lightweight event so every useBugs() consumer (the
 * page and the layout badge) refreshes together. No global store needed.
 */
const BUGS_EVENT = 'beacon:bugs-changed'
const notifyBugsChanged = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(BUGS_EVENT))
}
export function useBugsChanged(callback) {
  const ref = useRef(callback)
  useEffect(() => {
    ref.current = callback
  }, [callback])
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    window.addEventListener(BUGS_EVENT, ref.current)
    return () => window.removeEventListener(BUGS_EVENT, ref.current)
  }, [])
}

function wrap(mutate) {
  return async (...args) => {
    const result = await mutate(...args)
    notifyBugsChanged()
    return result
  }
}

export const bugMutations = {
  create: wrap((input) => bugService.createBug(input)),
  update: wrap((id, input) => bugService.updateBug(id, input)),
  setStatus: wrap((id, status) => bugService.setBugStatus(id, status)),
  addNote: wrap((id, input) => bugService.addBugNote(id, input)),
  remove: wrap((id) => bugService.deleteBug(id)),
}
