/**
 * Beacon security audit and hardening notes — local-only.
 * Not committed per AGENTS.md.
 */

## Architecture decisions

- Owner sessions are stored in Supabase/Postgres (`public.beacon_sessions`) as SHA-256 hashes; opaque token never stored plaintext.
- CSRF token is also stored as a hash and compared using timing-safe equality.
- Agent credentials are per-agent hashed bearer tokens bound to allowed projects (`public.agent_credentials`), not a shared key.
- Rate limits are shared through `public.rate_limit_counters` using fixed windows.
- Dev inbox bridge is DEV-only and rejects non-local `Host`/`Origin`.

## Security headers

Backend sends `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Cache-Control`, and `X-Request-Id`. HSTS/CSP should be applied at the production reverse proxy unless we add nonces for the inline theme script.

## Migration

`backend/migrations/002_security.up.sql` creates security tables and default-deny RLS policies. It must be applied before starting the hardened backend. Use `npm run migrate:security` with root `.env`.

## Credential management

Create an agent:
```
npm run agent:create -- Gawe --projects Gawe
```
Revoke:
```
npm run agent:revoke -- <agent-uuid>
```

## Residual risks

- `BEACON_SESSION_SECRET` was removed from runtime config; DB-backed opaque session tokens do not require signing.
- All PostgreSQL clients use certificate verification; use the correct Supabase direct/pooler hostname instead of disabling TLS checks.
- `X-Forwarded-For` is trusted only when the peer IP is listed in `BEACON_TRUSTED_PROXIES`; otherwise the socket IP is used.
- Frontend HTTP adapter now reads the backend `{ error: { message } }` envelope.
- `BEACON_SESSION_SECRET` and shared `BEACON_AGENT_KEY` are no longer runtime dependencies; per-agent hashed tokens are used instead.
