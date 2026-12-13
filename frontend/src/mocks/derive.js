/**
 * Deterministic derivation of monitored history from the seed.
 *
 * A service's checks are a pure function of (DATASET_VERSION, service id,
 * planned fault windows, check index, anchor). The anchor — the boundary
 * between "past" and "live" — is pinned at bootstrap and persisted, so
 * reloading the page yields identical data.
 */
import { smoothNoise, noise, hashString } from '../lib/random.js'
import { MINUTE, DAY } from '../lib/constants.js'
import { DATASET_VERSION, INCIDENT_PROFILE, DEGRADED_DETAIL, DEFAULT_GAWE_DETAIL } from './seed.js'

/** Maximum checks kept per service (rolling 30-day window cap). */
export const MAX_CHECKS_PER_SERVICE = 8640

/**
 * @param {object} service - seed service (faults, method, baseLatencyMs, expectedStatus)
 * @param {{ anchor: number, withFaults?: boolean, windowDays?: number }} opts
 */
export function deriveChecks(service, { anchor, withFaults = true, windowDays = 30 }) {
  const total = Math.min(MAX_CHECKS_PER_SERVICE, Math.floor(windowDays * 24 * (3600 / service.intervalSeconds)))
  if (total <= 0) return []
  const anchorAligned = Math.floor(anchor / 1000) * 1000
  const step = service.intervalSeconds * 1000
  const faults = withFaults ? service.faults || [] : []

  const walk = Array.from({ length: 64 }, (_, i) =>
    smoothNoise(`${DATASET_VERSION}:${service.id}:latency`, i / 6),
  )

  const checks = []
  for (let k = 0; k < total; k++) {
    const index = total - 1 - k
    const ts = anchorAligned - index * step
    const r = noise(`${DATASET_VERSION}:${service.id}:check`, index)
    const ageMinutes = (anchorAligned - ts) / MINUTE
    const inFault =
      faults.find(
        (f) =>
          ageMinutes <= f.offsetHours * 60 &&
          ageMinutes > f.offsetHours * 60 - f.durationMinutes,
      ) || null

    // Smooth latency walk (one step per 3 checks) scaled by per-check jitter.
    const x = ((index / 3) % 64 + 64) % 64
    const i0 = Math.floor(x)
    const a = walk[i0]
    const b = walk[(i0 + 1) % 64]
    const f = x - i0
    const smooth = a + (b - a) * (f * f * (3 - 2 * f))
    const dayJitter = smoothNoise(`${DATASET_VERSION}:${service.id}:day`, Math.floor(ts / DAY))

    let latency = service.baseLatencyMs * (0.8 + smooth * 0.4) * (0.94 + r * 0.12) * (0.95 + dayJitter * 0.1)
    let status = 'up'
    let statusCode = service.method === 'tcp' ? null : (service.expectedStatus ?? null)
    let error = null

    if (inFault) {
      // Ramp the fault in and out so checks, incidents and recovery events
      // describe the same window.
      const faultStart = anchorAligned - inFault.offsetHours * 60 * MINUTE
      // Intensity ramps up over the first minute of the fault and decays over
      // the last `ramp` minutes before recovery. Past the anchor a live fault
      // is assumed to be in its steady state, so it stays visible.
      const elapsed = Math.max(0, Math.min(1, (ts - faultStart) / (inFault.durationMinutes * MINUTE)))
      const ramp = Math.min(0.8, 2 / inFault.durationMinutes)
      const intensity = elapsed < ramp ? elapsed / ramp : elapsed > 1 - ramp ? (1 - elapsed) / ramp : 1
      if (inFault.status === 'down') {
        status = 'down'
        latency = null
        statusCode = service.method === 'tcp' ? null : service.expectedStatus ? 502 : null
        error = 'Connection refused'
      } else if (intensity > 0.05) {
        status = 'degraded'
        latency = service.baseLatencyMs * (2.4 + intensity * 3.6)
        statusCode =
          service.method === 'tcp' ? null : r < 0.3 + intensity * 0.4 ? 503 : (service.expectedStatus ?? null)
        error = 'Response time above threshold'
      }
    }

    checks.push({
      id: `chk-${service.id}-${index}`,
      serviceId: service.id,
      timestamp: ts,
      status,
      statusCode,
      responseTimeMs: latency === null ? null : Math.round(latency),
      error,
    })
  }
  return checks
}

function utcTimeOnDay(dayMs, hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(dayMs).setUTCHours(h, m, 0, 0)
}

export function serviceIntervalMinutes(service) {
  return Math.round(service.intervalSeconds / 60) || 1
}

function incidentCopy(service, status) {
  const detail = DEGRADED_DETAIL[service.id] || DEFAULT_GAWE_DETAIL
  return {
    title: status === 'down' ? `${service.name} is unreachable` : detail.title,
    severity: status === 'down' ? 'critical' : 'major',
    message: detail.message,
    scope: detail.scope,
  }
}

/**
 * Collapse consecutive unhealthy checks into resolved incident windows.
 * Runs shorter than 4 checks (< 4 minutes) are considered probe noise and are
 * kept in history but do not raise an incident.
 */
export function deriveIncidents(service, checks) {
  const runs = []
  let run = null
  for (const check of checks) {
    if (check.status === 'up') run = null
    else if (!run || run.status !== check.status) {
      run = { status: check.status, start: check.timestamp, end: check.timestamp, codes: new Set(), n: 1 }
      runs.push(run)
      if (check.statusCode) run.codes.add(check.statusCode)
    } else {
      run.end = check.timestamp
      run.n += 1
      if (check.statusCode) run.codes.add(check.statusCode)
    }
  }

  return runs
    .filter((run) => {
      if (run.n < 4) return false
      // A run that reaches the newest check is the live outage, not history.
      if (run.end === checks[checks.length - 1].timestamp) return false
      const key = hashString(`${DATASET_VERSION}:${service.id}:${run.start}`)
      // Every outage is an incident; sustained degradations are sampled.
      return run.status === 'down' || (key % 1000) / 1000 < INCIDENT_PROFILE.degraded.probability
    })
    .map((run) => {
      const key = hashString(`${DATASET_VERSION}:${service.id}:${run.start}`)
      const copy = incidentCopy(service, run.status)
      const ackedAt = Math.min(run.end, run.start + 4 * MINUTE + (key % 7) * MINUTE)
      const resolvedAt = run.end + 2 * MINUTE
      return {
        id: `inc-${service.id}-${run.start}`,
        serviceId: service.id,
        serviceName: service.name,
        environment: service.environment,
        title: copy.title,
        severity: copy.severity,
        status: 'resolved',
        startedAt: run.start,
        detectedAt: run.start,
        acknowledgedAt: ackedAt,
        resolvedAt,
        summary: copy.scope,
        detection: { message: copy.message, codes: [...run.codes].sort().join(', ') || null },
        timeline: [
          { at: run.start, type: 'detected', message: copy.message },
          { at: ackedAt, type: 'acknowledged', message: 'Acknowledged by on-call engineer' },
          { at: run.end, type: 'recovered', message: 'Checks recovered to nominal response times' },
          { at: resolvedAt, type: 'resolved', message: 'Incident marked resolved' },
        ],
      }
    })
}

/**
 * Locate the planned fault window that is still in progress at the anchor.
 * @returns {{ start: number, end: number, key: number, incident: object } | null}
 */
export function liveFault(service, checks, anchor) {
  if (!checks.length) return null
  const last = checks[checks.length - 1]
  const faults = service.faults || []
  let runStart = null
  let runStatus = null
  if (last.status !== 'up') {
    let i = checks.length - 1
    while (i > 0 && checks[i - 1].status === checks[i].status) i -= 1
    runStart = checks[i].timestamp
    runStatus = last.status
  } else {
    // The anchor can fall inside the ramping section of a fault, where the
    // newest checks still read "up". Find the planned window covering the
    // anchor that started recently.
    const covering = faults.find((f) => {
      const startMs = anchor - f.offsetHours * 60 * MINUTE
      return startMs <= last.timestamp + MINUTE && startMs >= last.timestamp - 90 * MINUTE
    })
    if (!covering) return null
    runStart = Math.max(checks[0].timestamp, anchor - covering.offsetHours * 60 * MINUTE)
    runStatus = covering.status
  }
  const fault = faults.find((f) => {
    const startMs = anchor - f.offsetHours * 60 * MINUTE
    return startMs >= runStart - 90 * MINUTE && startMs <= last.timestamp + MINUTE
  })
  // A live window ends at `fault.until` (wall clock, "HH:MM", UTC) when that
  // time falls inside the planned window, otherwise when the planned duration
  // runs out. It never closes before the outage opened.
  const plannedEnd = fault ? Math.max(anchor, runStart + fault.durationMinutes * MINUTE) : null
  const untilEnd = fault?.until ? utcTimeOnDay(anchor, fault.until) : null
  const end = fault
    ? Math.max(
        runStart + 4 * MINUTE,
        untilEnd !== null && untilEnd > runStart && untilEnd < plannedEnd ? untilEnd : plannedEnd,
      )
    : null
  const start = runStart
  const key = hashString(`${DATASET_VERSION}:${service.id}:live`)
  const copy = incidentCopy(service, runStatus)
  return {
    start,
    end,
    key,
    incident: {
      id: `inc-live-${service.id}`,
      serviceId: service.id,
      serviceName: service.name,
      environment: service.environment,
      title: copy.title,
      severity: copy.severity,
      status: 'active',
      startedAt: start,
      detectedAt: start,
      acknowledgedAt: null,
      resolvedAt: null,
      summary: copy.scope,
      detection: { message: copy.message, codes: null },
      timeline: [{ at: start, type: 'detected', message: copy.message }],
    },
  }
}

/**
 * Current status of a service at time `now`.
 *
 * The mock models a live system: past the anchor the in-progress outage
 * resolves on its own when its fault window ends — unless the user resolved the
 * incident first (then `override.status`/`override.resolvedAt` applies).
 */
export function deriveStatus(service, checks, live, now, override = null) {
  if (service.statusOverride === 'paused') {
    return {
      status: 'paused',
      lastCheckedAt: checks.length ? checks[checks.length - 1].timestamp : null,
      currentResponseTimeMs: null,
    }
  }
  if (service.statusOverride === 'unknown') {
    const last = checks.length ? checks[checks.length - 1] : null
    return {
      status: 'unknown',
      lastCheckedAt: last ? last.timestamp : null,
      currentResponseTimeMs: last ? last.responseTimeMs : null,
    }
  }
  // No planned fault covers `now`: the newest check decides. A missing check
  // means the service has not been probed yet.
  if (!checks.length) return { status: 'unknown', lastCheckedAt: null, currentResponseTimeMs: null }

  if (override?.resolvedAt && override.resolvedAt <= now) {
    return {
      status: override.status ?? 'operational',
      lastCheckedAt: override.resolvedAt,
      currentResponseTimeMs: checks.length ? checks[checks.length - 1].responseTimeMs : null,
    }
  }
  if (live && now >= live.start && (live.end === null || now < live.end)) {
    return {
      status: live.incident.severity === 'critical' ? 'down' : 'degraded',
      lastCheckedAt: Math.min(now, live.start),
      currentResponseTimeMs: live.incident.severity === 'critical' ? null : checks[checks.length - 1].responseTimeMs,
    }
  }
  const last = checks[checks.length - 1]
  return { status: last.status, lastCheckedAt: last.timestamp, currentResponseTimeMs: last.responseTimeMs }
}

const STATUS_WEIGHT = { up: 1, degraded: 0.35, down: 0 }

/** Uptime percentage over a set of checks, weighted by check count. */
export function computeUptime(checks) {
  if (!checks.length) return null
  return (checks.reduce((acc, c) => acc + STATUS_WEIGHT[c.status], 0) / checks.length) * 100
}

/** Availability strip: per-bucket coverage state over a fixed window. */
export function availabilityBuckets(checks, { bucketMs, buckets, now }) {
  const end = Math.floor(now / bucketMs) * bucketMs
  const start = end - buckets * bucketMs
  const out = Array.from({ length: buckets }, () => ({ total: 0, sum: 0 }))
  for (const c of checks) {
    const idx = Math.floor((c.timestamp - start) / bucketMs)
    if (idx < 0 || idx >= buckets) continue
    out[idx].total += 1
    out[idx].sum += STATUS_WEIGHT[c.status]
  }
  return out.map((b, i) => {
    const ratio = b.total ? b.sum / b.total : null
    return {
      start: start + i * bucketMs,
      state: ratio === null ? 'none' : ratio === 1 ? 'up' : ratio === 0 ? 'down' : 'degraded',
      uptime: ratio === null ? null : ratio * 100,
      checks: b.total,
    }
  })
}

/** Average + p95 response time per bucket. */
export function responseSeries(checks, { bucketMs, buckets, now }) {
  const end = Math.floor(now / bucketMs) * bucketMs
  const start = end - buckets * bucketMs
  const out = Array.from({ length: buckets }, () => [])
  for (const c of checks) {
    if (c.responseTimeMs === null) continue
    const idx = Math.floor((c.timestamp - start) / bucketMs)
    if (idx >= 0 && idx < buckets) out[idx].push(c.responseTimeMs)
  }
  return out
    .map((values, i) => {
      if (!values.length) return null
      const sorted = values.slice().sort((a, b) => a - b)
      return {
        t: start + i * bucketMs,
        avg: Math.round(sorted.reduce((a, x) => a + x, 0) / sorted.length),
        p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
        checks: values.length,
      }
    })
    .filter(Boolean)
}
