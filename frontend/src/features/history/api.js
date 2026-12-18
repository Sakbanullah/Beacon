import { useQuery } from '@tanstack/react-query'
import { historyService } from '../../services/historyService.js'

export const historyKeys = {
  all: ['history'],
  lists: () => [...historyKeys.all, 'list'],
  list: (filters = {}) => [...historyKeys.lists(), filters],
}

export function useHistory(filters) {
  const { serviceId, status, from, to, page, pageSize } = filters
  return useQuery({
    queryKey: historyKeys.list({ serviceId, status, from, to, page, pageSize }),
    queryFn: () => historyService.getMonitoringHistory({ serviceId, status, from, to, page, pageSize }),
    staleTime: 30_000,
  })
}
