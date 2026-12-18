/**
 * Dashboard metrics / overview / events / environment rollups backed by the API.
 *
 * Metrics: {
 *   health: 'operational'|'degraded'|'critical',
 *   counts: { operational, degraded, down, paused, unknown },
 *   total, monitored, activeIncidents, uptime, avgResponseTimeMs, checksLast24h,
 *   operational, degraded, down, paused, unknown,
 *   services: Service[],
 *   responseSeries: { t, avg, p95 }[],
 *   uptimeSeries: { t, uptime }[],
 *   recentIncidents: Incident[]
 * }
 *
 * `monitored` is the KPI denominator: total minus paused. Unknown services are
 * monitored but never counted as operational. `uptime` is check-weighted over
 * the last 30 days across every monitored service.
 */
import { httpAdapter } from './adapters/httpAdapter.js'

const clone = (value) => (value === undefined ? value : structuredClone(value))

export const metricsService = {
  /** @param {{ hours?: 24|168|720 }} [query] */
  async getDashboardMetrics(query = {}) {
    return clone(await httpAdapter.getMetrics(query))
  },

  /** @param {number} [limit] */
  async getEvents(limit) {
    return clone(await httpAdapter.getEvents(limit))
  },

  /** @returns {Promise<{ environment, services, health, activeIncidents, uptime }[]>} */
  async getEnvironments() {
    return clone(await httpAdapter.getEnvironments())
  },
}
