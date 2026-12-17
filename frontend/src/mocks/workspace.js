/**
 * Mock workspace: the single source of truth for everything the mock adapter
 * exposes. Live status, incidents, checks, metrics and events are all
 * projections of the same datasets defined here.
 *
 * Pure module: persistence (a key/value store) is injected so the whole layer
 * can be exercised in Node tests without a browser.
 *
 * Persistence keys:
 *  - beacon.meta     { datasetVersion, anchor } — pinned at bootstrap
 *  - beacon.services seed overrides + user-created services + incident overrides
 *  - beacon.activity append-only log of user actions (events feed)
 */
import { DATASET_VERSION, SEED_SERVICES, SEED_BUGS } from './seed.js'
import {
  deriveChecks,
  deriveIncidents,
  liveFault,
  deriveStatus,
  computeUptime,
  availabilityBuckets,
  responseSeries,
  serviceIntervalMinutes,
} from './derive.js'
import { hashString } from '../lib/random.js'
import { validateService, validateBug, validateBugNote } from '../lib/validation.js'
import { HOUR, DAY, ENVIRONMENTS } from '../lib/constants.js'

const KEYS = { meta: 'beacon.meta', services: 'beacon.services', activity: 'beacon.activity', bugs: 'beacon.bugs' }

function read(store, key, fallback) {
  try {
    const raw = store.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function write(store, key, value) {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full/unavailable: the in-memory state stays authoritative for
    // this session; nothing else needs to change.
  }
}

function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `svc-${crypto.randomUUID()}`
  return `svc-${Date.now().toString(36)}-${Math.floor(performance.now() * 1000).toString(36)}`
}

/** Public shape of a service — seed-only fields never leave the mock. */
function toPublic(service) {
  return {
    id: service.id,
    name: service.name,
    slug: service.slug,
    description: service.description,
    url: service.url,
    environment: service.environment,
    method: service.method,
    intervalSeconds: service.intervalSeconds,
    timeoutMs: service.timeoutMs,
    expectedStatus: service.expectedStatus ?? null,
    tags: service.tags ?? [],
    createdAt: service.createdAt,
  }
}

const STATUS_WEIGHT = { up: 1, degraded: 0.35, down: 0 }

const SEVERITY_RANK = { critical: 0, major: 1, minor: 2, warning: 3 }

/** Open incidents first (most severe first); resolved ones newest first. */
function compareIncidents(a, b) {
  const resolvedA = a.status === 'resolved' ? 1 : 0
  const resolvedB = b.status === 'resolved' ? 1 : 0
  if (resolvedA !== resolvedB) return resolvedA - resolvedB
  if (resolvedA === 0) {
    const severity = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9)
    if (severity) return severity
  }
  return b.startedAt - a.startedAt
}

export function createWorkspace(store, { seedNow = null, latency = null } = {}) {
  // ── bootstrap persistence ────────────────────────────────────────────────
  let meta = read(store, KEYS.meta, null)
  if (!meta || meta.datasetVersion !== DATASET_VERSION) {
    meta = { datasetVersion: DATASET_VERSION, anchor: seedNow ?? Date.now() }
    write(store, KEYS.meta, meta)
    store.removeItem?.(KEYS.services)
    store.removeItem?.(KEYS.activity)
    store.removeItem?.(KEYS.bugs)
  }

  const saved = read(store, KEYS.services, null) ?? { overrides: {}, custom: [] }
  saved.overrides ??= {}
  saved.custom ??= []
  let activity = read(store, KEYS.activity, [])
  if (!Array.isArray(activity)) activity = []

  let bugs = read(store, KEYS.bugs, null)
  if (!Array.isArray(bugs)) {
    bugs = SEED_BUGS.map((seed) => ({
      ...seed,
      createdAt: meta.anchor - seed.createdAtOffsetDays * DAY,
      updatedAt: meta.anchor - seed.createdAtOffsetDays * DAY,
      notes: (seed.notes ?? []).map((n) => ({
        id: n.id,
        body: n.body,
        createdAt: meta.anchor - n.createdAtOffsetDays * DAY,
      })),
    }))
  }

  function persistBugs() {
    write(store, KEYS.bugs, bugs)
  }

  /** Public shape of a bug — no seed-only offset fields. */
  function toPublicBug(bug) {
    return {
      id: bug.id,
      project: bug.project,
      title: bug.title,
      description: bug.description,
      status: bug.status,
      createdAt: bug.createdAt,
      updatedAt: bug.updatedAt,
      notes: [...(bug.notes ?? [])],
    }
  }

  const clock = () => (latency === null ? Date.now() : seedNow ?? Date.now())

  function persist() {
    write(store, KEYS.services, saved)
    write(store, KEYS.activity, activity.slice(0, 400))
  }

  function override(id) {
    saved.overrides[id] ??= {}
    return saved.overrides[id]
  }

  /** All service definitions: seed services with overrides applied, then user services. */
  function definitions() {
    const list = SEED_SERVICES.map((seed) => {
      const o = saved.overrides[seed.id]
      const merged = {
        ...seed,
        createdAt: meta.anchor - seed.createdAtOffsetDays * DAY,
        isCustom: false,
        ...(o?.patch ?? {}),
      }
      return merged
    })
    for (const custom of saved.custom) list.push({ ...custom, isCustom: true })
    return list
  }

  // ── derivation (cached per service definition) ──────────────────────────
  const cache = new Map()
  function dataset(service) {
    const key = savedKey(service)
    const hit = cache.get(service.id)
    if (hit && hit.key === key) return hit.value
    if (saved.overrides[service.id]?.deleted) return { checks: [], incidents: [], live: null }
    // A user-created service has never been probed: it stays `unknown` until a
    // real prober reports a check. Only when its probe config changed do we
    // derive a baseline history to demo what a running service looks like.
    if (service.isCustom && saved.overrides[service.id]?.historyReset !== true) {
      const value = { checks: [], coarse: [], incidents: [], live: null }
      cache.set(service.id, { key, value })
      return value
    }
    const withFaults = !service.isCustom && saved.overrides[service.id]?.historyReset !== true
    const anchor = service.isCustom ? service.createdAt : meta.anchor
    const id = withFaults ? service.id : `custom-${service.createdAt}`
    // A seeded `unknown` endpoint has never been checked: no history at all, so
    // no uptime, response time or incident can be shown for it.
    const neverChecked = service.statusOverride === 'unknown'
    // Raw checks power the check log and recent checks; they are capped.
    const checks = neverChecked ? [] : deriveChecks({ ...service, id }, { anchor, withFaults })
    // Aggregates (uptime, charts, incidents) are sampled at 5 minutes so the
    // full 30-day window fits in memory regardless of the probe interval.
    const coarse = checks.length
      ? deriveChecks(
          { ...service, id, intervalSeconds: Math.max(service.intervalSeconds, 300) },
          { anchor, withFaults },
        )
      : []
    const incidents = withFaults && !neverChecked ? deriveIncidents(service, coarse) : []
    const live = withFaults && !neverChecked ? liveFault(service, checks, meta.anchor) : null
    const value = { checks, coarse, incidents, live }
    cache.set(service.id, { key, value })
    return value
  }

  function savedKey(service) {
    return hashString(JSON.stringify([service, saved.overrides[service.id] ?? null]))
  }

  function statusOf(service, data) {
    if (service.statusOverride === 'paused') {
      const last = data.checks[data.checks.length - 1]
      return { status: 'paused', lastCheckedAt: last ? last.timestamp : null, currentResponseTimeMs: null }
    }
    if (!data.checks.length) return { status: 'unknown', lastCheckedAt: null, currentResponseTimeMs: null }
    if (data.live && data.live.end !== null && clock() >= data.live.end) {
      // The live outage's planned window has ended and the user has not
      // resolved it: the service recovered on its own.
      return { status: 'operational', lastCheckedAt: data.live.end, currentResponseTimeMs: null }
    }
    // Incident overrides belong to seed services (their live incident ids); a
    // user-created service has no planned history and no incident to resolve.
    const override = service.isCustom ? null : (saved.overrides[service.id]?.incident ?? null)
    return deriveStatus(service, data.checks, data.live, clock(), override)
  }

  function uptime(service, checks, windowStart) {
    if (service.statusOverride === 'paused') return null
    return computeUptime(checks.filter((c) => c.timestamp > windowStart))
  }

  /**
   * Check-weighted uptime across several services over one fixed window.
   * One shared denominator (every check in the window) keeps the dashboard
   * figure consistent with the per-service numbers it is built from.
   */
  function uptimeAcross(services, windowStart) {
    let sum = 0
    let n = 0
    for (const service of services) {
      if (service.statusOverride === 'paused' || saved.overrides[service.id]?.deleted) continue
      for (const c of dataset(service).coarse) {
        if (c.timestamp <= windowStart) continue
        sum += STATUS_WEIGHT[c.status]
        n += 1
      }
    }
    return n ? (sum / n) * 100 : null
  }

  function view(service, data) {
    const status = statusOf(service, data)
    const publicService = toPublic(service)
    const avg = (() => {
      const lat = data.coarse
        .filter((c) => c.timestamp > clock() - 30 * DAY)
        .map((c) => c.responseTimeMs)
        .filter((v) => v !== null && v !== undefined)
      return lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : null
    })()
    const current = status.status === 'up' || status.status === 'degraded'
      ? data.checks[data.checks.length - 1]?.responseTimeMs ?? null
      : null
    const spark = responseSeries(data.coarse, { bucketMs: HOUR, buckets: 24, now: clock() }).map((p) => p.avg)
    return {
      ...publicService,
      status: status.status === 'up' ? 'operational' : status.status,
      lastCheckedAt: status.lastCheckedAt,
      currentResponseTimeMs: current,
      avgResponseTimeMs: avg,
      uptime30d: uptime(service, data.coarse, clock() - 30 * DAY),
      sparkline: spark,
    }
  }

  /**
   * Incidents for one service. A paused service raises nothing: monitoring is
   * off, so its live incident is withdrawn from every surface. The live
   * incident closes itself when its planned window ends, unless the user
   * resolved it first — service status and incident status must agree.
   */
  function incidentsFor(service, data) {
    const out = [...data.incidents]
    if (service.statusOverride !== 'paused' && data.live) {
      const o = saved.overrides[service.id]?.incident
      const inc = { ...data.live.incident }
      if (o?.acknowledgedAt && inc.status === 'active') {
        inc.status = 'acknowledged'
        inc.acknowledgedAt = o.acknowledgedAt
        inc.timeline = [
          ...inc.timeline,
          { at: o.acknowledgedAt, type: 'acknowledged', message: 'Acknowledged by on-call engineer' },
        ]
      }
      if (o?.resolvedAt) {
        inc.status = 'resolved'
        inc.acknowledgedAt ??= o.resolvedAt
        inc.resolvedAt = o.resolvedAt
        inc.timeline = [
          ...inc.timeline,
          { at: Math.min(data.live.end ?? o.resolvedAt, o.resolvedAt), type: 'recovered', message: 'Checks recovered to nominal response times' },
          { at: o.resolvedAt, type: 'resolved', message: 'Incident marked resolved from Beacon' },
        ]
      } else if (data.live.end !== null && clock() >= data.live.end) {
        inc.status = 'resolved'
        inc.resolvedAt = data.live.end
        inc.timeline = [
          ...inc.timeline,
          { at: data.live.end, type: 'recovered', message: 'Checks recovered to nominal response times' },
          { at: data.live.end, type: 'resolved', message: 'Incident closed automatically after recovery' },
        ]
      }
      out.push(inc)
    }
    return out.sort(compareIncidents)
  }

  /** Sample a user action into the activity feed. */
  function log(type, message, { severity = 'info', serviceId = null, serviceName = null } = {}) {
    activity.unshift({ id: `act-${clock()}-${activity.length}`, type, message, severity, serviceId, serviceName, at: clock() })
    activity = activity.slice(0, 400)
  }

  const workspace = {
    get meta() {
      return meta
    },

    /**
     * Visible services (seed services deleted by the user are hidden), with
     * optional server-side filters/sort mirroring the future HTTP API contract.
     */
    listServices(query = {}) {
      let list = definitions()
        .filter((s) => !saved.overrides[s.id]?.deleted)
        .map((s) => view(s, dataset(s)))
      const text = query.search?.trim().toLowerCase()
      if (text) {
        list = list.filter((s) =>
          [s.name, s.slug, s.url, ...(s.tags ?? [])].some((v) => String(v).toLowerCase().includes(text)),
        )
      }
      if (query.status) list = list.filter((s) => s.status === query.status)
      if (query.environment) list = list.filter((s) => s.environment === query.environment)
      if (query.sort) {
        const rank = { down: 0, degraded: 1, unknown: 2, operational: 3, paused: 4 }
        const getters = {
          name: (s) => s.name.toLowerCase(),
          status: (s) => rank[s.status] ?? 9,
          uptime: (s) => s.uptime30d ?? -1,
          response: (s) => s.avgResponseTimeMs ?? Infinity,
        }
        const get = getters[query.sort] ?? getters.name
        const dir = query.order === 'desc' ? -1 : 1
        list.sort((a, b) => (get(a) > get(b) ? dir : get(a) < get(b) ? -dir : a.name.localeCompare(b.name)))
      }
      return list
    },

    getService(id) {
      const service = definitions().find((s) => s.id === id)
      if (!service || saved.overrides[id]?.deleted) return null
      const data = dataset(service)
      const now = clock()
      return {
        service: view(service, data),
        incidents: incidentsFor(service, data),
        availability: availabilityBuckets(data.coarse, { bucketMs: 6 * HOUR, buckets: 120, now }),
        response: responseSeries(data.coarse, { bucketMs: 6 * HOUR, buckets: 120, now }),
        recentChecks: data.checks.slice(-40).reverse(),
        intervalMinutes: serviceIntervalMinutes(service),
      }
    },

    createService(input) {
      const existing = this.listServices()
      const { valid, errors, value } = validateService(input, { existing })
      if (!valid) return { errors }
      const service = { id: newId(), ...value, createdAt: clock(), statusOverride: null }
      saved.custom.unshift(service)
      log('created', `${service.name} added to ${service.environment} monitoring`, {
        serviceId: service.id,
        serviceName: service.name,
      })
      persist()
      // Read back through definitions(): the local object has no `isCustom`
      // flag, and a custom service must be treated as never-probed.
      const created = definitions().find((s) => s.id === service.id)
      return { service: view(created, dataset(created)) }
    },

    updateService(id, input) {
      const existing = this.listServices()
      const service = definitions().find((s) => s.id === id)
      if (!service) return null
      const { valid, errors, value } = validateService(input, { existing, id })
      if (!valid) return { errors }
      const probeChanged = ['url', 'method', 'intervalSeconds', 'timeoutMs', 'expectedStatus'].some(
        (k) => service[k] !== value[k],
      )
      if (service.isCustom) {
        Object.assign(saved.custom.find((s) => s.id === id), value)
      } else {
        Object.assign(override(id), { patch: { ...value } })
      }
      if (probeChanged) override(id).historyReset = true
      log('updated', `${service.name} configuration updated`, { serviceId: id, serviceName: service.name })
      persist()
      const updated = definitions().find((s) => s.id === id)
      return { service: view(updated, dataset(updated)) }
    },

    deleteService(id) {
      const service = definitions().find((s) => s.id === id)
      if (!service || saved.overrides[id]?.deleted) return false
      saved.custom = saved.custom.filter((s) => s.id !== id)
      if (!service.isCustom) override(id).deleted = true
      log('deleted', `${service.name} removed from monitoring`, { serviceId: id, serviceName: service.name })
      persist()
      return true
    },

    pauseService(id) {
      const service = definitions().find((s) => s.id === id)
      if (!service) return null
      if (service.isCustom) saved.custom.find((s) => s.id === id).statusOverride = 'paused'
      else override(id).patch = { ...(override(id).patch ?? {}), statusOverride: 'paused' }
      log('paused', `${service.name} monitoring paused`, { severity: 'idle', serviceId: id, serviceName: service.name })
      persist()
      const s = definitions().find((x) => x.id === id)
      return view(s, dataset(s))
    },

    resumeService(id) {
      const service = definitions().find((s) => s.id === id)
      if (!service) return null
      if (service.isCustom) saved.custom.find((s) => s.id === id).statusOverride = null
      else {
        const o = override(id)
        const patch = { ...(o.patch ?? {}) }
        delete patch.statusOverride
        o.patch = patch
        o.historyReset = true
      }
      log('resumed', `${service.name} monitoring resumed`, { serviceId: id, serviceName: service.name })
      persist()
      const s = definitions().find((x) => x.id === id)
      return view(s, dataset(s))
    },

    listIncidents(query = {}) {
      const out = []
      for (const service of definitions()) {
        if (saved.overrides[service.id]?.deleted) continue
        for (const inc of incidentsFor(service, dataset(service))) out.push(inc)
      }
      return out
        .filter((i) => !query.status || i.status === query.status)
        .filter((i) => !query.severity || i.severity === query.severity)
        .filter((i) => !query.serviceId || i.serviceId === query.serviceId)
        .sort(compareIncidents)
    },

    getIncident(id) {
      return this.listIncidents().find((i) => i.id === id) || null
    },

    acknowledgeIncident(id) {
      for (const service of definitions()) {
        if (saved.overrides[service.id]?.deleted) continue
        const inc = incidentsFor(service, dataset(service)).find((i) => i.id === id)
        if (!inc) continue
        if (inc.status === 'resolved') throw new Error('This incident is already resolved.')
        if (inc.status === 'acknowledged') return inc
        override(service.id).incident = { ...saved.overrides[service.id]?.incident, acknowledgedAt: clock() }
        log('acknowledged', `Incident "${inc.title}" acknowledged`, {
          serviceId: service.id,
          serviceName: service.name,
        })
        persist()
        return incidentsFor(service, dataset(service)).find((i) => i.id === id)
      }
      throw new Error('Incident not found.')
    },

    resolveIncident(id) {
      for (const service of definitions()) {
        if (saved.overrides[service.id]?.deleted) continue
        const data = dataset(service)
        const inc = incidentsFor(service, data).find((i) => i.id === id)
        if (!inc) continue
        if (inc.status === 'resolved') throw new Error('This incident is already resolved.')
        if (inc.id.startsWith('inc-live-')) {
          override(service.id).incident = {
            ...saved.overrides[service.id]?.incident,
            acknowledgedAt: inc.acknowledgedAt ?? clock(),
            resolvedAt: clock(),
            // A manual resolve means the service is healthy again; a resolved
            // incident must never leave the service reporting Degraded.
            status: 'operational',
          }
        } else if (service.isCustom) {
          throw new Error('Incident not found.')
        } else {
          // Recorded history incidents are already resolved by definition.
          throw new Error('Incident not found.')
        }
        log('resolved', `Incident "${inc.title}" resolved`, { serviceId: service.id, serviceName: service.name })
        persist()
        return incidentsFor(service, dataset(service)).find((i) => i.id === id)
      }
      throw new Error('Incident not found.')
    },

    history({ serviceId, status, from, to, page = 1, pageSize = 25 } = {}) {
      const cutoff = clock()
      const rows = []
      for (const service of definitions()) {
        if (saved.overrides[service.id]?.deleted) continue
        if (serviceId && service.id !== serviceId) continue
        if (service.statusOverride === 'paused' && !serviceId) continue
        for (const check of dataset(service).checks) {
          if (check.timestamp > cutoff) continue
          if (from && check.timestamp < from) continue
          if (to && check.timestamp > to) continue
          if (status && check.status !== status) continue
          rows.push({
            ...check,
            status: check.status === 'up' ? 'up' : check.status,
            serviceName: service.name,
            environment: service.environment,
            method: service.method,
          })
        }
      }
      rows.sort((a, b) => b.timestamp - a.timestamp)
      const pages = Math.max(1, Math.ceil(rows.length / pageSize))
      const current = Math.min(Math.max(1, page), pages)
      return { rows: rows.slice((current - 1) * pageSize, current * pageSize), total: rows.length, page: current, pageSize, pages }
    },

    metrics({ hours = 24 } = {}) {
      const cutoff = clock()
      const services = this.listServices()
      const incidents = this.listIncidents()
      const counts = { operational: 0, degraded: 0, down: 0, paused: 0, unknown: 0 }
      for (const s of services) counts[s.status] = (counts[s.status] ?? 0) + 1
      const active = incidents.filter((i) => i.status !== 'resolved')
      const monitored = services.filter((s) => s.status !== 'paused')
      const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
      const avgResponseTimeMs = mean(
        monitored.filter((s) => s.avgResponseTimeMs !== null).map((s) => s.avgResponseTimeMs),
      )

      const step = hours <= 24 ? HOUR : hours <= 168 ? 6 * HOUR : DAY
      const buckets = Math.round((hours * HOUR) / step)
      const start = Math.floor(cutoff / step) * step - buckets * step
      const resp = Array.from({ length: buckets }, () => [])
      const upSum = Array.from({ length: buckets }, () => 0)
      const upN = Array.from({ length: buckets }, () => 0)
      let checksLast24h = 0
      for (const service of definitions()) {
        if (saved.overrides[service.id]?.deleted) continue
        const data = dataset(service)
        if (service.statusOverride === 'paused') continue
        for (const c of data.checks) {
          if (c.timestamp <= cutoff && c.timestamp > cutoff - 24 * HOUR) checksLast24h += 1
        }
        for (const c of data.coarse) {
          if (c.timestamp > cutoff) continue
          if (c.timestamp < start) continue
          const idx = Math.min(buckets - 1, Math.floor((c.timestamp - start) / step))
          if (c.responseTimeMs !== null) resp[idx].push(c.responseTimeMs)
          upSum[idx] += STATUS_WEIGHT[c.status]
          upN[idx] += 1
        }
      }

      const uptimeFinal = Array.from({ length: 30 }, (_, i) => ({
        t: Math.floor(cutoff / DAY) * DAY - (29 - i) * DAY,
        sum: 0,
        n: 0,
      }))
      for (const service of definitions()) {
        if (service.statusOverride === 'paused' || saved.overrides[service.id]?.deleted) continue
        for (const c of dataset(service).coarse) {
          if (c.timestamp > cutoff) continue
          const age = Math.floor((cutoff - c.timestamp) / DAY)
          if (age < 0 || age >= 30) continue
          const b = uptimeFinal[29 - age]
          b.sum += STATUS_WEIGHT[c.status]
          b.n += 1
        }
      }

      const health = counts.down > 0 || active.some((i) => i.severity === 'critical')
        ? 'critical'
        : counts.degraded > 0 || active.length > 0
          ? 'degraded'
          : 'operational'

      return {
        health,
        counts,
        total: services.length,
        // Monitored = everything that is not paused. This is the only valid
        // denominator for "operational N/M" and for coverage percentages.
        monitored: services.length - counts.paused,
        operational: counts.operational,
        degraded: counts.degraded,
        down: counts.down,
        paused: counts.paused,
        unknown: counts.unknown,
        activeIncidents: active.length,
        uptime: uptimeAcross(definitions(), cutoff - 30 * DAY),
        avgResponseTimeMs: avgResponseTimeMs === null ? null : Math.round(avgResponseTimeMs),
        checksLast24h,
        services,
        responseSeries: resp
          .map((values, i) => {
            if (!values.length) return null
            const sorted = values.slice().sort((a, b) => a - b)
            return {
              t: start + i * step,
              avg: Math.round(mean(sorted)),
              p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
            }
          })
          .filter(Boolean),
        uptimeSeries: uptimeFinal.map((b) => ({ t: b.t, uptime: b.n ? (b.sum / b.n) * 100 : null })),
        recentIncidents: [...active, ...incidents.filter((i) => i.status === 'resolved')].slice(0, 6),
        events: this.getEvents(8),
      }
    },

    getEvents(limit = 50) {
      const events = activity.map((a) => ({ ...a }))
      for (const service of definitions()) {
        if (saved.overrides[service.id]?.deleted) continue
        // Paused services are not monitored, so they contribute no events.
        if (service.statusOverride === 'paused') continue
        const data = dataset(service)
        const incs = incidentsFor(service, data)
        for (const inc of incs) {
          const isLive = data.live && inc.id === data.live.incident.id
          if (isLive) {
            events.push({
              id: `ev-det-${inc.id}`,
              at: inc.startedAt,
              type: 'detected',
              severity: inc.severity,
              message: `${inc.serviceName} ${inc.severity === 'critical' ? 'unreachable' : 'degraded'} — "${inc.title}"`,
              serviceId: service.id,
              serviceName: inc.serviceName,
            })
            if (inc.acknowledgedAt && inc.status !== 'active') {
              events.push({
                id: `ev-ack-${inc.id}`,
                at: inc.acknowledgedAt,
                type: 'acknowledged',
                severity: 'info',
                message: `Incident "${inc.title}" acknowledged`,
                serviceId: service.id,
                serviceName: inc.serviceName,
              })
            }
            continue
          }
          events.push(
            {
              id: `ev-rec-${inc.id}`,
              at: inc.resolvedAt,
              type: 'recovered',
              severity: inc.severity,
              message: `${inc.serviceName} recovered — "${inc.title}"`,
              serviceId: service.id,
              serviceName: inc.serviceName,
            },
            {
              id: `ev-res-${inc.id}`,
              at: inc.resolvedAt,
              type: 'resolved',
              severity: 'info',
              message: `Incident "${inc.title}" resolved`,
              serviceId: service.id,
              serviceName: inc.serviceName,
            },
          )
        }
      }
      return events
        // Older than a day reads as "history" on the Overview; the full log is
        // available through the incidents table.
        .filter((e) => e.at <= clock() && e.at > clock() - 24 * HOUR)
        .sort((a, b) => b.at - a.at)
        .slice(0, limit)
    },

    environments() {
      const services = this.listServices()
      const active = this.listIncidents().filter((i) => i.status !== 'resolved')
      const defs = definitions()
      return ENVIRONMENTS.map((environment) => {
        const list = services.filter((s) => s.environment === environment)
        const health = list.some((s) => s.status === 'down')
          ? 'critical'
          : list.some((s) => s.status === 'degraded')
            ? 'degraded'
            : list.some((s) => s.status === 'operational')
              ? 'operational'
              : 'unknown'
        return {
          environment,
          services: list,
          health,
          activeIncidents: active.filter((i) => i.environment === environment).length,
          uptime: uptimeAcross(
            defs.filter((s) => s.environment === environment),
            clock() - 30 * DAY,
          ),
        }
      })
    },


    // ── personal bug log ───────────────────────────────────────────────────
    listBugs(query = {}) {
      let list = [...bugs]
      const text = query.search?.trim().toLowerCase()
      if (text) {
        list = list.filter((b) =>
          [b.project, b.title, b.description, ...(b.notes ?? []).map((n) => n.body)]
            .some((v) => String(v).toLowerCase().includes(text)),
        )
      }
      if (query.status) list = list.filter((b) => b.status === query.status)
      if (query.project) list = list.filter((b) => b.project === query.project)
      if (query.sort) {
        const getters = {
          project: (b) => b.project.toLowerCase(),
          title: (b) => b.title.toLowerCase(),
          status: (b) => b.status,
          createdAt: (b) => b.createdAt,
          updatedAt: (b) => b.updatedAt,
        }
        const get = getters[query.sort] ?? getters.updatedAt
        const dir = query.order === 'desc' ? -1 : 1
        list.sort((a, b) => (get(a) > get(b) ? dir : get(a) < get(b) ? -dir : 0))
      } else {
        list.sort((a, b) => b.updatedAt - a.updatedAt)
      }
      return list.map(toPublicBug)
    },

    getBug(id) {
      const bug = bugs.find((b) => b.id === id)
      return bug ? toPublicBug(bug) : null
    },

    createBug(input) {
      const { valid, errors, value } = validateBug(input)
      if (!valid) return { errors }
      const now = clock()
      const bug = {
        id: `bug-${crypto.randomUUID?.() ?? `${now.toString(36)}-${Math.floor(performance.now())}`}`,
        ...value,
        createdAt: now,
        updatedAt: now,
        notes: [],
      }
      bugs.unshift(bug)
      persistBugs()
      log('created', `Bug logged for ${bug.project}: ${bug.title}`, { bugId: bug.id, project: bug.project })
      return { bug: toPublicBug(bug) }
    },

    updateBug(id, input) {
      const bug = bugs.find((b) => b.id === id)
      if (!bug) return null
      const { valid, errors, value } = validateBug(input)
      if (!valid) return { errors }
      Object.assign(bug, value, { updatedAt: clock() })
      persistBugs()
      log('updated', `Bug updated: ${bug.title}`, { bugId: bug.id, project: bug.project })
      return { bug: toPublicBug(bug) }
    },

    setBugStatus(id, status) {
      const bug = bugs.find((b) => b.id === id)
      if (!bug) return null
      const { valid, value } = validateBug({ ...bug, status })
      if (!valid) return null
      bug.status = value.status
      bug.updatedAt = clock()
      persistBugs()
      log('updated', `Bug ${bug.status}: ${bug.title}`, { bugId: bug.id, project: bug.project })
      return toPublicBug(bug)
    },

    addBugNote(id, input) {
      const bug = bugs.find((b) => b.id === id)
      if (!bug) return null
      const { valid, errors, value } = validateBugNote(input)
      if (!valid) return { errors }
      const note = {
        id: `note-${crypto.randomUUID?.() ?? `${clock().toString(36)}-${Math.floor(performance.now())}`}`,
        body: value.body,
        createdAt: clock(),
      }
      bug.notes.push(note)
      bug.updatedAt = note.createdAt
      persistBugs()
      log('updated', `Note added to bug: ${bug.title}`, { bugId: bug.id, project: bug.project })
      return { bug: toPublicBug(bug) }
    },

    deleteBug(id) {
      const index = bugs.findIndex((b) => b.id === id)
      if (index === -1) return false
      const [removed] = bugs.splice(index, 1)
      persistBugs()
      log('deleted', `Bug deleted: ${removed.title}`, { bugId: id, project: removed.project })
      return true
    },


    resetDemo() {
      for (const key of Object.values(KEYS)) {
        try {
          store.removeItem(key)
        } catch {
          /* ignore */
        }
      }
    },

    /** Exposed for tests: the pinned anchor (ms). */
    get anchor() {
      return meta.anchor
    },
  }

  return workspace
}

export { STATUS_WEIGHT }
