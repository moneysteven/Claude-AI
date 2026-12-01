-- Counter (migration 20261202000600_counter.sql): stock items, stock levels and cash drawer sessions are
-- published to Realtime so an open Counter sees price and stock changes without a reload.
begin;
select plan(3);
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stock_items'), 'stock_items is published to realtime');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stock_levels'), 'stock_levels is published to realtime');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cash_drawer_sessions'), 'cash_drawer_sessions is published to realtime');
select * from finish();
rollback;
