# Beacon deployment runbook

## Topology

The Node backend can run on a developer machine or a container. It requires no local PostgreSQL, Docker database, or local Supabase stack. All persistent data lives in Supabase Cloud.

Required environment variables are documented in `docs/environment.md`. In production, `BEACON_ALLOWED_ORIGINS`, `BEACON_OWNER_EMAIL`, and secure cookies are mandatory.

## Migrations

Supabase CLI is the only migration owner for production.

1. Confirm backup/PITR protection in the Supabase dashboard.
2. Check local and remote migration state:
   ```powershell
   npx supabase migration list --remote=hjryngcjkiazmylctzwr --workdir .
   ```
3. Review new SQL under `supabase/migrations/`. Keep it additive and non-destructive.
4. Apply:
   ```powershell
   npx supabase db push --remote=hjryngcjkiazmylctzwr --workdir . --yes
   ```
5. Verify migration list and actual schema with `supabase/scripts/verify_remote_schema.sql`.
6. Never run `backend/scripts/migrate.js` or `backend/scripts/migrateSecurity.js` against production.

## Migration history

- `20261218000000_baseline.sql` is the baseline of the already-applied backend migration `001_create_bugs.up.sql`. It was marked applied with `supabase migration repair` and was never re-run.
- `20261218170413_security.sql` created sessions, agent credentials, and rate-limit counters.
- `20261219000000_revoke_truncate.sql` removed dangerous `TRUNCATE` grants from Supabase API roles.

## Backend verification

From the repository root:

```powershell
npm test --prefix backend
npx oxlint D:\Beacon\backend
cd frontend; node --test tests/*.test.js tests/*.test.cjs; npm run lint; npm run build
```

The backend verifies Supabase PostgreSQL with TLS:

- `SUPABASE_DB_URL` is required.
- `SUPABASE_DB_CA_CERT_PATH` points to the official CA certificate.
- `rejectUnauthorized` is always `true`.
- Connections are pooled and released after each query; never disable certificate verification to improve latency.

For local development, Vite proxies `/api` to `http://127.0.0.1:8081` by default and forces the browser bundle to use the relative `/api` path. Set `VITE_API_PROXY_TARGET` only when the backend listens elsewhere. In production, serve the SPA and API from one origin or set `VITE_API_BASE_URL` to the API origin and include that exact origin in `BEACON_ALLOWED_ORIGINS`.

## Login troubleshooting

- Network entries named `me`, `metrics`, `incidents`, `bugs`, `inbox`, `login`, or `logout` returning HTML/200 from `localhost:5173` mean Vite is serving the SPA for `/api`. Restart Vite after this change so the `/api` proxy is active.
- A red `login` with `Invalid credentials.` means the Supabase Auth email/password failed. Check `BEACON_OWNER_EMAIL` and the owner password; do not paste keys or passwords into tickets.
- A red `login` with `Too many login attempts.` means the shared rate limit was hit. Increase `BEACON_LOGIN_LIMIT` only when needed, or wait for the configured `BEACON_LOGIN_WINDOW_MS`.
- A red request with `Origin not allowed.` means the frontend origin is missing from `BEACON_ALLOWED_ORIGINS`.
- A red request with `Your session has expired...` means the backend session cookie is missing, revoked, or expired. Sign in again.
- `Invalid or missing CSRF token` on logout is now ignored locally; the UI still clears the session. It usually means the CSRF cookie was from another host or the session had already expired.

## Operational notes

- Agent credentials are managed with `npm run agent:create --prefix backend -- <name> --projects <project>` and revoked with `npm run agent:revoke --prefix backend -- <id>`.
- Do not use migration down files on production. They drop tables and would invalidate all sessions and credentials.
- Do not commit `.env`, certificates, keys, database dumps, backups, logs, or generated test output.
