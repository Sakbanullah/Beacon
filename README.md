# Beacon

Beacon is a centralized monitoring dashboard and bug log, built ahead of time for the projects I am going to deploy — TryoutSim, AgroLedger, Raccoon Coffee, Portfolio Canvas, Career-OPS, Gawe, and anything after them. Nothing is deployed yet; the idea is to have the monitoring and bug-tracking home ready before the first service goes live, so every project lands in one place from day one.

## Why I built it

I have several projects in the works and plan to deploy them together, side by side. From past experience, two things go wrong once a project is live:

1. **I forget unresolved bugs.** A bug shows up while I am working, I note it mentally, and days later it is gone. There is no single record of what is still broken, in which project, and what I already tried.
2. **There is no single view of all deployments.** Each project has its own logs and its own idea of "is it up?". Checking them one by one is slow, and a failing service can stay degraded for hours before I notice.

So I built the monitoring home first. Beacon is a single dashboard that will watch every project I deploy at the same time, plus a bug log that keeps every unfinished issue visible until it is resolved. It is built for my own workflow — realistic, dense, and fast — not as a generic admin template.

## What it does

- **Overview** — live health across all monitored services: KPI band, response-time and uptime charts, active incidents, open findings, and the services that need attention right now.
- **Services** — register HTTP/HTTPS/TCP/ping/keyword endpoints with interval, timeout, expected status, tags, and environment. Table and card views, search, filters, sorting, pause/resume, edit, delete.
- **Service detail** — response-time history, 30-day availability strip, recent checks, open incidents, and monitoring configuration for one endpoint.
- **Incidents** — recorded outages and degradations with severity, timeline, acknowledge and resolve actions.
- **Findings** — the personal bug log. Every bug across every project, with project, severity, status (`open`, `in_progress`, `resolved`), search, filters, and per-bug notes.
- **History** — individual health checks across all services, filterable by service, status, and time range.
- **Environments** — services grouped by `production`, `staging`, and `development` with rolled-up health.
- **Settings** — theme (light/dark/system), table density, clock and timestamp format, default dashboard range, default services layout, history page size, sparklines, and response metrics. Preferences persist in the browser.
- **Agent bug reporting** — other projects (and their coding agents) can report confirmed bugs and update bug status through an authenticated agent API or the local inbox CLI.

The dashboard, incident flow, and bug log are fully built and ready. The monitoring backend (service checks, incident generation, status derivation) is the next piece to finish before the first real service is added.

## Tech stack

**Frontend** (`frontend/`)
- React 19 + Vite, JavaScript only (no TypeScript)
- React Router (data router), TanStack Query
- Tailwind CSS v3 with CSS-variable design tokens (light + dark)
- Recharts for charts, Lucide React for icons

**Backend** (`backend/`)
- Node.js HTTP server and a Cloudflare Worker entry point sharing the same API runtime
- Supabase (PostgreSQL) for persistence, accessed directly over `pg` (and Hyperdrive on Workers)
- Owner-only session auth with CSRF protection and rate limiting

**Planned deployment**
- Single Cloudflare Worker: serves the built frontend as static assets and routes `/api/*` to the Worker API (`wrangler.jsonc`). Not deployed yet.

## Project structure

```
frontend/          React app (Vite) — canonical source in frontend/src
backend/           API runtime, routes, auth, migrations, tests
  worker/          Cloudflare Worker entry point
  lib/             shared request pipeline, db, supabase, validation
  routes/          auth, bugs, agent bug intake
  migrations/      SQL migrations
src/               untracked mirror of frontend/src used by source-inspection tests
wrangler.jsonc     Cloudflare Worker + assets + Hyperdrive configuration
package.json       root build/deploy scripts
```

## Getting started

Requirements: Node.js 20+, npm, and a Supabase project (Postgres) for the backend.

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure the root .env (see "Configuration")

# 3. Run the backend API locally (defaults to http://127.0.0.1:8081)
npm --prefix backend run dev

# 4. Run the frontend dev server (proxies /api to the local backend)
npm --prefix frontend run dev
```

The frontend dev server also exposes the agent bug inbox bridge at `/api/bugs/inbox` for local development.

### Useful scripts

| Location | Command | Purpose |
|---|---|---|
| root | `npm run build` | Install backend/frontend deps and build the frontend |
| root | `npm run dev:worker` | Run the Cloudflare Worker locally |
| root | `npm run deploy:worker` | Deploy the Worker |
| `frontend/` | `npm run dev` | Vite dev server |
| `frontend/` | `npm run build` | Production build to `frontend/dist` |
| `frontend/` | `npm run lint` | Oxlint |
| `frontend/` | `npm test` | Node test runner over `frontend/tests` |
| `backend/` | `npm test` | Backend tests |
| `backend/` | `npm run migrate` | Apply SQL migrations |
| `backend/` | `npm run agent:create` | Create an agent token for reporting and status updates |

## Configuration

Secrets and configuration live in the repository-root `.env` for local development and in Worker secrets for deployment. The Worker expects:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `BEACON_OWNER_EMAIL`
- `BEACON_ALLOWED_ORIGINS`

On the frontend, `VITE_API_BASE_URL` selects the API base (defaults to `/api`).

## Deployment

Nothing is deployed yet — this section describes how Beacon is meant to be deployed when the first project goes live.

Beacon is set up to deploy as a single Cloudflare Worker (`wrangler.jsonc`):

- Static assets: `frontend/dist` (SPA fallback to `index.html`)
- API: `/api/*` handled by `backend/worker/entry.mjs`
- Database: Supabase Postgres through the `HYPERDRIVE` binding

Build first with `npm run build`, then deploy with `npm run deploy:worker` (or `npm run deploy:first` with `.prod.secrets` for the initial deploy).

## Testing

- Frontend: `npm --prefix frontend test` (pure modules: services, adapters, filters, validation, query client, auth security)
- Backend: `npm --prefix backend test` (auth lifecycle, CSRF, rate limiting, bug repository, migrations, worker harness)

## Reporting and resolving bugs from another project

Create a token per agent, restricted to its projects:

```bash
npm --prefix backend run agent:create -- --create gawe-agent --projects Gawe
```

Put `BEACON_AGENT_KEY` in the repository-root `.env` (or pass `--key`), and set `BEACON_API_URL` if the API is not at `http://127.0.0.1:8081/api`. In production point it at `https://beacon.okta45168.workers.dev/api`.

Report a confirmed bug:

```bash
node D:\Beacon\frontend\scripts\agent-bug.mjs \
  --project "Gawe" \
  --title "Login returns 500" \
  --description "Steps: ... Expected: ... Actual: ... Error: ..." \
  --severity high
```

Mark it resolved (or reopen / set in progress) once fixed:

```bash
node D:\Beacon\frontend\scripts\agent-bug.mjs --id <bug-uuid> --status resolved
```

List the bugs the token can see (default: newest first, scoped to `allowed_projects`):

```bash
node D:\Beacon\frontend\scripts\agent-bug.mjs --list
node D:\Beacon\frontend\scripts\agent-bug.mjs --list --status open --project "Gawe"
node D:\Beacon\frontend\scripts\agent-bug.mjs --list --search login --json
```

The same operations are available over HTTP with header `X-Beacon-Agent-Key`:

- `GET /api/agent/bugs?status=&project=&severity=&search=&sort=&order=` → `200 [bug]` (only the agent's projects)
- `POST /api/agent/bugs` — `{ project, title, description?, severity? }` → `201 { bug }`
- `PATCH /api/agent/bugs/:id/status` — `{ status: 'open'|'in_progress'|'resolved' }` → `200 <bug>`

Requesting `?project=` outside `allowed_projects` returns `403 forbidden`.

Rules:
- Report a bug only after it is confirmed (reproduced, or a concrete error in logs/tests/build). No guesses.
- `--project` is the project you are working on (e.g. `Gawe`, `TryoutSim`, or a custom name). Must be in the agent's `allowed_projects`.
- `--title`: 3–100 characters, what is broken.
- `--description`: steps to reproduce, expected, actual, exact error text (optional but strongly preferred).
- `--severity`: `critical`, `high`, `medium` (default) or `low`.
- `--id`: UUID of the bug returned when reporting. Status updates are checked against the same `allowed_projects`.
- Only set `--status resolved` after the fix is verified; the change is recorded in the activity log with the agent name.
- One call per bug. Do not report the same bug twice.

For local dev without a token, `frontend/scripts/report-bug.mjs` still queues new bug reports in `frontend/.beacon/inbox/`; the Vite dev server imports them within ~5 seconds. That inbox is report-only and cannot change status.

## Repository notes

- `frontend/src/` is the canonical frontend source used by the Vite build. `src/` is an untracked mirror read by the source-inspection tests in `frontend/tests/`; when changing frontend source, update both trees so build and tests stay in sync.
- The app's data layer goes through feature hooks → services → the HTTP adapter (`frontend/src/services/adapters/httpAdapter.js`). Pages never call the API or storage directly.
