export const FINDING_SEVERITIES = ['critical', 'high', 'medium', 'low']

const SEVERITY_FALLBACK = {
  open: 'high',
  in_progress: 'medium',
  resolved: 'low',
}

/** Missing/null severities get a stable bucket so filters and badges agree. */
export function effectiveSeverity(finding) {
  const raw = finding?.severity
  if (FINDING_SEVERITIES.includes(raw)) return raw
  return SEVERITY_FALLBACK[finding?.status] ?? 'low'
}

/** AND-combined project + severity + search filtering over loaded findings. */
export function filterFindings(findings = [], { project = '', severity = '', search = '' } = {}) {
  const q = search.trim().toLowerCase()
  return findings.filter((finding) => {
    if (project && finding?.project !== project) return false
    if (severity && effectiveSeverity(finding) !== severity) return false
    if (q) {
      const fields = [finding?.title, finding?.description, finding?.notes]
      const parts = []
      const collect = (value) => {
        if (Array.isArray(value)) return value.forEach(collect)
        if (value && typeof value === 'object') return Object.values(value).forEach(collect)
        if (value !== null && value !== undefined) parts.push(String(value))
      }
      fields.forEach(collect)
      if (!parts.join(' ').toLowerCase().includes(q)) return false
    }
    return true
  })
}

/** Client-side pagination over the already-filtered list. */
export function paginateFindings(findings = [], page = 1, pageSize = 10) {
  const size = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : 10
  const pages = Math.max(1, Math.ceil(findings.length / size))
  const current = Math.min(Math.max(1, page), pages)
  return {
    rows: findings.slice((current - 1) * size, current * size),
    page: current,
    pages,
    total: findings.length,
  }
}

/** Dynamic project options from registered services and loaded findings. */
export function projectOptions(services = [], findings = [], selected = '') {
  const fromServices = services.map((s) => s?.project ?? s?.name).filter(Boolean)
  const fromFindings = findings.map((f) => f?.project).filter(Boolean)
  return Array.from(new Set([...fromServices, ...fromFindings, selected].filter(Boolean)))
    .sort((a, b) => String(a).localeCompare(String(b)))
}
