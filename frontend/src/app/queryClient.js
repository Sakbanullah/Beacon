import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../services/api.js'

/** Retry only transport and server faults; 4xx answers are deterministic. */
export function shouldRetry(failureCount, error) {
  if (failureCount >= 2) return false
  if (error instanceof ApiError) return error.status === 0 || error.status >= 500
  return false
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // One fetch per key: components that mount together share the request.
        staleTime: 15_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: false,
      },
    },
  })
}
