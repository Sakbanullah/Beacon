/**
 * Shared plumbing for the data layer: the error type every service throws,
 * the artificial latency used by the mock adapter, and the browser storage
 * boundary (the only place in the app that touches localStorage).
 */

export class ApiError extends Error {
  /**
   * @param {number} status - HTTP-like status code (400, 404, 409, 500, ...)
   * @param {string} message - human readable message
   * @param {Record<string,string>} [fieldErrors] - per-field validation errors
   */
  constructor(status, message, fieldErrors = undefined) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export const isApiError = (error) => error instanceof ApiError

const MIN_LATENCY = 120
const MAX_LATENCY_EXTRA = 220

/** Simulated network delay so loading states are real, never instantaneous. */
export function latency() {
  if (typeof globalThis.__BEACON_NO_LATENCY__ === 'boolean') return Promise.resolve()
  const delay = MIN_LATENCY + Math.floor(Math.random() * MAX_LATENCY_EXTRA)
  return new Promise((resolve) => setTimeout(resolve, delay))
}

/** Minimal key/value interface; swap for an in-memory store in tests. */
export const storage = {
  getItem(key) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null
    } catch {
      return null
    }
  },
  setItem(key, value) {
    try {
      globalThis.localStorage?.setItem(key, value)
    } catch {
      // Quota exceeded / disabled: mock state remains in memory.
    }
  },
  removeItem(key) {
    try {
      globalThis.localStorage?.removeItem(key)
    } catch {
      // ignore
    }
  },
}

/** Erase every piece of local frontend state (demo data + settings). */
export function resetAllLocalState() {
  if (typeof localStorage === 'undefined') return
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('beacon.'))
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // ignore
  }
}
