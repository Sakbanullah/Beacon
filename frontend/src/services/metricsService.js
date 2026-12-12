/**
 * Dashboard metrics / overview / events / environment rollups.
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
import { latency } from './api.js'
import { mockAdapter } from './adapters/mockAdapter.js'
import { httpAdapter } from './adapters/httpAdapter.js'

const adapter = import.meta.env?.VITE_DATA_ADAPTER === 'http' ? httpAdapter : mockAdapter
const clone = (value) => (value === undefined ? value : structuredClone(value))

export const metricsService = {
  /** @param {{ hours?: 24|168|720 }} [query] */
  async getDashboardMetrics(query = {}) {
    await latency()
    return clone(await adapter.getMetrics(query))
  },

  /** @param {number} [limit] */
  async getEvents(limit) {
    await latency()
    return clone(await adapter.getEvents(limit))
  },

  /** @returns {Promise<{ environment, services, health, activeIncidents, uptime }[]>} */
  async getEnvironments() {
    await latency()
    return clone(await adapter.getEnvironments())
  },
}
