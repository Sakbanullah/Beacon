-- Read-only Supabase migration/schema audit for Beacon.
-- Safe to run from the Supabase SQL editor or psql. No mutating statements.

select to_regclass('public.schema_migrations') as backend_migration_table;
select to_regclass('supabase_migrations.schema_migrations') as cli_migration_table;

select name, applied_at
from public.schema_migrations
order by name;

select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'bugs', 'bug_notes', 'activity_log',
    'beacon_sessions', 'agent_credentials', 'rate_limit_counters',
    'schema_migrations'
  )
order by table_name;

select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'bugs', 'bug_notes', 'activity_log',
    'beacon_sessions', 'agent_credentials', 'rate_limit_counters'
  )
order by table_name, ordinal_position;

select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace = 'public'::regnamespace
  and conrelid::regclass::text in (
    'bugs', 'bug_notes', 'activity_log',
    'beacon_sessions', 'agent_credentials', 'rate_limit_counters'
  )
order by table_name, conname;

select schemaname, tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'bugs', 'bug_notes', 'activity_log',
    'beacon_sessions', 'agent_credentials', 'rate_limit_counters'
  )
order by tablename, indexname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'bugs', 'bug_notes', 'activity_log',
    'beacon_sessions', 'agent_credentials', 'rate_limit_counters'
  )
order by tablename, policyname;

do $$
declare
  table_name text;
  row_count bigint;
  cli_version text;
  cli_applied_at text;
begin
  for table_name in
    select name
    from (values
      ('bugs'), ('bug_notes'), ('activity_log'),
      ('beacon_sessions'), ('agent_credentials'), ('rate_limit_counters')
    ) as v(name)
  loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format('select count(*) from public.%I', table_name) into row_count;
      raise notice 'row_count public.% = %', table_name, row_count;
    else
      raise notice 'row_count public.% = absent', table_name;
    end if;
  end loop;

  if to_regclass('supabase_migrations.schema_migrations') is not null then
    for cli_version, cli_applied_at in
      execute 'select version::text, applied_at::text from supabase_migrations.schema_migrations order by applied_at'
    loop
      raise notice 'cli_migration version=% applied_at=%', cli_version, cli_applied_at;
    end loop;
  else
    raise notice 'cli_migration_history = absent';
  end if;
end $$;
