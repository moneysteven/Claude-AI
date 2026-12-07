-- Test 07: the remaining server functions - own profile and devices,
-- data-request handling, incident review, bus stop, delay and SOS
-- resolution. Each is checked for the right person AND the wrong one.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Own profile
-- ---------------------------------------------------------------
:login('parent_a1');
select lives_ok($$select public.update_my_profile('Pat', 'Parentone', '876-555-0199')$$, 'profile: a person can update their own name and phone');
select results_eq($$select phone from public.profiles where id = auth.uid()$$, $$values ('+18765550199'::text)$$,
                  'profile: a local number is stored in full international form');
select throws_ok($$select public.update_my_profile('Pat', 'Parentone', '12')$$, 'PT400', 'invalid_input', 'profile: a bad phone number is refused');
select throws_ok($$select public.update_my_profile('', 'Parentone')$$, 'PT400', 'invalid_input', 'profile: an empty first name is refused');
select throws_ok($$select public.update_my_profile(repeat('x', 61), 'Parentone')$$, 'PT400', 'invalid_input', 'profile: an overlong name is refused');
:postgres
select is((select phone from public.profiles where id = tests.uid('parent_a2')), '+18765550102',
          'profile: nobody else''s profile changed');

-- ---------------------------------------------------------------
-- Signed-in devices
-- ---------------------------------------------------------------
:postgres
insert into auth.sessions (id, user_id, created_at, updated_at, aal, user_agent) values
  (tests.uid('session:parent_a1'), tests.uid('parent_a1'), now() - interval '1 hour', now(), 'aal2', 'Demo phone'),
  (tests.uid('session:parent_a1-old'), tests.uid('parent_a1'), now() - interval '3 days', now() - interval '2 days', 'aal1', 'Demo old laptop'),
  (tests.uid('session:parent_a2'), tests.uid('parent_a2'), now(), now(), 'aal1', 'Another parent''s phone');
:login('parent_a1');
select is((select count(*)::int from public.list_my_sessions()), 2, 'devices: a person sees only their own 2 signed-in devices');
select is((select device from public.list_my_sessions() where is_this_device), 'Demo phone', 'devices: the current device is marked');
select throws_ok($$select public.end_my_session(tests.uid('session:parent_a2'))$$, 'PT404', 'not_found',
                 'devices: cannot sign out someone else''s device');
select lives_ok($$select public.end_my_session(tests.uid('session:parent_a1-old'))$$, 'devices: can sign out an old device');
select is((select count(*)::int from public.list_my_sessions()), 1, 'devices: the old device is gone');
:postgres
select is((select count(*)::int from auth.sessions where id = tests.uid('session:parent_a2')), 1, 'devices: the other parent is still signed in');
select ok(exists (select 1 from public.audit_log where action = 'sign_out' and actor_user_id = tests.uid('parent_a1')),
          'devices: signing out a device is logged');

-- ---------------------------------------------------------------
-- Data requests (a parent asks; the school answers)
-- ---------------------------------------------------------------
:login('parent_a1');
create temp table dr on commit drop as
  select public.submit_data_request(tests.uid('student_a1'), 'correction', 'Her date of birth is wrong.') as id;
:login('teacher_a1');
select throws_ok($$select public.update_data_request((select id from dr), 'completed', 'Fixed')$$, 'PT403', 'not_allowed',
                 'data request: a teacher cannot handle it');
:login('admin_b');
select throws_ok($$select public.update_data_request((select id from dr), 'completed', 'Fixed')$$, 'PT403', 'not_allowed',
                 'data request: another school cannot handle it');
:login('admin_a', 'aal1');
select throws_ok($$select public.update_data_request((select id from dr), 'in_progress')$$, 'PT403', 'not_allowed',
                 'data request: an admin without MFA cannot handle it');
:login('admin_a');
select throws_ok($$select public.update_data_request((select id from dr), 'completed')$$, 'PT400', 'invalid_input',
                 'data request: cannot be closed without writing the outcome');
select lives_ok($$select public.update_data_request((select id from dr), 'completed', 'Date of birth corrected.')$$,
                'data request: the admin closes it with an outcome');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'data_request_update'), 1,
          'data request: the parent is told');

-- ---------------------------------------------------------------
-- Incident review (behaviour lead or admin only)
-- ---------------------------------------------------------------
:login('teacher_a1');
create temp table inc on commit drop as
  select public.report_incident(tests.uid('student_a1'), now() - interval '1 hour', 'Behaviour', 'Pushed another pupil in the line.') as id;
select isnt((select id from inc), null, 'incident: the child''s teacher can report one');
select throws_ok($$select public.report_incident(tests.uid('student_a1'), now() + interval '2 days', 'Behaviour', 'Future')$$, 'PT400', null,
                 'incident: a date in the future is refused');
select throws_ok($$select public.review_incident((select id from inc), 'closed', true, 'Shared')$$, 'PT403', 'not_allowed',
                 'incident: the reporting teacher cannot review it');
:login('parent_a1');
select is_empty($$select 1 from public.parent_incident_summaries(tests.uid('student_a1')) where incident_id = (select id from inc)$$,
                'incident: not shown to the parent before review');
:login('behaviour_a');
select throws_ok($$select public.review_incident((select id from inc), 'closed', true)$$, 'PT400', 'invalid_input',
                 'incident: cannot share with parents without a summary');
select lives_ok($$select public.review_incident((select id from inc), 'closed', true, 'There was a pushing incident. We spoke with your child.')$$,
                'incident: the behaviour lead reviews and shares a summary');
:login('parent_a1');
select results_eq($$select summary from public.parent_incident_summaries(tests.uid('student_a1')) where incident_id = (select id from inc)$$,
                  $$values ('There was a pushing incident. We spoke with your child.'::text)$$,
                  'incident: the parent sees only the shared summary');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'incident_shared'), 1,
          'incident: the parent is told once');
:login('behaviour_a', 'aal1');
select throws_ok($$select public.review_incident((select id from inc), 'open', false)$$, 'PT403', 'not_allowed',
                 'incident: the behaviour lead without MFA cannot review');

-- ---------------------------------------------------------------
-- Bus: stops, delays and SOS resolution
-- ---------------------------------------------------------------
:login('driver_a', 'aal1');
create temp table trip on commit drop as select public.start_trip(tests.uid('route_a1')) as id;
select is(public.start_trip(tests.uid('route_a1')), (select id from trip), 'bus: starting the same trip twice returns the same trip');
select is(public.mark_stop_reached((select id from trip), tests.uid('stop_a1_1'), now(), tests.uid('stop-tap-1')), true, 'bus: a stop is marked');
select is(public.mark_stop_reached((select id from trip), tests.uid('stop_a1_1'), now(), tests.uid('stop-tap-1')), false,
          'bus: the same offline tap twice is stored once');
select throws_ok($$select public.mark_stop_reached((select id from trip), tests.uid('stop_a2_1'), now(), gen_random_uuid())$$, 'PT400', 'invalid_input',
                 'bus: a stop on another route is refused');
select throws_ok($$select public.mark_stop_reached((select id from trip), tests.uid('stop_a1_2'), now() - interval '2 days', gen_random_uuid())$$,
                 'PT400', 'invalid_input', 'bus: an impossible tap time is refused');
select throws_ok($$select public.report_delay((select id from trip), 500, 'Traffic')$$, 'PT400', 'invalid_input', 'bus: a delay over 4 hours is refused');
select lives_ok($$select public.report_delay((select id from trip), 15, 'Traffic on the main road')$$, 'bus: the driver reports a delay');
:postgres
select is((select count(*)::int from public.notifications where kind = 'bus_delay' and user_id = tests.uid('parent_a1')), 1,
          'bus: parents of riders are told about the delay');
select is((select count(*)::int from public.notifications where kind = 'bus_delay' and user_id = tests.uid('parent_a2')), 0,
          'bus: parents on other routes are not');
:login('driver_a2', 'aal1');
select throws_ok($$select public.report_delay((select id from trip), 10, 'Not my bus')$$, 'PT403', 'not_allowed',
                 'bus: another driver cannot report a delay on this trip');

:login('driver_a', 'aal1');
create temp table sos on commit drop as select public.raise_sos((select id from trip), 17.97, -76.87, 'Engine trouble', gen_random_uuid()) as id;
:login('driver_a', 'aal1');
select throws_ok($$select public.resolve_sos((select id from sos), false, 'All fine')$$, 'PT403', 'not_allowed', 'SOS: the driver cannot close it');
:login('teacher_a1');
select throws_ok($$select public.resolve_sos((select id from sos), true)$$, 'PT403', 'not_allowed', 'SOS: a teacher cannot close it');
:login('admin_b');
select throws_ok($$select public.resolve_sos((select id from sos), true)$$, 'PT403', 'not_allowed', 'SOS: another school cannot touch it');
:login('admin_a');
select lives_ok($$select public.resolve_sos((select id from sos), true)$$, 'SOS: the admin acknowledges it');
select throws_ok($$select public.resolve_sos((select id from sos), false, '')$$, 'PT400', 'invalid_input', 'SOS: closing needs a note');
select lives_ok($$select public.resolve_sos((select id from sos), false, 'Replacement bus sent; all children safe.')$$, 'SOS: the admin closes it with a note');
:postgres
select ok((select acknowledged_by = tests.uid('admin_a') and resolved_at is not null from public.sos_alerts where id = (select id from sos)),
          'SOS: who acknowledged and when it was closed are recorded');

select * from finish();
rollback;
