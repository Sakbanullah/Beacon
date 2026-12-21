/** Validation rules mirrored from frontend/src/lib/validation.js. */
const LIMITS = {
  project: { min: 2, max: 60 },
  title: { min: 3, max: 100 },
  description: { max: 1000 },
  note: { min: 1, max: 1000 },
}
const STATUSES = ['open', 'in_progress', 'resolved']
const SEVERITIES = ['critical', 'high', 'medium', 'low']

function requireString(value, label, limits) {
  const text = String(value ?? '').trim()
  if (!text) return `${label} is required.`
  if (limits.min && text.length < limits.min) return `${label} must be at least ${limits.min} characters.`
  if (limits.max && text.length > limits.max) return `${label} must be at most ${limits.max} characters.`
  return null
}

function validateBug(input) {
  const errors = {}
  const value = {
    project: String(input?.project ?? '').trim(),
    title: String(input?.title ?? '').trim(),
    description: String(input?.description ?? '').trim(),
    status: STATUSES.includes(input?.status) ? input.status : 'open',
    severity: SEVERITIES.includes(input?.severity) ? input.severity : 'medium',
  }
  const projectError = requireString(value.project, 'Project', LIMITS.project)
  const titleError = requireString(value.title, 'Title', LIMITS.title)
  if (projectError) errors.project = projectError
  if (titleError) errors.title = titleError
  if (value.description.length > LIMITS.description.max) errors.description = `Description must be at most ${LIMITS.description.max} characters.`
  return { valid: Object.keys(errors).length === 0, errors, value }
}

function validateBugNote(input) {
  const body = String(input?.body ?? '').trim()
  if (!body) return { valid: false, errors: { body: 'Note cannot be empty.' }, value: { body } }
  if (body.length > LIMITS.note.max) {
    return { valid: false, errors: { body: `Note must be at most ${LIMITS.note.max} characters.` }, value: { body } }
  }
  return { valid: true, errors: {}, value: { body } }
}

module.exports = { validateBug, validateBugNote, STATUSES, SEVERITIES }
