# Beacon Deployment Architecture

> Current implementation. The earlier Go/prober proposal was not implemented.

| Component | Location | Notes |
|---|---|---|
| Frontend (`frontend/`) | static hosting | Vite build; `VITE_API_BASE_URL` set at build/runtime. |
| API (`backend/`) | Node.js process/container | `server.js` listens on `PORT`; no local database required. |
| Auth | Supabase Auth | Owner password login via `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. |
| Database | Supabase Cloud PostgreSQL | All persistent data via `SUPABASE_DB_URL` and official CA certificate. |
| Migrations | Supabase CLI | `supabase/migrations/`; CLI is the single migration history owner. |

Operational concerns:
- CORS: allowlist the exact frontend origin in `BEACON_ALLOWED_ORIGINS`; production rejects localhost and non-HTTPS origins.
- Cookies: `HttpOnly` session cookie, readable CSRF cookie, `Secure` by default, `SameSite` configurable.
- TLS: PostgreSQL client always verifies the certificate with `rejectUnauthorized: true` and the configured Supabase CA.
- Rate limiting: stored in `public.rate_limit_counters` so all backend instances share limits.
- PostgreSQL connections: the backend uses a small pooled client so TLS handshakes are reused between requests.
- Frontend data cache: TanStack Query with staleTime 15s for bugs and 30s for metrics, incidents, history and services; mutations invalidate their domain keys, while auth (`/api/auth/*`) is never cached and the whole cache is cleared on logout or a 401.
- Secrets: `.env` is local-only and ignored. Certificates, passwords, and keys must never be committed.
- Patching/migrations: use Supabase snapshots/PITR and the documented CLI migration workflow; never use `db reset` on production.

Target arrangement:
```
Browser ─► static SPA ──fetch /api─► Node Beacon API ──PostgreSQL/TLS─► Supabase Cloud
                                      └──Auth API──────► Supabase Auth
```
