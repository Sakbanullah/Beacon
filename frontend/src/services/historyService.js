/**
 * Monitoring history interface backed by the Beacon HTTP API.
 *
 * Check row: { id, serviceId, serviceName, environment, method, timestamp,
 *              status: 'up'|'degraded'|'down', statusCode|null, responseTimeMs|null, error|null }
 */
import { ApiError } from './api.js'
import { httpAdapter } from './adapters/httpAdapter.js'

export const historyService = {
  /**
   * @param {{ serviceId?: string, status?: 'up'|'degraded'|'down',
   *           from?: number, to?: number, page?: number, pageSize?: number }} filters
   * @returns {Promise<{ rows: Check[], total: number, page: number, pageSize: number, pages: number }>}
   */
  async getMonitoringHistory(filters = {}) {
    if (filters.page !== undefined && (!Number.isInteger(filters.page) || filters.page < 1)) {
      throw new ApiError(400, 'Page must be a positive integer.')
    }
    if (filters.from && filters.to && filters.from > filters.to) {
      throw new ApiError(400, 'The start of the range must be before its end.')
    }
    return structuredClone(await httpAdapter.getHistory(filters))
  },
}
