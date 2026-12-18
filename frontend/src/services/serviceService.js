/**
 * Service interface backed by the Beacon HTTP API.
 *
 * Service (returned by getServices / getServiceById / mutations):
 * {
 *   id, name, slug, description, url,
 *   environment: 'production' | 'staging' | 'development',
 *   method: 'https' | 'http' | 'tcp' | 'ping' | 'keyword',
 *   intervalSeconds, timeoutMs, expectedStatus|null, tags[],
 *   status: 'operational' | 'degraded' | 'down' | 'paused' | 'unknown',
 *   lastCheckedAt: number|null, currentResponseTimeMs: number|null,
 *   avgResponseTimeMs: number|null, uptime30d: number|null, createdAt,
 *   sparkline: number[]
 * }
 *
 * Mutations resolve with { service } or reject with ApiError (400 + fieldErrors
 * for validation, 404 for missing services).
 */
import { ApiError } from './api.js'
import { httpAdapter } from './adapters/httpAdapter.js'

const clone = (value) => (value === undefined ? value : structuredClone(value))

export const serviceService = {
  /**
   * @param {{ search?: string, status?: string, environment?: string,
   *           sort?: 'name'|'status'|'uptime'|'response', order?: 'asc'|'desc' }} [query]
   * @returns {Promise<Service[]>}
   */
  async getServices(query = {}) {
    return clone(await httpAdapter.listServices(query))
  },

  /**
   * @returns {Promise<{ service: Service, incidents: Incident[],
   *   availability: { start: number, state: string, uptime: number|null }[],
   *   response: { t: number, avg: number, p95: number }[],
   *   recentChecks: Check[], intervalMinutes: number } | null>}
   */
  async getServiceById(id) {
    return clone(await httpAdapter.getService(id))
  },

  /** @returns {Promise<{ service: Service }>} */
  async createService(data) {
    return normalizeMutation(await httpAdapter.createService(data))
  },

  /** @returns {Promise<{ service: Service }>} */
  async updateService(id, data) {
    return normalizeMutation(await httpAdapter.updateService(id, data))
  },

  /** @returns {Promise<void>} */
  async deleteService(id) {
    const deleted = await httpAdapter.deleteService(id)
    if (!deleted) throw new ApiError(404, 'Service not found.')
  },

  async pauseService(id) {
    return clone(await requireService(await httpAdapter.pauseService(id)))
  },

  async resumeService(id) {
    return clone(await requireService(await httpAdapter.resumeService(id)))
  },
}

function normalizeMutation(result) {
  if (result?.errors) throw new ApiError(400, 'Please fix the highlighted fields.', result.errors)
  return clone(result)
}

async function requireService(value) {
  if (!value) throw new ApiError(404, 'Service not found.')
  return value
}
