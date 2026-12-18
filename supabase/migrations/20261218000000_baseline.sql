-- Beacon baseline schema: bugs + notes + audit activity.
-- Already applied to Supabase production by backend migration 001.
-- This file is the CLI baseline and is recorded as applied without re-running it.

create extension if not exists pgcrypto;

create table if not exists bugs (
  id uuid primary key default gen_random_uuid(),
  project text not null check (char_length(project) between 2 and 60),
  title text not null check (char_length(title) between 3 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  source text not null default 'manual' check (source in ('manual', 'agent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bug_notes (
  id uuid primary key default gen_random_uuid(),
  bug_id uuid not null references bugs(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists bugs_status_idx on bugs(status);
create index if not exists bugs_project_idx on bugs(project);
create index if not exists bugs_updated_at_idx on bugs(updated_at desc);
create index if not exists bug_notes_bug_id_idx on bug_notes(bug_id);

create table if not exists activity_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor text not null check (actor in ('owner', 'agent', 'system')),
  action text not null,
  entity text not null,
  entity_id text,
  message text,
  metadata jsonb not null default '{}'::jsonb
);

alter table bugs enable row level security;
alter table bug_notes enable row level security;
alter table activity_log enable row level security;

drop policy if exists "deny anon bugs" on bugs;
create policy "deny anon bugs" on bugs for all to anon using (false) with check (false);
drop policy if exists "deny authenticated bugs" on bugs;
create policy "deny authenticated bugs" on bugs for all to authenticated using (false) with check (false);

drop policy if exists "deny anon bug_notes" on bug_notes;
create policy "deny anon bug_notes" on bug_notes for all to anon using (false) with check (false);
drop policy if exists "deny authenticated bug_notes" on bug_notes;
create policy "deny authenticated bug_notes" on bug_notes for all to authenticated using (false) with check (false);

drop policy if exists "deny anon activity_log" on activity_log;
create policy "deny anon activity_log" on activity_log for all to anon using (false) with check (false);
drop policy if exists "deny authenticated activity_log" on activity_log;
create policy "deny authenticated activity_log" on activity_log for all to authenticated using (false) with check (false);
