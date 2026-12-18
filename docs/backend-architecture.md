# Beacon Backend Architecture

## Runtime stack

The implemented backend is Node.js (`node:http`) with:

- `@supabase/supabase-js` for Supabase Auth sign-in only.
- `pg` for all persistent application data.
- Cookie sessions with SHA-256-hashed tokens in PostgreSQL.
- Shared rate-limit counters in PostgreSQL.

## Persistent database

Supabase Cloud is the only persistent database. `SUPABASE_DB_URL` is the single PostgreSQL connection string used by:

- bug CRUD,
- bug notes,
- activity logs,
- owner sessions,
- CSRF hashes,
- agent credential verification and revocation,
- rate limiting,
- database audit scripts.

TLS is mandatory. `backend/lib/pgSsl.js` reads the CA certificate from `SUPABASE_DB_CA_CERT_PATH` and always returns `{ ca, rejectUnauthorized: true }`. Relative CA paths resolve from the repository root. There is no local PostgreSQL fallback.

## API endpoint → handler → table map

| Endpoint | Handler | Database operation | Tables |
|---|---|---|---|
| `POST /api/auth/login` | `routes/auth.js` | Supabase Auth password verification; insert hashed session | `public.beacon_sessions` |
| `GET /api/auth/me` | `routes/auth.js`, `middleware/auth.js` | read/validate hashed session, update `last_seen_at` | `public.beacon_sessions` |
| `POST /api/auth/logout` | `routes/auth.js` | revoke hashed session | `public.beacon_sessions` |
| `GET /api/bugs` | `routes/bugs.js`, `lib/bugRepository.js` | select bugs with notes, filters, sorting | `public.bugs`, `public.bug_notes` |
| `GET /api/bugs/:id` | same | select bug with notes | `public.bugs`, `public.bug_notes` |
| `POST /api/bugs` | same | insert bug, append activity | `public.bugs`, `public.activity_log` |
| `PUT /api/bugs/:id` | same | update bug, append activity | `public.bugs`, `public.activity_log` |
| `PATCH /api/bugs/:id/status` | same | update status, append activity | `public.bugs`, `public.activity_log` |
| `POST /api/bugs/:id/notes` | same | insert note, touch bug, append activity | `public.bug_notes`, `public.bugs`, `public.activity_log` |
| `DELETE /api/bugs/:id` | same | delete bug, cascade notes, append activity | `public.bugs`, `public.bug_notes`, `public.activity_log` |
| `POST /api/agent/bugs` | `routes/agentBugs.js` | hash key, lookup active agent, insert bug, append activity | `public.agent_credentials`, `public.bugs`, `public.activity_log` |
| All login/agent requests | `server.js`, `lib/rateLimit.js` | upsert shared counter | `public.rate_limit_counters` |

Frontend endpoints under monitoring (services, incidents, history, metrics, environments, events) are not implemented by the backend. The HTTP adapter intentionally returns empty/null structures on 404 for those endpoints so no mock database is used.

## Schema

The production schema consists of:

- `public.bugs` — bug records with constraints matching backend/frontend validation.
- `public.bug_notes` — notes with FK to bugs and `on delete cascade`.
- `public.activity_log` — non-blocking mutation audit records.
- `public.beacon_sessions` — hashed owner session tokens and CSRF hashes.
- `public.agent_credentials` — hashed agent tokens and project allowlists.
- `public.rate_limit_counters` — shared fixed-window counters.
- `public.schema_migrations` — legacy backend migration record.

All application tables have RLS enabled with deny policies for `anon` and `authenticated`. Backend access uses the direct PostgreSQL connection as the database owner, so it is not subject to those client-role policies.

## Migration ownership

Supabase CLI is the only migration manager for production. See `supabase/MIGRATION_WORKFLOW.md`. Do not run backend migration runners against production.
