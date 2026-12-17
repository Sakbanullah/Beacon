/**
 * Mock adapter — the only implementation that produces data in this phase.
 * It owns the workspace instance (seeded + persisted) and maps its results to
 * the API contract documented in ../serviceService.js and friends.
 */
import { createWorkspace } from '../../mocks/workspace.js'
import { storage } from '../api.js'

let workspace = null
let workspaceStorage = null

/** Test hook: replace the persistence backing the workspace. */
export function __setMockStorage(store) {
  workspaceStorage = store
  workspace = createWorkspace(store)
}

function ws() {
  if (!workspace) {
    workspaceStorage = workspaceStorage ?? storage
    workspace = createWorkspace(workspaceStorage)
  }
  return workspace
}

/** Tests: reset the singleton so each test starts from a fresh seed. */
export function __resetMock() {
  workspace = null
  workspaceStorage = null
}

export const mockAdapter = {
  listServices: (query) => ws().listServices(query),
  getService: (id) => ws().getService(id),
  createService: (data) => ws().createService(data),
  updateService: (id, data) => ws().updateService(id, data),
  deleteService: (id) => ws().deleteService(id),
  pauseService: (id) => ws().pauseService(id),
  resumeService: (id) => ws().resumeService(id),
  listIncidents: (query) => ws().listIncidents(query),
  getIncident: (id) => ws().getIncident(id),
  acknowledgeIncident: (id) => ws().acknowledgeIncident(id),
  resolveIncident: (id) => ws().resolveIncident(id),
  getHistory: (filters) => ws().history(filters),
  getMetrics: (query) => ws().metrics(query),
  getEnvironments: () => ws().environments(),
  getEvents: (limit) => ws().getEvents(limit),
  listBugs: (query) => ws().listBugs(query),
  getBug: (id) => ws().getBug(id),
  createBug: (input) => ws().createBug(input),
  updateBug: (id, input) => ws().updateBug(id, input),
  setBugStatus: (id, status) => ws().setBugStatus(id, status),
  addBugNote: (id, input) => ws().addBugNote(id, input),
  deleteBug: (id) => ws().deleteBug(id),
  // Demo reset must drop the in-memory workspace too; otherwise the singleton
  // keeps serving the pre-reset data until the page is reloaded.
  resetDemo: () => {
    ws().resetDemo()
    workspace = null
  },
}
