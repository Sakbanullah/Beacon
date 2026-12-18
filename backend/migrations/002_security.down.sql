-- Beacon security tables: rollback.
-- Migration 002 (down)

drop policy if exists "deny authenticated rate_limit_counters" on public.rate_limit_counters;
drop policy if exists "deny anon rate_limit_counters" on public.rate_limit_counters;
drop policy if exists "deny authenticated agent_credentials" on public.agent_credentials;
drop policy if exists "deny anon agent_credentials" on public.agent_credentials;
drop policy if exists "deny authenticated beacon_sessions" on public.beacon_sessions;
drop policy if exists "deny anon beacon_sessions" on public.beacon_sessions;

drop table if exists public.rate_limit_counters;
drop table if exists public.agent_credentials;
drop table if exists public.beacon_sessions;
