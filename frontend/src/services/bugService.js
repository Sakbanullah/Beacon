/**
 * Bug log interface — personal record of project bugs so nothing is forgotten.
 *
 * Bug: {
 *   id, project, title, description,
 *   status: 'open'|'in_progress'|'resolved',
 *   severity: 'critical'|'high'|'medium'|'low',
 *   createdAt, updatedAt,
 *   notes: { id, body, createdAt }[]
 * }
 *
 * Mutations that fail validation resolve to `{ errors }` (the form shows the
 * field messages); a missing id resolves to `null`. Unexpected adapter errors
 * are normalised to ApiError, matching the other services.
 */
import { ApiError } from './api.js'
import { httpAdapter } from './adapters/httpAdapter.js'

const clone = (value) => (value === undefined ? value : structuredClone(value))

function rethrow(error) {
  throw error instanceof ApiError ? error : new ApiError(500, error?.message ?? 'Unexpected error.')
}

export const bugService = {
  /** @param {{ status?: string, project?: string, severity?: string, search?: string, sort?: string, order?: string }} [query] */
  async listBugs(query = {}) {
    return clone(await httpAdapter.listBugs(query))
  },

  async getBug(id) {
    return clone(await httpAdapter.getBug(id))
  },

  /** @returns {Promise<{ bug?: object, errors?: Record<string,string> }>} */
  async createBug(input) {
    try {
      return clone(await httpAdapter.createBug(input))
    } catch (error) {
      rethrow(error)
    }
  },

  async updateBug(id, input) {
    try {
      return clone(await httpAdapter.updateBug(id, input))
    } catch (error) {
      rethrow(error)
    }
  },

  async setBugStatus(id, status) {
    try {
      return clone(await httpAdapter.setBugStatus(id, status))
    } catch (error) {
      rethrow(error)
    }
  },

  async addBugNote(id, input) {
    try {
      return clone(await httpAdapter.addBugNote(id, input))
    } catch (error) {
      rethrow(error)
    }
  },

  async deleteBug(id) {
    try {
      return clone(await httpAdapter.deleteBug(id))
    } catch (error) {
      rethrow(error)
    }
  },
}
