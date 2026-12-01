-- Today screen RPCs (migration 20261202000200_today.sql): tiles, league and activity feed are
-- SECURITY INVOKER and follow Row Level Security per role; anon cannot call them.
begin;
select plan(20);
\ir helpers/setup.psql

-- Hermetic: the shared dev DB holds other quotes/sales. Clear the operational tables inside this
-- transaction (rolled back at the end) so every count below is exact. Payments/sales forbid DELETE by
-- trigger, so triggers are paused (replica mode) for these deletes only.
set local session_replication_role = replica;
delete from public.payments;
delete from public.sales;
delete from public.site_visits;
delete from public.jobs;
delete from public.site_visit_requests;
delete from public.quote_lines;
delete from public.quotes;
set local session_replication_role = origin;

-- Two website quotes (Negril and Montego Bay) and one visit request, exactly as the website sends them.
set local role anon;
select is((public.submit_quote('{"name":"Marsha Test","phone":"876-555-7101","branch":"mobay","honeypot":"",
  "lines":[{"product":"upvc-casement","material":"uPVC","finish":"White","width_in":36,"height_in":48,"quantity":2,"size_to_confirm":false}]}') ->> 'ok'),
  'true', 'website quote at Montego Bay saved');
select is((public.submit_quote('{"name":"Negril Test","phone":"876-555-7102","branch":"negril","honeypot":"",
  "lines":[{"product":"steel-6p-32w","quantity":1}]}') ->> 'ok'), 'true', 'website quote at Negril saved');
select is((public.submit_site_visit(jsonb_build_object('name','Visit Test','phone','876-555-7103','branch','mobay',
  'preferred_date', (app.jm_today() + 1)::text, 'slot','morning','needs', jsonb_build_array('windows'),'honeypot',''))
  ->> 'ok'), 'true', 'website visit request saved');
select throws_ok($$ select public.today_summary() $$, '42501', null, 'anon cannot call today_summary');
select throws_ok($$ select * from public.today_activity() $$, '42501', null, 'anon cannot call today_activity');
reset role;

-- A deposit and a counter sale today at Montego Bay (as postgres: fixtures only).
insert into public.payments (branch_id, kind, method, amount, quote_id)
  values ((select id from public.branches where slug = 'mobay'), 'deposit', 'cash', 30000,
          (select id from public.quotes where customer_name = 'Marsha Test'));
insert into public.sales (branch_id, customer_name, subtotal, total)
  values ((select id from public.branches where slug = 'mobay'), 'Walk-in', 4500, 4500);

-- Owner: every branch.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select is((public.today_summary() -> 'tiles' ->> 'new_quotes')::int, 2, 'owner: 2 new quote requests');
select is((public.today_summary() -> 'tiles' ->> 'visit_requests')::int, 1, 'owner: 1 visit request');
select is((public.today_summary() -> 'tiles' ->> 'deposits_today')::numeric, 30000.00, 'owner: deposits today');
select is((public.today_summary() -> 'tiles' ->> 'counter_sales_today')::numeric, 4500.00, 'owner: counter sales today');
select is(jsonb_array_length(public.today_summary() -> 'league'), 9, 'owner: league has all 9 branches');
select is((public.today_summary() -> 'league' -> 0 ->> 'slug'), 'mobay', 'league ranked by sales: Montego Bay first');
select is((public.today_summary() -> 'league' -> 0 ->> 'sales')::numeric, 34500.00, 'league sales = counter sales + deposits');
select is((select count(*) from public.today_activity() a where a.kind in ('quote', 'visit_request', 'payment', 'sale')), 5::bigint,
  'owner: activity feed has both quotes, the visit request, the deposit and the sale');
select is((select a.lines -> 0 ->> 'finish' from public.today_activity() a where a.kind = 'quote' and a.who = 'Marsha Test'), 'White',
  'feed keeps the line finish');
select is((select (a.lines -> 0 ->> 'qty')::int * 100 + (a.lines -> 0 ->> 'w')::numeric::int from public.today_activity() a
  where a.kind = 'quote' and a.who = 'Marsha Test'), 236, 'feed keeps quantity and width (2 x 36)');
select is((public.today_summary((select id from public.branches where slug = 'negril')) -> 'tiles' ->> 'new_quotes')::int, 1,
  'owner filtered to Negril: 1 new quote');

-- Sales rep at Montego Bay: own branch only, even when asking for all branches or for another branch.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000005');
select is((public.today_summary() -> 'tiles' ->> 'new_quotes')::int, 1, 'rep MoBay: only own branch counted');
select is((select array_agg(l ->> 'slug') from jsonb_array_elements(public.today_summary() -> 'league') l), array['mobay'],
  'rep MoBay: league shows only own branch');
select is((select count(*) from public.today_activity() a
  where a.branch_id <> (select id from public.branches where slug = 'mobay')), 0::bigint, 'rep MoBay: no other branch in the feed');
select is((public.today_summary((select id from public.branches where slug = 'negril')) -> 'tiles' ->> 'new_quotes')::int, 0,
  'rep MoBay asking for Negril sees nothing');
reset role;

select * from finish();
rollback;
