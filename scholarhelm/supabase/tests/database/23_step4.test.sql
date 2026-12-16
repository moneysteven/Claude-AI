-- Test 23: step 4 (16 December 2026). Hidden roles off on the server,
-- undoing mistakes, adding an SBA stage, creating accounts with set-up
-- codes, the people import and its spreadsheet rules.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- roles › hidden roles switched off on the server
-- =====================================================================
:postgres
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');
select is(rls.role_enabled('driver'), false, 'roles: the driver switch is off');
select is(rls.role_enabled('parent'), true, 'roles: a visible role has no switch and stays on');

select tests.login('driver_a');
select throws_ok(format('select public.start_trip(%L)', tests.uid('route_a1')), 'PT403', 'feature_off', 'roles: start_trip refused while hidden');
select throws_ok(format('select public.home_driver(%L)', tests.uid('school_a')), 'PT403', 'feature_off', 'roles: home_driver refused while hidden');
select throws_ok(format('select public.push_bus_position(%L, 18.0, -76.8, 10, 0)', tests.uid('route_a1')), 'PT403', 'feature_off', 'roles: push_bus_position refused while hidden');
select throws_ok(format('select public.raise_sos(%L, 18.0, -76.8, %L, %L)', tests.uid('route_a1'), 'help', gen_random_uuid()), 'PT403', 'feature_off', 'roles: raise_sos refused while hidden');
select throws_ok('select public.remember_this_phone()', 'PT403', 'feature_off', 'roles: remember_this_phone refused while hidden');
select is(public.driver_on_route(), false, 'roles: driver_on_route says no while hidden');
select is((select count(*)::int from public.bus_routes), 0, 'roles: the driver sees no routes while hidden');
select is(jsonb_array_length(public.my_context() -> 'memberships'), 0, 'roles: my_context offers no driver membership while hidden');
select ok(
 
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname in ('start_trip', 'end_trip', 'mark_stop_reached', 'record_rider_event',
                     'raise_sos', 'push_bus_position', 'home_driver', 'driver_roster')
                 and p.prosrc !~ 'require_role_enabled\(''driver''\)'),
  'roles › driver functions refused while hidden');

select tests.login('ministry_nat');
select throws_ok('select public.ministry_schools()', 'PT403', 'feature_off', 'roles: ministry_schools refused while hidden');
select throws_ok($$select public.ministry_enrolment('parish')$$, 'PT403', 'feature_off', 'roles: ministry_enrolment refused while hidden');
select throws_ok($$select public.ministry_attendance('2026-09-01', '2026-12-01', 'parish')$$, 'PT403', 'feature_off', 'roles: ministry_attendance refused while hidden');
select is(rls.ministry_sees_school(tests.uid('school_a')), false, 'roles: the Ministry sees no school while hidden');
select is(jsonb_array_length(public.my_context() -> 'memberships'), 0, 'roles: my_context offers no Ministry membership while hidden');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname in ('ministry_schools', 'ministry_enrolment', 'ministry_attendance')
                 and p.prosrc !~ 'require_role_enabled\(''ministry_viewer''\)'),
  'roles › ministry functions refused while hidden');

-- Switched on again (only on the owner's word), they work as before.
:postgres
update private.role_switches set enabled = true where role in ('driver', 'ministry_viewer');
select tests.login('ministry_nat');
select lives_ok('select public.ministry_schools()', 'roles: the Ministry works again once switched on');
reset role;
:postgres
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');
reset role;

select * from finish();
rollback;
