import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { incidentService } from '../../services/incidentService.js'

export const incidentKeys = {
  all: ['incidents'],
  lists: () => [...incidentKeys.all, 'list'],
  list: (query = {}) => [...incidentKeys.lists(), query],
  details: () => [...incidentKeys.all, 'detail'],
  detail: (id) => [...incidentKeys.details(), id],
}

function useIncidentMutation(mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: incidentKeys.all }),
  })
}

const POLL_MS = 30_000

export function useIncidents(query = {}) {
  const { status, severity, serviceId } = query
  return useQuery({
    queryKey: incidentKeys.list({ status, severity, serviceId }),
    queryFn: () => incidentService.getIncidents({ status, severity, serviceId }),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
  })
}

export function useIncident(id) {
  return useQuery({
    queryKey: incidentKeys.detail(id ?? null),
    queryFn: () => (id ? incidentService.getIncidentById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    staleTime: 30_000,
  })
}

export function useAcknowledgeIncident() {
  return useIncidentMutation((id) => incidentService.acknowledgeIncident(id))
}

export function useResolveIncident() {
  return useIncidentMutation((id) => incidentService.resolveIncident(id))
}
