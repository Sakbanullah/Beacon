import { useAsync } from '../../hooks/useAsync.js'
import { metricsService } from '../../services/metricsService.js'

/** @param {number} hours */
export function useDashboardMetrics(hours) {
  return useAsync(() => metricsService.getDashboardMetrics({ hours }), [hours])
}

export function useEvents(limit = 8) {
  return useAsync(() => metricsService.getEvents(limit), [limit])
}

export function useEnvironments() {
  return useAsync(() => metricsService.getEnvironments(), [])
}
