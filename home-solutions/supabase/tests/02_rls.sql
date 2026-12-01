-- Row Level Security per role.
begin;
select plan(48);
\ir helpers/setup.psql

-- Fixtures (as postgres): quotes at Negril and Montego Bay, costs, visits and jobs for installers.
insert into public.customers (id, phone, name, branch_id) values
  ('c0000000-0000-0000-0000-000000000001', '+18765550001', 'Negril Customer', (select id from public.branches where slug = 'negril')),
  ('c0000000-0000-0000-0000-000000000002', '+18765550002', 'MoBay Customer', (select id from public.branches where slug = 'mobay')),
  ('c0000000-0000-0000-0000-000000000003', '+18765550003', 'Other Customer', (select id from public.branches where slug = 'lucea'));
insert into public.quotes (id, branch_id, customer_id, source) values
  ('d0000000-0000-0000-0000-000000000001', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000001', 'phone'),
  ('d0000000-0000-0000-0000-000000000002', (select id from public.branches where slug = 'mobay'), 'c0000000-0000-0000-0000-000000000002', 'phone');
insert into public.quote_lines (quote_id, product_name, quantity) values
  ('d0000000-0000-0000-0000-000000000001', 'Line N', 1), ('d0000000-0000-0000-0000-000000000002', 'Line M', 1);
insert into public.product_costs (product_id, unit_cost) select id, 100 from public.products where slug = 'steel-6p-32w';
insert into public.stock_items (id, sku, name, category, sell_price) values ('e0000000-0000-0000-0000-000000000001', 'T-1', 'Test tile', 'tiles', 100);
insert into public.stock_item_costs (stock_item_id, unit_cost) values ('e0000000-0000-0000-0000-000000000001', 50);
insert into public.site_visits (id, branch_id, customer_id, scheduled_date, slot, assigned_to) values
  ('f0000000-0000-0000-0000-000000000001', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000003', current_date + 1, 'morning', 'a0000000-0000-0000-0000-000000000006'),
  ('f0000000-0000-0000-0000-000000000002', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000001', current_date + 1, 'afternoon', 'a0000000-0000-0000-0000-000000000008');
insert into public.visit_measurements (site_visit_id, label, width_in, height_in) values
  ('f0000000-0000-0000-0000-000000000001', 'Kitchen', 36, 48), ('f0000000-0000-0000-0000-000000000002', 'Bedroom', 36, 48);
insert into public.jobs (id, branch_id, customer_id, assigned_installer) values
  ('b0000000-0000-0000-0000-000000000001', (select id from public.branches where slug = 'negril'), 'c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000006'),
  ('b0000000-0000-0000-0000-000000000002', (select id from public.branches where slug = 'mobay'), 'c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000008');

-- Structure ---------------------------------------------------------------------
select is((select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0::bigint, 'RLS is on for every public table');
select is((select count(*) from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'), 0::bigint, 'anon has no table grants at all');
select is((select count(*) from information_schema.role_table_grants where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'TRUNCATE'), 0::bigint, 'authenticated cannot TRUNCATE');
select is((select count(*) from pg_policies where schemaname = 'public' and 'anon' = any(roles)), 0::bigint, 'no policies for anon on tables');

select is((select array_agg(tablename::text order by tablename) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'),
  array['cash_drawer_sessions','jobs','payments','quote_lines','quotes','sales','site_events','site_visit_requests','site_visits','stock_items','stock_levels'], 'realtime publishes the live tables');

-- anon ----------------------------------------------------------------------------
set local role anon;
select throws_ok('select 1 from public.quotes', '42501', null, 'anon cannot read quotes');
select throws_ok('select 1 from public.customers', '42501', null, 'anon cannot read customers');
select throws_ok('select 1 from public.products', '42501', null, 'anon cannot read products table directly');
select throws_ok('select 1 from public.product_costs', '42501', null, 'anon cannot read product_costs');
select throws_ok('select 1 from public.settings', '42501', null, 'anon cannot read settings table');
select throws_ok('select 1 from public.site_events', '42501', null, 'anon cannot read site_events');
select throws_ok($$insert into public.quotes (branch_id) values (gen_random_uuid())$$, '42501', null, 'anon cannot insert quotes');
select throws_ok($$select public.price_quote(gen_random_uuid(), '{}'::jsonb)$$, '42501', null, 'anon cannot call staff RPCs');
reset role;

-- inactive (not activated) ---------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000007');
set local role authenticated;
select is((select count(*) from public.quotes), 0::bigint, 'inactive: no quotes');
select is((select count(*) from public.products), 0::bigint, 'inactive: no products');
select is((select count(*) from public.branches), 0::bigint, 'inactive: no branches');
select is((select count(*) from public.staff), 0::bigint, 'inactive: not even own staff row');
select is((select count(*) from public.settings), 0::bigint, 'inactive: no settings');
select is((select public.whoami() ->> 'message'), 'Your account is waiting for the owner to activate it', 'inactive: whoami says waiting');
reset role;

-- sales rep (Negril) -----------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select is((select count(*) from public.product_costs), 0::bigint, 'sales rep cannot read product_costs');
select is((select count(*) from public.stock_item_costs), 0::bigint, 'sales rep cannot read stock_item_costs');
select is((select count(*) from public.quotes where branch_id <> (select id from public.branches where slug = 'negril')), 0::bigint, 'sales rep sees only own-branch quotes');
select is((select count(*) from public.quotes where id = 'd0000000-0000-0000-0000-000000000001'), 1::bigint, 'sales rep sees the Negril quote');
select is((select count(*) from public.quotes where id = 'd0000000-0000-0000-0000-000000000002'), 0::bigint, 'sales rep cannot see the Montego Bay quote');
select is((select count(*) from public.quote_lines where quote_id in ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002')), 1::bigint, 'sales rep sees only own-branch quote lines');
select is((select count(*) from public.customers where id::text like 'c0000000-%'), 1::bigint, 'sales rep sees only own-branch customers');
select throws_ok($$insert into public.quotes (branch_id, source) values ((select id from public.branches where slug = 'mobay'), 'phone')$$,
  '42501', null, 'sales rep cannot create a quote at another branch');
select lives_ok($$insert into public.quotes (branch_id, source) values ((select id from public.branches where slug = 'negril'), 'phone')$$, 'sales rep can create a quote at own branch');
select is((select count(*) from public.audit_log), 0::bigint, 'sales rep cannot read the audit log');
select is((select count(*) from public.stock_items where id = 'e0000000-0000-0000-0000-000000000001'), 1::bigint, 'sales rep can see counter stock items');
reset role;

-- installer 1 --------------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
set local role authenticated;
select results_eq('select id from public.site_visits', $$values ('f0000000-0000-0000-0000-000000000001'::uuid)$$, 'installer sees only own visit');
select results_eq('select id from public.jobs', $$values ('b0000000-0000-0000-0000-000000000001'::uuid)$$, 'installer sees only own job');
select results_eq('select label from public.visit_measurements', $$values ('Kitchen')$$, 'installer sees only own measurements');
select is((select count(*) from public.quotes), 0::bigint, 'installer sees no quotes');
select is((select count(*) from public.payments) + (select count(*) from public.sales) + (select count(*) from public.stock_items), 0::bigint, 'installer sees no money or stock');
select results_eq('select name from public.customers', $$values ('Other Customer')$$, 'installer sees only customers on own visits/jobs');
select is((select count(*) from public.product_costs), 0::bigint, 'installer cannot read costs');
select lives_ok($$update public.site_visits set status = 'done' where id = 'f0000000-0000-0000-0000-000000000001'$$, 'installer can mark own visit done');
reset role;
select is((select status::text from public.site_visits where id = 'f0000000-0000-0000-0000-000000000001'), 'done', 'visit marked done');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
set local role authenticated;
update public.site_visits set status = 'cancelled' where id = 'f0000000-0000-0000-0000-000000000002';
reset role;
select is((select status::text from public.site_visits where id = 'f0000000-0000-0000-0000-000000000002'), 'requested', 'installer cannot change someone else''s visit');

-- branch manager (Negril) ------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select is((select count(*) from public.quotes where branch_id <> (select id from public.branches where slug = 'negril')), 0::bigint, 'branch manager sees own branch only');
select is((select count(*) from public.product_costs), 0::bigint, 'branch manager cannot read product costs');
reset role;

-- manager -------------------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
set local role authenticated;
select is((select count(*) from public.quotes where id in ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002')), 2::bigint, 'manager sees all branches');
select ok((select count(*) from public.product_costs) >= 1, 'manager reads product costs');
update public.settings set receipt_footer = 'manager edit' where id = 1;
update public.staff set role = 'owner' where id = 'a0000000-0000-0000-0000-000000000004';
reset role;
select is((select receipt_footer from public.settings), null, 'manager cannot change settings');
select is((select role::text from public.staff where id = 'a0000000-0000-0000-0000-000000000004'), 'sales_rep', 'manager cannot change staff roles');

-- owner ---------------------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
update public.settings set receipt_footer = 'owner edit' where id = 1;
select ok((select count(*) from public.audit_log where table_name = 'settings' and new_data ->> 'receipt_footer' = 'owner edit') = 1, 'owner sees settings change in audit log');
reset role;
select is((select receipt_footer from public.settings), 'owner edit', 'owner can change settings');

select * from finish();
rollback;
