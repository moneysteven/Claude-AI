-- Reports + Settings RPCs (migration 20261202000900_reports_settings.sql): report_summary and
-- report_day_close are SECURITY INVOKER (RLS per role, profit only for owner/manager, sales reps
-- and installers refused, anon has no grant); reset_staff_pin is owner-only.
-- Counts are compared as deltas against what is already in the database, so the test also passes
-- on a local database that holds other rows.
begin;
select plan(22);
\ir helpers/setup.psql

create temp table before_r (k text primary key, v numeric);
grant all on before_r to authenticated;

-- Baseline as the owner.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
insert into before_r values
  ('created', (public.report_summary(app.jm_today(), app.jm_today()) -> 'quotes' ->> 'created')::numeric),
  ('website', (public.report_summary(app.jm_today(), app.jm_today()) -> 'funnel' ->> 'quote_sent')::numeric),
  ('counter', (public.report_summary(app.jm_today(), app.jm_today()) -> 'money' ->> 'counter_sales')::numeric),
  ('deposits', (public.report_summary(app.jm_today(), app.jm_today()) -> 'money' ->> 'deposits')::numeric),
  ('negril_created', (public.report_summary(app.jm_today(), app.jm_today(), (select id from public.branches where slug = 'negril')) -> 'quotes' ->> 'created')::numeric);
reset role;

-- Two website quotes (Negril, Montego Bay), exactly as the website sends them.
set local role anon;
select is((public.submit_quote('{"name":"Report Test","phone":"876-555-7201","branch":"mobay","honeypot":"",
  "lines":[{"product":"upvc-casement","material":"uPVC","finish":"White","width_in":36,"height_in":48,"quantity":2,"size_to_confirm":false}]}') ->> 'ok'),
  'true', 'website quote at Montego Bay saved');
select is((public.submit_quote('{"name":"Report Test Two","phone":"876-555-7202","branch":"negril","honeypot":"",
  "lines":[{"product":"steel-6p-32w","quantity":1}]}') ->> 'ok'), 'true', 'website quote at Negril saved');
select throws_ok($$ select public.report_summary(app.jm_today(), app.jm_today()) $$, '42501', null, 'anon cannot call report_summary');
select throws_ok($$ select public.report_day_close() $$, '42501', null, 'anon cannot call report_day_close');
select throws_ok($$ select public.reset_staff_pin('a0000000-0000-0000-0000-000000000004') $$, '42501', null, 'anon cannot reset a PIN');
reset role;

-- Fixtures as postgres: a deposit and a counter sale today at Montego Bay, and a PIN for the Negril rep.
insert into public.payments (branch_id, kind, method, amount, quote_id)
  values ((select id from public.branches where slug = 'mobay'), 'deposit', 'cash', 30000,
          (select id from public.quotes where customer_name = 'Report Test'));
insert into public.sales (branch_id, customer_name, subtotal, total)
  values ((select id from public.branches where slug = 'mobay'), 'Walk-in', 4500, 4500);
insert into public.staff_pins (staff_id, pin_hash) values ('a0000000-0000-0000-0000-000000000004', extensions.crypt('1234', extensions.gen_salt('bf', 4)))
  on conflict (staff_id) do nothing;

-- Owner: every branch, profit visible.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select is((public.report_summary(app.jm_today(), app.jm_today()) -> 'quotes' ->> 'created')::numeric - (select v from before_r where k = 'created'),
  2::numeric, 'owner: both new quotes counted');
select is((public.report_summary(app.jm_today(), app.jm_today()) -> 'funnel' ->> 'quote_sent')::numeric - (select v from before_r where k = 'website'),
  2::numeric, 'owner: website funnel counts both website quotes');
select is((public.report_summary(app.jm_today(), app.jm_today()) -> 'money' ->> 'counter_sales')::numeric - (select v from before_r where k = 'counter'),
  4500::numeric, 'owner: counter sales in range');
select is((public.report_summary(app.jm_today(), app.jm_today()) -> 'money' ->> 'deposits')::numeric - (select v from before_r where k = 'deposits'),
  30000::numeric, 'owner: deposits in range');
select is((public.report_summary(app.jm_today(), app.jm_today(), (select id from public.branches where slug = 'negril')) -> 'quotes' ->> 'created')::numeric
  - (select v from before_r where k = 'negril_created'), 1::numeric, 'owner filtered to Negril: 1 new quote');
select is((public.report_summary(app.jm_today(), app.jm_today()) ->> 'profit_visible')::boolean, true, 'owner: profit visible');
select ok(public.report_summary(app.jm_today(), app.jm_today()) -> 'profit' <> 'null'::jsonb, 'owner: profit block returned');
select is(jsonb_array_length(public.report_day_close() -> 'branches'), 9, 'owner: end-of-day close lists all 9 branches');
select throws_ok($$ select public.report_summary(app.jm_today(), app.jm_today() - 1) $$, '22023', null, 'range must not end before it starts');
select is(public.reset_staff_pin('a0000000-0000-0000-0000-000000000004'), true, 'owner resets the Negril rep''s PIN');
select is((select count(*) from public.audit_log where table_name = 'staff_pins' and row_id = 'a0000000-0000-0000-0000-000000000004'), 1::bigint,
  'PIN reset is in the audit log');
reset role;
select is((select count(*) from public.staff_pins where staff_id = 'a0000000-0000-0000-0000-000000000004'), 0::bigint, 'the PIN row is gone');

-- Branch manager (Negril): own branch only, never profit.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select is((select array_agg(b ->> 'slug') from jsonb_array_elements(public.report_summary(app.jm_today(), app.jm_today()) -> 'branches') b),
  array['negril'], 'branch manager: branch table shows only own branch');
select is(public.report_summary(app.jm_today(), app.jm_today()) -> 'profit', 'null'::jsonb, 'branch manager: no profit');
select is((public.report_summary(app.jm_today(), app.jm_today(), (select id from public.branches where slug = 'mobay')) -> 'quotes' ->> 'created')::int, 0,
  'branch manager asking for Montego Bay sees nothing');
select throws_ok($$ select public.reset_staff_pin('a0000000-0000-0000-0000-000000000004') $$, '42501', null, 'branch manager cannot reset a PIN');

-- Sales rep: no reports at all.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000005');
select throws_ok($$ select public.report_summary(app.jm_today(), app.jm_today()) $$, '42501', null, 'sales rep cannot run reports');
reset role;

select * from finish();
rollback;
