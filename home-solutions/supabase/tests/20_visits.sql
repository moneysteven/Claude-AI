-- Site visits (migration 2026120204_visits.sql): scheduling a website request at the right
-- branch, contact details per role (installers: own visits only), and sending installer
-- measurements into the quote without duplicating lines when pressed twice.
begin;
select plan(22);
\ir helpers/setup.psql

-- A website booking for Negril, exactly as the website form sends it.
set local role anon;
select is((public.submit_site_visit(jsonb_build_object('name','Visit Sched Test','phone','876-555-7301','branch','Negril (Head Office)',
  'preferred_date', (app.jm_today() + 1)::text, 'time','Morning','needs', 'Windows, Showers & glass','notes','Gate code 12','honeypot',''))
  ->> 'ok'), 'true', 'website visit request saved');
select throws_ok($$ select public.schedule_visit_request(gen_random_uuid(), app.jm_today() + 1, 'morning') $$, '42501', null,
  'anon cannot schedule');
select throws_ok($$ select * from public.visit_contacts(array[gen_random_uuid()]) $$, '42501', null, 'anon cannot read contacts');
select throws_ok($$ select public.send_visit_measurements(gen_random_uuid()) $$, '42501', null, 'anon cannot send measurements');
reset role;

create temp table t_ids (k text primary key, id uuid);
grant all on t_ids to authenticated;
insert into t_ids values ('req', (select id from public.site_visit_requests where name = 'Visit Sched Test'));
insert into t_ids values ('negril', (select id from public.branches where slug = 'negril'));

-- Sales rep at Montego Bay cannot see or schedule the Negril request.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000005');
set local role authenticated;
select throws_ok($$ select public.schedule_visit_request((select id from t_ids where k = 'req'), app.jm_today() + 1, 'morning') $$,
  'P0002', 'Visit request not found.', 'rep at another branch cannot schedule it');
reset role;

-- Sales rep at Negril: date rules, then schedule it for installer 1.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok($$ select public.schedule_visit_request((select id from t_ids where k = 'req'), app.jm_today() - 1, 'morning') $$,
  '22023', 'Please choose today or a later date.', 'past date refused');
select throws_ok($$ select public.schedule_visit_request((select id from t_ids where k = 'req'),
  app.jm_today() + (7 - extract(isodow from app.jm_today())::int) + case when extract(isodow from app.jm_today()) = 7 then 7 else 0 end, 'morning') $$,
  '22023', 'We don''t do visits on Sundays, please pick another day.', 'Sunday refused');
select lives_ok($$ insert into t_ids select 'visit', (public.schedule_visit_request((select id from t_ids where k = 'req'),
  app.jm_today() + 1 + case when extract(isodow from app.jm_today() + 1) = 7 then 1 else 0 end, 'afternoon',
  'a0000000-0000-0000-0000-000000000006', '12 Test Road, Negril', null)).id $$, 'rep schedules the request');
select is((select branch_id from public.site_visits where id = (select id from t_ids where k = 'visit')),
  (select id from t_ids where k = 'negril'), 'visit is at the request''s branch');
select is((select status::text from public.site_visits where id = (select id from t_ids where k = 'visit')), 'confirmed', 'visit is confirmed');
select is((select status::text from public.site_visit_requests where id = (select id from t_ids where k = 'req')), 'scheduled', 'request marked scheduled');
select is((public.schedule_visit_request((select id from t_ids where k = 'req'), app.jm_today() + 2, 'morning')).id,
  (select id from t_ids where k = 'visit'), 'pressing schedule twice returns the same visit');
select is((select count(*) from public.site_visits where request_id = (select id from t_ids where k = 'req')), 1::bigint, 'only one visit made');
select is((select phone from public.visit_contacts(array[(select id from t_ids where k = 'visit')])), '+18765557301', 'rep sees the contact phone');
reset role;

-- Installer 1 (assigned) sees the contact; installer 2 does not.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000006');
set local role authenticated;
select is((select name from public.visit_contacts(array[(select id from t_ids where k = 'visit')])), 'Visit Sched Test', 'assigned installer sees the name');
select is((select address from public.visit_contacts(array[(select id from t_ids where k = 'visit')])), '12 Test Road, Negril', 'and the address');
select throws_ok($$ select public.send_visit_measurements((select id from t_ids where k = 'visit')) $$, '22023',
  'Measure at least one opening first.', 'nothing to send yet');
insert into public.visit_measurements (site_visit_id, position, label, width_in, height_in, quantity, product_id, finish)
values ((select id from t_ids where k = 'visit'), 1, 'Kitchen window', 36, 48, 2, (select id from public.products where slug = 'upvc-casement'), 'White'),
       ((select id from t_ids where k = 'visit'), 2, 'Back door', null, null, 1, null, null);
select is((public.send_visit_measurements((select id from t_ids where k = 'visit')) ->> 'lines_added')::int, 2, 'two openings sent to the quote');
select is((public.send_visit_measurements((select id from t_ids where k = 'visit')) ->> 'lines_added')::int, 0, 'sending again adds nothing');
reset role;

select is((select count(*) from public.quote_lines l join public.site_visits v on v.quote_id = l.quote_id
  where v.id = (select id from t_ids where k = 'visit')), 2::bigint, 'quote has exactly two lines');
select is((select q.status::text || ' ' || q.customer_name from public.quotes q join public.site_visits v on v.quote_id = q.id
  where v.id = (select id from t_ids where k = 'visit')), 'pricing Visit Sched Test', 'quote waits for a price, with the customer''s name');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000008');
set local role authenticated;
select is((select count(*) from public.visit_contacts(array[(select id from t_ids where k = 'visit')])), 0::bigint, 'other installer sees no contact');
reset role;

select * from finish();
rollback;
