/**
 * HTTP adapter — the future Go backend.
 *
 * Implements the exact same contract as mockAdapter by calling the REST API.
 * Nothing in pages or feature hooks changes when this is enabled; only
 * `VITE_DATA_ADAPTER=http` (and a running backend) is needed.
 *
 * Endpoints (see AGENTS.md §11):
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

async function request(path, { method = 'GET', body } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : null),
      },
      body: body ? JSON.stringify(body) : undefined,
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
    throw new ApiError(
      response.status,
      payload?.message ?? `Request failed with status ${response.status}.`,
      payload?.fieldErrors,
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
  listServices: (query) => request(`/services${qs(query)}`),
  getService: (id) => request(`/services/${encodeURIComponent(id)}`),
  createService: (data) => request('/services', { method: 'POST', body: data }),
  updateService: (id, data) => request(`/services/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  deleteService: (id) => request(`/services/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  pauseService: (id) => request(`/services/${encodeURIComponent(id)}/pause`, { method: 'POST' }),
  resumeService: (id) => request(`/services/${encodeURIComponent(id)}/resume`, { method: 'POST' }),
  listIncidents: (query) => request(`/incidents${qs(query)}`),
  getIncident: (id) => request(`/incidents/${encodeURIComponent(id)}`),
  acknowledgeIncident: (id) => request(`/incidents/${encodeURIComponent(id)}/acknowledge`, { method: 'POST' }),
  resolveIncident: (id) => request(`/incidents/${encodeURIComponent(id)}/resolve`, { method: 'POST' }),
  getHistory: (filters) => request(`/history${qs(filters)}`),
  getMetrics: (query) => request(`/metrics${qs(query)}`),
  getEnvironments: () => request('/environments'),
  getEvents: (limit) => request(`/events${qs({ limit })}`),
  resetDemo: () => Promise.resolve(null),
  // Frontend-only phase: the bug log is served by the mock adapter. These
  // stubs keep the HTTP adapter shape complete without touching a backend;
  // they are replaced when the Go API exposes the endpoints documented above.
  listBugs: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
  getBug: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
  createBug: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
  updateBug: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
  setBugStatus: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
  addBugNote: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
  deleteBug: () => Promise.reject(new ApiError(501, 'Bug log API is not available yet.')),
}
