import { useAsync } from '../../hooks/useAsync.js'
import { historyService } from '../../services/historyService.js'

export function useHistory(filters) {
  const { serviceId, status, from, to, page, pageSize } = filters
  return useAsync(
    () => historyService.getMonitoringHistory({ serviceId, status, from, to, page, pageSize }),
    [serviceId, status, from, to, page, pageSize],
  )
}
