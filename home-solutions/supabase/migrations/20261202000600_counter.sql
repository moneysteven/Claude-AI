-- 2026120206_counter.sql
-- Counter (POS): live stock and prices. The Counter screen keeps its item list (and so the cart's prices
-- and the on-hand quantity at the branch) in step with stock_items / stock_levels through Realtime, so a
-- price change made in Counter stock reaches an open cart before staff take payment.
-- Realtime respects Row Level Security: each signed-in user only receives rows they may read.
-- Idempotent: safe to run more than once.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['stock_items', 'stock_levels', 'cash_drawer_sessions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
