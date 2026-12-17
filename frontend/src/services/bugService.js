/**
 * Bug log interface — personal record of project bugs so nothing is forgotten.
 *
 * Bug: {
 *   id, project, title, description,
 *   status: 'open'|'in_progress'|'resolved',
 *   createdAt, updatedAt,
 *   notes: { id, body, createdAt }[]
 * }
 *
 * Mutations that fail validation resolve to `{ errors }` (the form shows the
 * field messages); a missing id resolves to `null`. Unexpected adapter errors
 * are normalised to ApiError, matching the other services.
 */
import { latency, ApiError } from './api.js'
import { mockAdapter } from './adapters/mockAdapter.js'
import { httpAdapter } from './adapters/httpAdapter.js'

const adapter = import.meta.env?.VITE_DATA_ADAPTER === 'http' ? httpAdapter : mockAdapter
const clone = (value) => (value === undefined ? value : structuredClone(value))

function rethrow(error) {
  throw error instanceof ApiError ? error : new ApiError(500, error?.message ?? 'Unexpected error.')
}

export const bugService = {
  /** @param {{ status?: string, project?: string, search?: string, sort?: string, order?: string }} [query] */
  async listBugs(query = {}) {
    await latency()
    return clone(await adapter.listBugs(query))
  },

  async getBug(id) {
    await latency()
    return clone(await adapter.getBug(id))
  },

  /** @returns {Promise<{ bug?: object, errors?: Record<string,string> }>} */
  async createBug(input) {
    await latency()
    try {
      return clone(await adapter.createBug(input))
    } catch (error) {
      rethrow(error)
    }
  },

  async updateBug(id, input) {
    await latency()
    try {
      return clone(await adapter.updateBug(id, input))
    } catch (error) {
      rethrow(error)
    }
  },

  async setBugStatus(id, status) {
    await latency()
    try {
      return clone(await adapter.setBugStatus(id, status))
    } catch (error) {
      rethrow(error)
    }
  },

  async addBugNote(id, input) {
    await latency()
    try {
      return clone(await adapter.addBugNote(id, input))
    } catch (error) {
      rethrow(error)
    }
  },

  async deleteBug(id) {
    await latency()
    try {
      return clone(await adapter.deleteBug(id))
    } catch (error) {
      rethrow(error)
    }
  },
}
