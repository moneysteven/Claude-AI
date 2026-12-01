-- 20261201001000_realtime.sql
-- Live updates for the dashboard (new quotes and visit requests appear without a refresh).
-- Realtime respects Row Level Security: each signed-in user only receives rows they may read;
-- anonymous visitors receive nothing.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['quotes', 'quote_lines', 'site_visit_requests', 'site_visits', 'jobs', 'payments', 'sales', 'site_events'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
