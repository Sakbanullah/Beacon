/**
 * Pure validation helpers. Used by the mock adapter (authoritative) and by the
 * service form (immediate feedback). Never touches the DOM.
 */
import { MONITORING_METHODS, ENVIRONMENTS, BUG_STATUSES } from './constants.js'
import { FINDING_SEVERITIES } from './findingFilters.js'

export const LIMITS = {
  name: { min: 2, max: 60 },
  slug: { min: 2, max: 40, pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  description: { max: 280 },
  intervalSeconds: { min: 15, max: 3600 },
  timeoutMs: { min: 500, max: 60_000 },
  expectedStatus: { min: 100, max: 599 },
}

const HOSTNAME_RE =
  /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/

/**
 * Validate an endpoint URL without relying on URLPattern (not available in
 * every runtime). Uses the WHATWG URL API plus explicit scheme/host rules.
 */
export function validateUrl(value, { method = 'https', allowLocalhost = true } = {}) {
  if (!value || !value.trim()) return 'Endpoint URL is required.'
  const raw = value.trim()
  if (/\s/.test(raw)) return 'URL must not contain spaces.'
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    return 'Enter a full URL, e.g. https://api.example.com/health.'
  }
  const protocols = method === 'tcp' ? ['tcp:'] : ['https:', 'http:']
  if (!protocols.includes(parsed.protocol)) {
    return method === 'tcp'
      ? 'TCP endpoints must use the tcp:// scheme.'
      : 'Only http:// and https:// URLs are supported.'
  }
  if (parsed.username || parsed.password) return 'URL must not contain credentials.'
  const host = parsed.hostname
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1'
  if (isLocal && !allowLocalhost) return 'Local endpoints are not allowed.'
  if (!isIp && !isLocal && !HOSTNAME_RE.test(host)) {
    return 'Hostname must be a valid domain name or IP address.'
  }
  if (parsed.protocol === 'tcp:' && !parsed.port) return 'TCP endpoints must include a port.'
  return null
}

function requireString(value, label, { min, max }) {
  if (typeof value !== 'string' || !value.trim()) return `${label} is required.`
  const v = value.trim()
  if (min && v.length < min) return `${label} must be at least ${min} characters.`
  if (max && v.length > max) return `${label} must be at most ${max} characters.`
  return null
}

function requireInteger(value, label, { min, max }) {
  const n = Number(value)
  if (value === '' || value === null || value === undefined || Number.isNaN(n)) {
    return `${label} is required.`
  }
  if (!Number.isInteger(n)) return `${label} must be a whole number.`
  if (min !== undefined && n < min) return `${label} must be at least ${min}.`
  if (max !== undefined && n > max) return `${label} must be at most ${max}.`
  return null
}

/**
 * Validate a service payload. `existing` is the full service list, used for
 * duplicate-name detection. `id` is the service being edited (excluded from the
 * duplicate check).
 *
 * @returns {{ valid: boolean, errors: Record<string,string>, value: object }}
 */
export function validateService(input, { existing = [], id = null } = {}) {
  const errors = {}
  const value = {
    name: String(input?.name ?? '').trim(),
    slug: String(input?.slug ?? '').trim().toLowerCase(),
    description: String(input?.description ?? '').trim(),
    url: String(input?.url ?? '').trim(),
    environment: input?.environment,
    method: input?.method,
    intervalSeconds: Number(input?.intervalSeconds),
    timeoutMs: Number(input?.timeoutMs),
    expectedStatus: Number(input?.expectedStatus ?? 200),
    tags: Array.isArray(input?.tags) ? input.tags.filter(Boolean) : [],
  }

  errors.name = requireString(value.name, 'Name', LIMITS.name)

  if (!value.slug) {
    value.slug = value.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  }
  if (!errors.name && !LIMITS.slug.pattern.test(value.slug)) {
    errors.slug = 'Slug may only contain lowercase letters, numbers and hyphens.'
  }

  if (!ENVIRONMENTS.includes(value.environment)) errors.environment = 'Choose an environment.'
  if (!MONITORING_METHODS.includes(value.method)) errors.method = 'Choose a monitoring method.'

  const urlError = validateUrl(value.url, { method: value.method })
  if (urlError) errors.url = urlError

  errors.intervalSeconds = requireInteger(
    value.intervalSeconds,
    'Check interval',
    LIMITS.intervalSeconds,
  )
  errors.timeoutMs = requireInteger(value.timeoutMs, 'Timeout', LIMITS.timeoutMs)
  if (
    !errors.timeoutMs &&
    !errors.intervalSeconds &&
    value.timeoutMs >= value.intervalSeconds * 1000
  ) {
    errors.timeoutMs = 'Timeout must be shorter than the check interval.'
  }

  if (value.method !== 'tcp') {
    errors.expectedStatus = requireInteger(
      value.expectedStatus,
      'Expected status',
      LIMITS.expectedStatus,
    )
  }

  if (value.description.length > LIMITS.description.max) {
    errors.description = `Description must be at most ${LIMITS.description.max} characters.`
  }
  if (value.tags.length > 8) errors.tags = 'Use at most 8 tags.'

  const taken = existing.some(
    (s) => s.id !== id && s.name.trim().toLowerCase() === value.name.toLowerCase(),
  )
  if (!errors.name && taken) errors.name = 'A service with this name already exists.'
  const slugTaken = existing.some((s) => s.id !== id && s.slug === value.slug)
  if (!errors.slug && slugTaken) errors.slug = 'A service with this slug already exists.'

  for (const k of Object.keys(errors)) if (!errors[k]) delete errors[k]
  return { valid: Object.keys(errors).length === 0, errors, value }
}

export function slugify(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, LIMITS.slug.max)
}

const BUG_LIMITS = {
  project: { min: 2, max: 60 },
  title: { min: 3, max: 100 },
  description: { max: 1000 },
  note: { min: 1, max: 1000 },
}

/**
 * Validate a bug payload. `projects` is the allowed project list (the free-form
 * field is still accepted when it is not in the list, but the form uses the
 * list for the dropdown).
 * @returns {{ valid: boolean, errors: Record<string,string>, value: object }}
 */
export function validateBug(input) {
  const errors = {}
  const value = {
    project: String(input?.project ?? '').trim(),
    title: String(input?.title ?? '').trim(),
    description: String(input?.description ?? '').trim(),
    status: BUG_STATUSES.includes(input?.status) ? input.status : 'open',
    severity: FINDING_SEVERITIES.includes(input?.severity) ? input.severity : 'medium',
  }

  errors.project = requireString(value.project, 'Project', BUG_LIMITS.project)
  errors.title = requireString(value.title, 'Title', BUG_LIMITS.title)
  if (!requireString(value.title, 'Title', BUG_LIMITS.title) && value.title.length < BUG_LIMITS.title.min) {
    errors.title = `Title must be at least ${BUG_LIMITS.title.min} characters.`
  }
  if (value.description.length > BUG_LIMITS.description.max) {
    errors.description = `Description must be at most ${BUG_LIMITS.description.max} characters.`
  }
  if (!BUG_STATUSES.includes(value.status)) errors.status = 'Choose a valid status.'

  for (const k of Object.keys(errors)) if (!errors[k]) delete errors[k]
  return { valid: Object.keys(errors).length === 0, errors, value }
}

/** Validate a timeline note body. */
export function validateBugNote(input) {
  const body = String(input?.body ?? '').trim()
  if (!body) return { valid: false, errors: { body: 'Note cannot be empty.' }, value: { body } }
  if (body.length > BUG_LIMITS.note.max) {
    return { valid: false, errors: { body: `Note must be at most ${BUG_LIMITS.note.max} characters.` }, value: { body } }
  }
  return { valid: true, errors: {}, value: { body } }
}
