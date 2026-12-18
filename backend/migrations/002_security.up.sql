-- Beacon security tables: hashed sessions, agent credentials, shared rate limits.
-- Migration 002 (up)

create extension if not exists pgcrypto;

-- Owner sessions. Token is stored as SHA-256 hash only.
create table if not exists public.beacon_sessions (
  token_hash text primary key,
  csrf_hash text not null,
  email text not null,
  source text not null default 'owner',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index if not exists beacon_sessions_expires_idx on public.beacon_sessions(expires_at);
create index if not exists beacon_sessions_revoked_idx on public.beacon_sessions(revoked_at) where revoked_at is null;

-- Agent credentials. Secret is stored as SHA-256 hash only.
create table if not exists public.agent_credentials (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  token_hash text not null unique,
  allowed_projects text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists agent_credentials_active_idx on public.agent_credentials(active) where active = true;

-- Shared rate-limit counters for multi-instance fairness.
create table if not exists public.rate_limit_counters (
  bucket_key text not null,
  window_started_at timestamptz not null,
  hits integer not null default 0,
  primary key (bucket_key, window_started_at)
);
create index if not exists rate_limit_counters_window_idx on public.rate_limit_counters(window_started_at);

-- Default deny for anon/authenticated Supabase clients.
alter table public.beacon_sessions enable row level security;
alter table public.agent_credentials enable row level security;
alter table public.rate_limit_counters enable row level security;

drop policy if exists "deny anon beacon_sessions" on public.beacon_sessions;
create policy "deny anon beacon_sessions" on public.beacon_sessions for all to anon using (false) with check (false);
drop policy if exists "deny authenticated beacon_sessions" on public.beacon_sessions;
create policy "deny authenticated beacon_sessions" on public.beacon_sessions for all to authenticated using (false) with check (false);

drop policy if exists "deny anon agent_credentials" on public.agent_credentials;
create policy "deny anon agent_credentials" on public.agent_credentials for all to anon using (false) with check (false);
drop policy if exists "deny authenticated agent_credentials" on public.agent_credentials;
create policy "deny authenticated agent_credentials" on public.agent_credentials for all to authenticated using (false) with check (false);

drop policy if exists "deny anon rate_limit_counters" on public.rate_limit_counters;
create policy "deny anon rate_limit_counters" on public.rate_limit_counters for all to anon using (false) with check (false);
drop policy if exists "deny authenticated rate_limit_counters" on public.rate_limit_counters;
create policy "deny authenticated rate_limit_counters" on public.rate_limit_counters for all to authenticated using (false) with check (false);
