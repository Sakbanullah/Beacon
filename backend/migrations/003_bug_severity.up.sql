-- Beacon findings: real severity column.
-- Migration 003 (up)

-- Findings never had a stored severity; the UI derived one from status.
-- Existing rows keep that derived value (open -> high, in_progress -> medium,
-- resolved -> low) so nothing changes visually until the owner reclassifies.
alter table public.bugs
  add column if not exists severity text;

update public.bugs
   set severity = case status
     when 'open' then 'high'
     when 'in_progress' then 'medium'
     else 'low'
   end
 where severity is null;

alter table public.bugs
  alter column severity set default 'medium',
  alter column severity set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'bugs_severity_check' and conrelid = 'public.bugs'::regclass
  ) then
    alter table public.bugs
      add constraint bugs_severity_check
      check (severity in ('critical', 'high', 'medium', 'low'));
  end if;
end $$;

create index if not exists bugs_severity_idx on public.bugs(severity);
