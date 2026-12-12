/**
 * Service interface — the contract every data adapter must satisfy.
 *
 * Service (returned by listServices / getService / mutations):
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
import { latency, ApiError } from './api.js'
import { mockAdapter } from './adapters/mockAdapter.js'
import { httpAdapter } from './adapters/httpAdapter.js'

const adapter = import.meta.env?.VITE_DATA_ADAPTER === 'http' ? httpAdapter : mockAdapter

const clone = (value) => (value === undefined ? value : structuredClone(value))

export const serviceService = {
  /**
   * @param {{ search?: string, status?: string, environment?: string,
   *           sort?: 'name'|'status'|'uptime'|'response', order?: 'asc'|'desc' }} [query]
   * @returns {Promise<Service[]>}
   */
  async getServices(query = {}) {
    await latency()
    return clone(await adapter.listServices(query))
  },

  /**
   * @returns {Promise<{ service: Service, incidents: Incident[],
   *   availability: { start: number, state: string, uptime: number|null }[],
   *   response: { t: number, avg: number, p95: number }[],
   *   recentChecks: Check[], intervalMinutes: number } | null>}
   */
  async getServiceById(id) {
    await latency()
    const result = await adapter.getService(id)
    return clone(result)
  },

  /** @returns {Promise<{ service: Service }>} */
  async createService(data) {
    await latency()
    const result = await adapter.createService(data)
    return normalizeMutation(result)
  },

  /** @returns {Promise<{ service: Service }>} */
  async updateService(id, data) {
    await latency()
    const result = await adapter.updateService(id, data)
    return normalizeMutation(result)
  },

  /** @returns {Promise<void>} */
  async deleteService(id) {
    await latency()
    const deleted = await adapter.deleteService(id)
    if (!deleted) throw new ApiError(404, 'Service not found.')
  },

  async pauseService(id) {
    await latency()
    return clone(await requireService(await adapter.pauseService(id)))
  },

  async resumeService(id) {
    await latency()
    return clone(await requireService(await adapter.resumeService(id)))
  },

  /**
   * Demo-only reset: discard every persisted mutation and the cached
   * workspace so the next read starts from the seed again.
   * @returns {Promise<void>}
   */
  async resetDemo() {
    await adapter.resetDemo()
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
