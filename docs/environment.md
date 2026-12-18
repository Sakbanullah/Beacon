# Beacon configuration template

Copy these names into the single root `.env`. Never commit secret values.

## Backend (required)

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` — server-only Supabase key used for Auth sign-in.
- `SUPABASE_DB_URL` — the only PostgreSQL connection string used by the backend. Use the correct Supabase direct or pooler hostname.
- `SUPABASE_DB_CA_CERT_PATH=./backend/certs/prod-ca-2021.crt` — path to the official Supabase CA certificate. Relative paths resolve from the repository root, not the current working directory.
- `BEACON_OWNER_EMAIL` — Supabase Auth user allowed to sign in.

## Backend (recommended)

- `PORT=8081`
- `NODE_ENV=production`
- `BEACON_ALLOWED_ORIGINS=https://beacon.example` — exact frontend origin(s), comma-separated; no localhost in production.
- `BEACON_TRUSTED_PROXIES=` — comma-separated peer IP(s) of proxies allowed to set `X-Forwarded-For`/`X-Forwarded-Proto`; empty when directly exposed.
- `BEACON_COOKIE_SAME_SITE=None` — use `None` only for cross-site frontend/API; otherwise `Lax`/`Strict`. Accepted values are `None`, `Lax`, `Strict` (case-sensitive); invalid values fall back to `None`.
- `BEACON_COOKIE_DOMAIN=` — empty for host-only cookies.
- `BEACON_COOKIE_SECURE=true` — production always requires `true`.
- `BEACON_SESSION_TTL_MS=604800000`
- `BEACON_BODY_LIMIT=32768`
- `BEACON_HSTS_MAX_AGE=31536000`
- `BEACON_LOGIN_LIMIT=5`
- `BEACON_LOGIN_WINDOW_MS=300000`
- `BEACON_AGENT_LIMIT=20`
- `BEACON_AGENT_WINDOW_MS=60000`

## Frontend build (safe to expose)

- `VITE_DATA_ADAPTER=http` — the HTTP adapter is the only runtime data adapter.
- `VITE_API_BASE_URL=/api` — keep this relative when the SPA and API share an origin. Only loopback values (`localhost`, `127.0.0.1`, `[::1]`) are rewritten to `/api` at build time, because an absolute localhost URL breaks cookies across `localhost`/`127.0.0.1`. Set the deployed HTTPS API origin (for example `https://beacon-api.example.com/api`) for a cross-origin deploy; without it the browser posts `/api/auth/login` to the static host and the host answers 405.
- `VITE_API_PROXY_TARGET=http://127.0.0.1:8081` — optional dev-only Vite proxy target for `/api`; defaults to the local backend.
- `VITE_CSP_CONNECT_SRC` — optional extra `connect-src` entry if the hosting platform injects the document CSP from a template.

Vite reads these prefixed values from the single root `.env` via `frontend/vite.config.js`; only `VITE_*` variables are exposed to the browser bundle.

## Frontend data cache

TanStack Query is configured once in `frontend/src/app/queryClient.js`. Nothing about the cache needs environment configuration.

- Stale times: bugs 15s; metrics, incidents, history and services 30s.
- Garbage collection: 5 minutes after the last observer unmounts.
- Deduplication: concurrent consumers of one query key share a single request.
- Retry: two attempts, and only for network errors or 5xx responses. A 401 is never retried.
- Refetch: not on window focus; reconnect refetches stale data; mutations invalidate their domain keys.
- Auth is excluded: `login`, `logout` and `/api/auth/me` bypass the cache, and every cached query is dropped on logout, session expiry, failed login or a 401.
- No tokens, passwords or session values are written to `localStorage`. Only UI preferences (`beacon.settings`, `beacon.theme`) persist there.

## No local database

PostgreSQL, Docker, and local Supabase services are not required to run the backend. All persistent data is read from Supabase Cloud through `SUPABASE_DB_URL`. Supabase Auth remains the only authentication provider.
