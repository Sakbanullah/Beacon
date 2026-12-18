-- Remove dangerous API-role privileges from Beacon tables.
-- Does not drop objects or delete data.

do $$
declare
  table_name text;
  api_role text;
begin
  for table_name in
    select unnest(array[
      'bugs', 'bug_notes', 'activity_log',
      'beacon_sessions', 'agent_credentials', 'rate_limit_counters'
    ])
  loop
    for api_role in select unnest(array['anon', 'authenticated', 'service_role'])
    loop
      execute format('revoke truncate on public.%I from %I', table_name, api_role);
    end loop;
  end loop;
end $$;
