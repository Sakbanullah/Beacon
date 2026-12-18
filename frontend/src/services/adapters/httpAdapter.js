/**
 * HTTP adapter — uses the Node Beacon API at `/api`.
 * It is the only runtime data adapter.
 *
 * Endpoints:
 *   GET    /api/services
 *   GET    /api/services/:id
 *   POST   /api/services
 *   PUT    /api/services/:id
 *   DELETE /api/services/:id
 *   POST   /api/services/:id/pause | /resume
 *   GET    /api/incidents
 *   GET    /api/incidents/:id
 *   POST   /api/incidents/:id/acknowledge | /resolve
 *   GET    /api/history?serviceId&status&from&to&page&pageSize
 *   GET    /api/metrics?hours
 *   GET    /api/environments
 *   GET    /api/events?limit
 *   GET    /api/bugs
 *   GET    /api/bugs/:id
 *   POST   /api/bugs
 *   PUT    /api/bugs/:id
 *   PATCH  /api/bugs/:id/status
 *   POST   /api/bugs/:id/notes
 *   DELETE /api/bugs/:id
 */
import { ApiError } from '../api.js'

const BASE = import.meta.env?.VITE_API_BASE_URL ?? '/api'
const TIMEOUT_MS = 15_000
const SESSION_EVENT = 'beacon:session-expired'

function readCsrfToken() {
  const raw = globalThis.document?.cookie ?? ''
  const value = raw
    .split('; ')
    .find((row) => row.startsWith('beacon_csrf='))
    ?.split('=')[1]
  return value ? decodeURIComponent(value) : null
}

async function request(path, { method = 'GET', body, emptyOnNotFound } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let response
  try {
    const csrf = readCsrfToken()
    const needsCsrf = body !== undefined || ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    response = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : null),
        ...(needsCsrf && csrf ? { 'X-CSRF-Token': csrf } : null),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError(0, 'Request timed out — the Beacon API did not respond in time.')
    }
    throw new ApiError(0, 'Network error — could not reach the Beacon API.')
  } finally {
    clearTimeout(timer)
  }
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const details = payload?.error ?? payload ?? {}
    if (response.status === 401 && globalThis.window?.CustomEvent) {
      globalThis.window.dispatchEvent(new CustomEvent(SESSION_EVENT))
    }
    if (response.status === 404 && emptyOnNotFound !== undefined) return emptyOnNotFound
    throw new ApiError(
      response.status,
      details.message ?? `Request failed with status ${response.status}.`,
      details.fieldErrors,
    )
  }
  return payload
}

const qs = (params) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const str = search.toString()
  return str ? `?${str}` : ''
}

export const httpAdapter = {
  listServices: (query) => request(`/services${qs(query)}`, { emptyOnNotFound: [] }),
  getService: (id) => request(`/services/${encodeURIComponent(id)}`, { emptyOnNotFound: null }),
  createService: (data) => request('/services', { method: 'POST', body: data }),
  updateService: (id, data) => request(`/services/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  deleteService: (id) => request(`/services/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  pauseService: (id) => request(`/services/${encodeURIComponent(id)}/pause`, { method: 'POST' }),
  resumeService: (id) => request(`/services/${encodeURIComponent(id)}/resume`, { method: 'POST' }),
  listIncidents: (query) => request(`/incidents${qs(query)}`, { emptyOnNotFound: [] }),
  getIncident: (id) => request(`/incidents/${encodeURIComponent(id)}`, { emptyOnNotFound: null }),
  acknowledgeIncident: (id) => request(`/incidents/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' }),
  resolveIncident: (id) => request(`/incidents/${encodeURIComponent(id)}/resolve`, { method: 'POST' }),
  getHistory: (filters) => request(`/history${qs(filters)}`, { emptyOnNotFound: { rows: [], total: 0, page: filters.page ?? 1, pageSize: filters.pageSize ?? 25, pages: 0 } }),
  getMetrics: (query) => request(`/metrics${qs(query)}`, { emptyOnNotFound: { health: 'operational', counts: { operational: 0, degraded: 0, down: 0, paused: 0, unknown: 0 }, total: 0, monitored: 0, activeIncidents: 0, uptime: 100, avgResponseTimeMs: null, checksLast24h: 0, operational: 0, degraded: 0, down: 0, paused: 0, unknown: 0, services: [], responseSeries: [], uptimeSeries: [], recentIncidents: [] } }),
  getEnvironments: () => request('/environments', { emptyOnNotFound: [] }),
  getEvents: (limit) => request(`/events${qs({ limit })}`, { emptyOnNotFound: [] }),
  listBugs: (query) => request(`/bugs${qs(query)}`),
  getBug: (id) => request(`/bugs/${encodeURIComponent(id)}`),
  createBug: (data) => request('/bugs', { method: 'POST', body: data }),
  updateBug: (id, data) => request(`/bugs/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  setBugStatus: (id, status) => request(`/bugs/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
  addBugNote: (id, data) => request(`/bugs/${encodeURIComponent(id)}/notes`, { method: 'POST', body: data }),
  deleteBug: (id) => request(`/bugs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

export { SESSION_EVENT }
