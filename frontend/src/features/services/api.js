/**
 * Services domain hooks — the only way pages/components read service data.
 */
import { useMemo } from 'react'
import { useAsync } from '../../hooks/useAsync.js'
import { serviceService } from '../../services/serviceService.js'

export function useServices(query = {}) {
  const { search, status, environment, sort, order } = query
  const result = useAsync(() => serviceService.getServices({ search, status, environment, sort, order }), [
    search,
    status,
    environment,
    sort,
    order,
  ])
  return result
}

export function useService(id) {
  return useAsync(() => (id ? serviceService.getServiceById(id) : Promise.resolve(null)), [id])
}

/** Imperative mutations; pages call these and then reload their queries. */
export const serviceMutations = {
  create: (data) => serviceService.createService(data),
  update: (id, data) => serviceService.updateService(id, data),
  remove: (id) => serviceService.deleteService(id),
  pause: (id) => serviceService.pauseService(id),
  resume: (id) => serviceService.resumeService(id),
}

/** Client-side helper for lookups that must stay reactive to a services list. */
export function useServiceIndex(services) {
  return useMemo(() => new Map((services ?? []).map((s) => [s.id, s])), [services])
}
