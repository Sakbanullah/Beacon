-- Beacon findings: rollback severity column.
-- Migration 003 (down)

drop index if exists public.bugs_severity_idx;

alter table public.bugs drop constraint if exists bugs_severity_check;
alter table public.bugs drop column if exists severity;
