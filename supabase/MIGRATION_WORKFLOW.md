# Supabase migration workflow

Beacon uses Supabase CLI as the only migration manager for the production database.

## Applied migrations

- `20261218000000_baseline.sql` — baseline of `001_create_bugs.up.sql`; recorded as applied with `supabase migration repair` and never re-run.
- `20261218170413_security.sql` — creates `public.beacon_sessions`, `public.agent_credentials`, and `public.rate_limit_counters` with indexes and deny-by-default RLS.

## Single owner

Do not run `backend/scripts/migrate.js` or `backend/scripts/migrateSecurity.js` against Supabase production. Those runners use `public.schema_migrations` and can create a second, conflicting history. `backend/migrations/*.sql` are retained as the source of the original SQL only.

## Apply a future migration

1. Create the file under `supabase/migrations/` with `npx supabase migration new <name> --workdir .`.
2. Review the SQL and keep it additive and non-destructive.
3. Check the remote state:

```powershell
npx supabase migration list --remote=hjryngcjkiazmylctzwr --workdir .
```

4. Apply only after a database snapshot/backup is confirmed:

```powershell
npx supabase db push --remote=hjryngcjkiazmylctzwr --workdir . --yes
```

5. Verify actual schema and migration list after push; do not trust exit code alone:

```powershell
npx supabase migration list --remote=hjryngcjkiazmylctzwr --workdir .
```

Then run the read-only SQL audit from `supabase/scripts/verify_remote_schema.sql`.

## Local development

No PostgreSQL, Docker database, or local Supabase stack is required to run the backend. The backend reads all persistent state from Supabase Cloud via `SUPABASE_DB_URL`. Supabase Auth still uses `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
