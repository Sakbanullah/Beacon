export const SERVICE_STATUSES = ['operational', 'degraded', 'down', 'paused', 'unknown']

export const SERVICE_STATUS_LABEL = {
  operational: 'Operational',
  degraded: 'Degraded',
  down: 'Down',
  paused: 'Paused',
  unknown: 'Unknown',
}

// Severity is listed most severe first; ordering elsewhere relies on this.
export const SEVERITIES = ['critical', 'major', 'minor', 'warning']

export const SEVERITY_LABEL = {
  critical: 'Critical',
  major: 'Major',
  minor: 'Minor',
  warning: 'Warning',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const INCIDENT_STATUSES = ['active', 'acknowledged', 'resolved']

export const INCIDENT_STATUS_LABEL = {
  active: 'Active',
  acknowledged: 'Acknowledged',
  resolved: 'Resolved',
}

export const BUG_STATUSES = ['open', 'in_progress', 'resolved']

export const BUG_STATUS_LABEL = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
}

// Projects tracked in the bug log. Kept in sync with the services Beacon monitors.
export const BUG_PROJECTS = [
  'TryoutSim',
  'AgroLedger',
  'Raccoon Coffee',
  'Portfolio Canvas',
  'Career-OPS',
  'Gawe',
]

export const ENVIRONMENTS = ['production', 'staging', 'development']

// CSS custom-property names consumed by <Sparkline tone={...}> and charts.
export const TONE = {
  accent: '--accent',
  ok: '--ok',
  warn: '--warn',
  crit: '--crit',
  info: '--info',
  idle: '--idle',
}

export const ENVIRONMENT_LABEL = {
  production: 'Production',
  staging: 'Staging',
  development: 'Development',
}

export const ENVIRONMENT_DESCRIPTION = {
  production: 'Live systems serving real users.',
  staging: 'Pre-release environment for verification.',
  development: 'Feature work and integration testing.',
}

export const MONITORING_METHODS = ['https', 'http', 'tcp', 'ping', 'keyword']

export const MONITORING_METHOD_LABEL = {
  https: 'HTTPS',
  http: 'HTTP',
  tcp: 'TCP port',
  ping: 'ICMP ping',
  keyword: 'Keyword match',
}

/** Range key -> number of hours. Used by the dashboard and history pages. */
export const RANGES = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 }

export const RANGE_LABEL = {
  '1h': 'Last 1 hour',
  '24h': 'Last 24 hours',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
}

export const CHECK_STATUS = { up: 'Up', degraded: 'Degraded', down: 'Down' }

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR
