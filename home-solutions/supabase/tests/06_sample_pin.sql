-- Sample data switch (owner only, fully removable) and the counter PIN lock.
begin;
select plan(13);
\ir helpers/setup.psql

select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
set local role authenticated;
select throws_ok($$select public.load_sample_data()$$, '42501', 'Only the owner can turn sample data on or off.', 'manager cannot load sample data');
reset role;

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.load_sample_data()$$, 'owner loads sample data');
reset role;
select ok((select sample_data_enabled from public.settings), 'switch is on');
select ok((select count(*) from public.customers where is_sample) > 0 and (select bool_and(name like 'Sample data%') from public.customers where is_sample), 'sample customers labelled "Sample data"');
select ok((select count(*) from public.quotes where is_sample) > 0 and (select count(*) from public.sales where is_sample) > 0, 'sample quotes and sales exist');
select is((select count(*) from public.stock_items where is_sample and name not like 'Sample data%'), 0::bigint, 'sample stock items labelled');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok($$select public.clear_sample_data()$$, 'owner clears sample data');
reset role;
select is((select count(*) from public.customers where is_sample) + (select count(*) from public.quotes where is_sample) + (select count(*) from public.sales where is_sample)
          + (select count(*) from public.payments where is_sample) + (select count(*) from public.jobs where is_sample) + (select count(*) from public.stock_items where is_sample)
          + (select count(*) from public.site_events where is_sample) + (select count(*) from public.audit_log where coalesce(new_data ->> 'is_sample', old_data ->> 'is_sample') = 'true'),
          0::bigint, 'every sample row removed');
select is((select sample_data_enabled from public.settings), false, 'switch is off');

-- PIN: 5 wrong tries = 5-minute lock
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select ok(public.set_my_pin('1234'), 'PIN set');
select is((public.verify_my_pin('1234') ->> 'ok'), 'true', 'right PIN unlocks');
create temp table tries as select g, public.verify_my_pin('0000') as r from generate_series(1, 5) g;
select results_eq('select r ->> ''reason'' from tries order by g', $$values ('wrong_pin'), ('wrong_pin'), ('wrong_pin'), ('wrong_pin'), ('locked')$$, '5 wrong tries lock the counter');
select is((public.verify_my_pin('1234') ->> 'reason'), 'locked', 'even the right PIN waits out the 5-minute lock');
reset role;

select * from finish();
rollback;
