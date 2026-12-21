import { ApiError } from './api.js'

const BASE = import.meta.env?.VITE_API_BASE_URL ?? '/api'

function readCsrfToken() {
  const raw = globalThis.document?.cookie ?? ''
  const value = raw
    .split('; ')
    .find((row) => row.startsWith('beacon_csrf='))
    ?.split('=')[1]
  return value ? decodeURIComponent(value) : null
}

async function request(path, { method = 'GET', body } = {}) {
  const csrf = readCsrfToken()
  const response = await fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : null),
      ...(method !== 'GET' && method !== 'HEAD' && csrf
        ? { 'X-CSRF-Token': csrf }
        : null),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const details = payload?.error ?? payload ?? {}
    if (response.status === 401 && path !== '/auth/login') {
      throw new ApiError(401, 'Your session has expired. Please sign in again.')
    }
    throw new ApiError(response.status, details.message ?? 'Request failed.', details.fieldErrors)
  }
  return payload
}

export const authService = {
  getCsrfToken: readCsrfToken,
  getSession: () => request('/auth/me'),
  login: (password, remember = false) => request('/auth/login', { method: 'POST', body: { password, remember: remember === true } }),
  logout: async () => {
    await request('/auth/logout', { method: 'POST' })
  },
}
