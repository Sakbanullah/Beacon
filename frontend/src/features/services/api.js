import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { serviceService } from '../../services/serviceService.js'

/** Key for the one bug list the header/badges read; the inbox bridge writes it. */
export const bugsKey = ['bugs', 'list']

export const serviceKeys = {
  all: ['services'],
  lists: () => [...serviceKeys.all, 'list'],
  list: (query = {}) => [...serviceKeys.lists(), query],
  details: () => [...serviceKeys.all, 'detail'],
  detail: (id) => [...serviceKeys.details(), id],
}

/**
 * Mutations invalidate every service query, including the detail view, so a
 * list and the page it navigates to never disagree.
 */
export function useServiceMutation(mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: serviceKeys.all }),
  })
}

const POLL_MS = 30_000

export function useServices(query = {}, { poll = true } = {}) {
  const { search, status, environment, sort, order } = query
  return useQuery({
    queryKey: serviceKeys.list({ search, status, environment, sort, order }),
    queryFn: () => serviceService.getServices({ search, status, environment, sort, order }),
    staleTime: 30_000,
    refetchInterval: poll ? POLL_MS : false,
  })
}

export function useService(id) {
  return useQuery({
    queryKey: serviceKeys.detail(id ?? null),
    queryFn: () => (id ? serviceService.getServiceById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
  })
}

export function useCreateService() {
  return useServiceMutation((data) => serviceService.createService(data))
}

export function useUpdateService() {
  return useServiceMutation(({ id, data }) => serviceService.updateService(id, data))
}

export function useDeleteService() {
  return useServiceMutation((id) => serviceService.deleteService(id))
}

export function usePauseService() {
  return useServiceMutation((id) => serviceService.pauseService(id))
}

export function useResumeService() {
  return useServiceMutation((id) => serviceService.resumeService(id))
}

export function useToggleServiceMonitoring() {
  return useServiceMutation((service) => {
    if (!service?.id) return Promise.reject(new Error('Service is required.'))
    return service.status === 'paused' ? serviceService.resumeService(service.id) : serviceService.pauseService(service.id)
  })
}
