/**
 * Incident interface.
 *
 * Incident: {
 *   id, serviceId, serviceName, environment,
 *   title, severity: 'critical'|'major'|'minor'|'warning',
 *   status: 'active'|'acknowledged'|'resolved',
 *   startedAt, detectedAt, acknowledgedAt|null, resolvedAt|null,
 *   summary, detection: { message, codes|null },
 *   timeline: { at, type: 'detected'|'acknowledged'|'recovered'|'resolved', message }[]
 * }
 */
import { latency, ApiError } from './api.js'
import { mockAdapter } from './adapters/mockAdapter.js'
import { httpAdapter } from './adapters/httpAdapter.js'

const adapter = import.meta.env?.VITE_DATA_ADAPTER === 'http' ? httpAdapter : mockAdapter
const clone = (value) => (value === undefined ? value : structuredClone(value))

function rethrow(error) {
  throw error instanceof ApiError ? error : new ApiError(500, error?.message ?? 'Unexpected error.')
}

export const incidentService = {
  /**
   * @param {{ status?: 'active'|'acknowledged'|'resolved', severity?: string, serviceId?: string }} [query]
   * @returns {Promise<Incident[]>}
   */
  async getIncidents(query = {}) {
    await latency()
    return clone(await adapter.listIncidents(query))
  },

  async getIncidentById(id) {
    await latency()
    return clone(await adapter.getIncident(id))
  },

  /** @returns {Promise<Incident>} */
  async acknowledgeIncident(id) {
    await latency()
    try {
      return clone(await adapter.acknowledgeIncident(id))
    } catch (error) {
      rethrow(error)
    }
  },

  /** @returns {Promise<Incident>} */
  async resolveIncident(id) {
    await latency()
    try {
      return clone(await adapter.resolveIncident(id))
    } catch (error) {
      rethrow(error)
    }
  },
}
