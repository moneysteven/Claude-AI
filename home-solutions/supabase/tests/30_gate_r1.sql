-- Quality gate round 1: `supabase db lint` findings fixed without changing behaviour.
--  app.try_date: immutable parse of YYYY-MM-DD (no DateStyle-dependent cast).
--  app.clear_sample_data: no run-time temp table; still removes every sample row and its audit rows.
begin;
select plan(12);
\ir helpers/setup.psql

-- try_date
select is(app.try_date('2026-12-05'), '2026-12-05'::date, 'try_date parses YYYY-MM-DD');
select is(app.try_date('2026-02-30'), null::date, 'try_date: impossible date is NULL');
select is(app.try_date('05/12/2026'), null::date, 'try_date: other formats are NULL');
select is(app.try_date(null), null::date, 'try_date: NULL in, NULL out');
select is((select provolatile::text from pg_proc where oid = 'app.try_date(text)'::regprocedure), 'i', 'try_date stays immutable');
select ok((select prosrc !~ '::\s*date' from pg_proc where oid = 'app.try_date(text)'::regprocedure), 'try_date no longer uses the stable text::date cast');

-- clear_sample_data
select ok((select prosrc !~* 'temp\s+table|_hs_sample_ids' from pg_proc where oid = 'app.clear_sample_data()'::regprocedure), 'clear_sample_data uses no run-time temp table');

insert into public.audit_log (table_name, row_id, action, new_data)
values ('customers', 'GATE fixer keep-me', 'UPDATE', '{"note":"not sample"}');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.load_sample_data()$$, 'owner loads sample data');
reset role;
create temp table _gate_ids on commit drop as
  select id::text as id from public.quote_lines where quote_id in (select id from public.quotes where is_sample)
  union all select id::text from public.quotes where is_sample
  union all select id::text from public.customers where is_sample;
select ok((select count(*) from public.audit_log where row_id in (select id from _gate_ids)) > 0, 'sample rows wrote audit rows');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.clear_sample_data()$$, 'owner clears sample data');
reset role;
select is((select count(*) from public.audit_log where row_id in (select id from _gate_ids) or split_part(row_id, ':', 1) in (select id from _gate_ids))
          + (select count(*) from public.quotes where is_sample) + (select count(*) from public.customers where is_sample),
          0::bigint, 'sample rows and their audit rows are gone');
select is((select count(*) from public.audit_log where row_id = 'GATE fixer keep-me'), 1::bigint, 'other audit rows are kept');

select * from finish();
rollback;
