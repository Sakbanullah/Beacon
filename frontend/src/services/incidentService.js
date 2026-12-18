/**
 * Incident interface backed by the Beacon HTTP API.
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
import { ApiError } from './api.js'
import { httpAdapter } from './adapters/httpAdapter.js'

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
    return clone(await httpAdapter.listIncidents(query))
  },

  async getIncidentById(id) {
    return clone(await httpAdapter.getIncident(id))
  },

  /** @returns {Promise<Incident>} */
  async acknowledgeIncident(id) {
    try {
      return clone(await httpAdapter.acknowledgeIncident(id))
    } catch (error) {
      rethrow(error)
    }
  },

  /** @returns {Promise<Incident>} */
  async resolveIncident(id) {
    try {
      return clone(await httpAdapter.resolveIncident(id))
    } catch (error) {
      rethrow(error)
    }
  },
}
