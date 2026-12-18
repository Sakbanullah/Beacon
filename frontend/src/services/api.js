/**
 * Shared plumbing for the data layer: the error type every service throws and
 * the browser storage boundary for local user preferences.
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
      // Preferences stay in memory when browser storage is unavailable.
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

/** Erase local preference state. Monitoring data is API-owned. */
export function resetAllLocalState() {
  if (typeof localStorage === 'undefined') return
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('beacon.'))
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // ignore
  }
}
