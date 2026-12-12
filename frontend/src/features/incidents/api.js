import { useAsync } from '../../hooks/useAsync.js'
import { incidentService } from '../../services/incidentService.js'

export function useIncidents(query = {}) {
  const { status, severity, serviceId } = query
  return useAsync(() => incidentService.getIncidents({ status, severity, serviceId }), [status, severity, serviceId])
}

export const incidentMutations = {
  acknowledge: (id) => incidentService.acknowledgeIncident(id),
  resolve: (id) => incidentService.resolveIncident(id),
}
