import { useQuery } from '@tanstack/react-query'
import { metricsService } from '../../services/metricsService.js'

export const dashboardKeys = {
  all: ['dashboard'],
  metrics: (hours) => [...dashboardKeys.all, 'metrics', hours],
  environments: () => [...dashboardKeys.all, 'environments'],
}

const POLL_MS = 30_000

export function useDashboardMetrics(hours) {
  return useQuery({
    queryKey: dashboardKeys.metrics(hours),
    queryFn: () => metricsService.getDashboardMetrics({ hours }),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
  })
}

export function useEnvironments() {
  return useQuery({
    queryKey: dashboardKeys.environments(),
    queryFn: () => metricsService.getEnvironments(),
    staleTime: 30_000,
    refetchInterval: POLL_MS,
  })
}
