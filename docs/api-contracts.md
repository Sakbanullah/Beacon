# Beacon API Contracts (v1 proposal)

> Status: **PROPOSED** — design artifact for the Go backend, not yet implemented.
> Frontend/backend separation, shared contracts. No code should couple to DB schema.

## Conventions
- Transport: HTTPS REST, JSON (`application/json; charset=utf-8`).
- Field names: `camelCase`.
- Timestamps: ISO-8601 UTC with `Z` (e.g. `2026-12-11T09:00:00Z`).
- IDs: opaque strings (UUID v4). Clients must not parse them.
- Pagination: `?page=1&pageSize=25` (max 100) → `{ items, page, pageSize, total, pages }`.
- Errors: `{ "error": { "code": "validation_failed", "message": "...", "fieldErrors": { "title": "..." }, "requestId": "..." } }`.
- Error codes: `validation_failed` (422), `not_found` (404), `unauthenticated` (401), `forbidden` (403), `conflict` (409), `rate_limited` (429), `internal` (500).
- Request tracing: client sends `X-Request-Id` (optional); server echoes it in responses.

## Authentication (CONFIRMED: C4 / C5)

### Browser (single owner)
- Password login only. `POST /api/auth/login { "password": "..." }`.
  - Success: `200` + `Set-Cookie: beacon_session=<opaque>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=...`, response body `{ csrfToken }` and a readable `beacon_csrf` cookie for double-submit.
  - Failure: `401 { error.code: "unauthenticated" }` after constant-time argon2id verify.
  - Rate limited: e.g. 5 failures/IP/5 min → `429`.
- `GET /api/auth/me` → `200 { authenticated: true, csrfToken?, expiresAt }` or `401`.
- `POST /api/auth/logout` → deletes session, clears cookies, `204`.
- Every state-changing request requires header `X-CSRF-Token` matching session CSRF; mismatch/missing → `403`.
- No registration, no roles, no user management.

### Agents
- `Authorization: Bearer bcn_<random>` on `POST /api/agent/findings` only.
- Token stored as SHA-256 hash in `agent_tokens`. Scoped to one `projectId`, permission `findings:create`.
- `401` for invalid/revoked; `403` for wrong scope.

## Entities

### Project
```json
{
  "id": "uuid", "name": "AgroLedger", "slug": "agroledger",
  "description": "...", "stack": ["go","postgres"], "repoUrl": "https://...",
  "deployState": "deployed|notDeployed|paused", "archivedAt": null,
  "createdAt": "...", "updatedAt": "...",
  "monitoring": { "services": 2, "down": 0, "degraded": 1 },
  "findings": { "open": 4, "critical": 1, "high": 1, "medium": 1, "low": 1 }
}
```
Request body for create/update: `name*`, `slug?` (generated), `description?`, `stack?`, `repoUrl?`, `deployState?`.
Validation: name 2–80; slug lowercase alnum/hyphen unique; repoUrl https URL or null.

### Service (monitored endpoint — existing contract + `projectId`)
`id, projectId*, name*, slug, description?, url*, environment: 'production'|'staging'|'development', method*, intervalSeconds*, timeoutMs*, expectedStatus|null, tags[], status (derived), lastCheckedAt, currentResponseTimeMs, avgResponseTimeMs, uptime30d, createdAt`.

### Finding
```json
{
  "id": "uuid", "projectId": "uuid", "serviceId": null, "incidentId": null,
  "title": "...", "description": "...", "reproduction": null, "area": null,
  "category": "bug|security|performance|uiux|techDebt|improvement|infrastructure",
  "severity": "critical|high|medium|low",
  "priority": "p0|p1|p2|p3",
  "status": "open|acknowledged|inProgress|resolved|wontfix",
  "source": "manual|agent", "labels": [], "archivedAt": null,
  "createdAt": "...", "updatedAt": "...", "resolvedAt": null,
  "timeline": [{ "at": "...", "type": "created|statusChanged|commented", "from": null, "to": "open", "message": "..." }]
}
```
List filters: `projectId`, `category`, `severity`, `status`, `priority`, `serviceId`, `q` (title/description search), `sort` (`createdAt|updatedAt|severity|priority`), `order`.
Status transitions allowed: open→acknowledged, acknowledged→inProgress, any of the three→resolved|wontfix, resolved→open (reopen). Enforced server-side.

### Incident, Check, Environment, Activity, Dashboard
Existing monitoring contract from the frontend `services/*.js` (history pagination, incident ack/resolve). `Activity`: `{ id, at, projectId, projectName, entity: 'project'|'service'|'incident'|'finding', entityId, type, severity, message }`.
`Dashboard`: `GET /api/dashboard?range=24h|7d|30d` → `{ monitoring: {...}, findings: {...}, attention: [...], activity: [...] }`.

## Endpoints summary
```
POST   /api/auth/login | logout        GET /api/auth/me
GET/POST   /api/projects               GET/PATCH/DELETE /api/projects/:id
GET/POST   /api/services               GET/PUT/DELETE   /api/services/:id
POST       /api/services/:id/pause | resume
GET        /api/incidents              GET /api/incidents/:id
POST       /api/incidents/:id/acknowledge | resolve
GET        /api/history
GET        /api/environments
GET/POST   /api/findings               GET/PATCH/DELETE /api/findings/:id
POST       /api/findings/:id/transitions   { to: "status" }
GET        /api/activity
GET        /api/dashboard
POST       /api/agent/findings        (agent bearer token)
POST       /api/agents/tokens (owner)  DELETE /api/agents/tokens/:id   (rotation / revocation)
```

## Frontend mapping
`src/services/*Service.js` call the adapter; `httpAdapter.js` maps these endpoints. No page changes required when enabling HTTP.
