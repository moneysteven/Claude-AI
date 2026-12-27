-- Test 29: Checkpoint 4 of the owner's final locked design prompt (Sunday 27
-- December 2026), "SCREEN 2 - LIVE MAP". Hardware GPS trackers replace the
-- Bus Driver role. The owner's decision: a family sees every bus of their
-- child's own school and no other school's buses, enforced here.
--   * the tracker write path (secret, rate limit, Jamaica only, server only)
--   * who reads bus_positions and school_buses (own school only, no child data)
--   * My Bus Zone (only the account that set it), the Settings switch, and
--     "Notify me when Bus N leaves"
--   * route lines must end at the school and stay in its parish
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- tracker › only the server can write a position
-- =====================================================================
select is(has_function_privilege('anon', 'public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz)', 'execute'), false,
          'tracker › a signed-out visitor cannot call the tracker path');
select is(has_function_privilege('authenticated', 'public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz)', 'execute'), false,
          'tracker: nor can a signed-in person (only the bus-tracker Edge Function, with the service key)');
select is(has_function_privilege('authenticated', 'public.demo_bus_position(uuid, numeric, numeric, numeric, numeric)', 'execute'), false,
          'tracker: the demo feeder is server only too');
select is(has_table_privilege('authenticated', 'public.bus_positions', 'insert'), false, 'tracker: the browser cannot write positions');
select is(has_table_privilege('authenticated', 'public.bus_trackers', 'select'), false, 'tracker: the browser cannot read the tracker table');
select is((select count(*)::int from public.bus_trackers where secret_hash = extensions.digest(repeat('a1', 32), 'sha256')), 1,
          'tracker: only the SHA-256 of the secret is stored');
select is((select count(*)::int from public.bus_trackers where encode(secret_hash, 'hex') = repeat('a1', 32)), 0,
          'tracker: the secret itself is not stored');

set local role service_role;
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('ff', 32), 18.0127, -76.7969) ->> 'error', 'not_allowed',
          'tracker › a wrong secret is refused');
select is(public.tracker_report(tests.uid('tracker_a1'), 'short', 18.0127, -76.7969) ->> 'error', 'not_allowed',
          'tracker: a malformed secret is refused');
select is(public.tracker_report(tests.uid('no_such_tracker'), repeat('a1', 32), 18.0127, -76.7969) ->> 'error', 'not_allowed',
          'tracker: an unknown tracker is refused');
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 40.7128, -74.0060) ->> 'error', 'outside_jamaica',
          'tracker › bounds: a point outside Jamaica is refused');
reset role;
select is((select count(*)::int from public.bus_positions), 0, 'tracker: nothing was stored by the refused reports');
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 17.5000, -77.5000) ->> 'error', 'outside_jamaica',
          'tracker: a point in the sea south of the island is refused');
reset role;
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0127, -76.7969, 180, 25) ->> 'stored', 'true',
          'tracker › the right secret stores the position');
select throws_ok(format('select public.tracker_report(%L, %L, 18.0130, -76.7970)', tests.uid('tracker_a1'), repeat('a1', 32)),
                 'PT429', 'rate_limited', 'tracker › rate limit: a second report within 3 seconds is refused');
reset role;
select is((select lat from public.bus_positions where bus_id = tests.uid('bus_a1')), 18.012700, 'tracker: the position is the bus''s');
select is((select speed from public.bus_positions where bus_id = tests.uid('bus_a1')), 25.0, 'tracker: with its speed');
select is((select source from public.bus_positions where bus_id = tests.uid('bus_a1')), 'tracker', 'tracker: marked as from the tracker');
select ok((select last_report_at is not null from public.bus_trackers where id = tests.uid('tracker_a1')), 'tracker: its last report time is kept');
-- Ten wrong secrets in 15 minutes: the tracker id waits, even with the right secret.
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select count(public.tracker_report(tests.uid('tracker_a2'), repeat('00', 32), 18.0127, -76.7969)) from generate_series(1, 10);
select is(public.tracker_report(tests.uid('tracker_a2'), repeat('a2', 32), 18.0127, -76.7969) ->> 'error', 'rate_limited',
          'tracker › after 10 wrong secrets the tracker must wait');
reset role;
-- A revoked tracker stops working.
update public.bus_trackers set revoked_at = now() where id = tests.uid('tracker_a1');
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0127, -76.7969) ->> 'error', 'not_allowed',
          'tracker: a revoked tracker is refused');
reset role;
update public.bus_trackers set revoked_at = null where id = tests.uid('tracker_a1');

-- The demo feeder moves only demo buses, never in live mode.
insert into public.schools (id, name, short_code, parish, school_type, is_demo) values
  (tests.uid('school_real'), 'Real Test High', 'RTH', 'st_andrew', 'secondary', false);
insert into public.buses (id, school_id, name) values (tests.uid('bus_real'), tests.uid('school_real'), 'Bus 7');
set local role service_role;
select throws_ok(format('select public.demo_bus_position(%L, 18.0127, -76.7969, 0, 0)', tests.uid('bus_real')), 'PT403', 'not_allowed',
                 'demo feeder: refuses a school that is not a demo school');
select lives_ok(format('select public.demo_bus_position(%L, 18.0200, -76.7900, 90, 20)', tests.uid('bus_a2')),
                'demo feeder: moves a demo school''s bus');
reset role;
select is((select source from public.bus_positions where bus_id = tests.uid('bus_a2')), 'demo', 'demo feeder: the position is marked demo');

-- =====================================================================
-- reading › own school only, never a child's name
-- =====================================================================
:login('parent_a1');
select is((select count(*)::int from public.bus_positions), 2, 'reading › a parent sees every bus of their child''s school');
select is(jsonb_array_length(public.school_buses(tests.uid('school_a')) -> 'buses'), 2, 'reading: school_buses lists both buses');
select is((select count(*)::int from jsonb_array_elements(public.school_buses(tests.uid('school_a')) -> 'buses') b where (b ->> 'mine')::boolean), 1,
          'reading: and marks their child''s bus');
select is(public.school_buses(tests.uid('school_a'), tests.uid('student_a1')) -> 'buses' -> 0 -> 'routes' -> 0 -> 'my_stop' ->> 'name', 'Demo Stop One',
          'reading: with their child''s stop');
select is(public.school_buses(tests.uid('school_a')) -> 'buses' -> 1 -> 'routes' -> 0 -> 'stops', 'null'::jsonb,
          'reading: another route''s stops stay with the families on that route');
select ok(public.school_buses(tests.uid('school_a'))::text !~ '(Sasha|Parentone|Pupil|student_id|DHS-0)',
          'reading › privacy: no child''s name, number or id anywhere in the answer');
select ok(public.school_buses(tests.uid('school_a')) -> 'buses' -> 0 ->> 'number' = 'Bus 1', 'reading: a bus shows only its number');
select throws_ok(format('select public.school_buses(%L)', tests.uid('school_b')), 'PT403', 'not_allowed',
                 'reading › another school''s buses are refused');
select throws_ok(format('select public.school_buses(%L, %L)', tests.uid('school_a'), tests.uid('student_a2')), 'PT403', 'not_allowed',
                 'reading: another family''s child cannot be named');
:login('parent_a2');
select is((select count(*)::int from public.bus_positions), 2, 'reading: a parent with no child on a bus still sees their school''s buses (owner decision)');
select is((select count(*)::int from jsonb_array_elements(public.school_buses(tests.uid('school_a')) -> 'buses') b where (b ->> 'mine')::boolean), 0,
          'reading: and no bus is marked as theirs');
:login('parent_b');
select is((select count(*)::int from public.bus_positions), 0, 'reading › a parent at another school sees none of these buses');
:login('teacher_b');
select is((select count(*)::int from public.bus_positions), 0, 'reading: staff of another school see none');
:login('teacher_a1');
select is((select count(*)::int from public.bus_positions), 2, 'reading: staff see their own school''s buses');
select ok(jsonb_typeof(public.school_buses(tests.uid('school_a')) -> 'buses' -> 1 -> 'routes' -> 0 -> 'stops') = 'array',
          'reading: staff see every route''s stops');
:login('student_a1', 'aal1');
select is((select count(*)::int from public.bus_positions), 2, 'reading: a student sees their own school''s buses');
:login('outsider');
select is((select count(*)::int from public.bus_positions), 0, 'reading: someone with no school sees nothing');
select throws_ok(format('select public.school_buses(%L)', tests.uid('school_a')), 'PT403', 'not_allowed', 'reading: and cannot open the map');
:anon
select throws_ok('select count(*) from public.bus_positions', '42501', null, 'reading: a signed-out visitor cannot read positions');

-- =====================================================================
-- zone › My Bus Zone belongs to its account only
-- =====================================================================
:login('parent_a1');
select is((public.set_my_bus_zone(18.0300, -76.8000, 1000, tests.uid('bus_a1')) ->> 'radius_m')::int, 1000, 'zone › a parent sets their zone');
select throws_ok('select public.set_my_bus_zone(18.03, -76.80, 750)', 'PT400', 'invalid_input', 'zone: only 500 m, 1 km, 2 km or 3 km');
select throws_ok('select public.set_my_bus_zone(40.7, -74.0, 500)', 'PT400', 'invalid_input', 'zone: it must be in Jamaica');
select throws_ok(format('select public.set_my_bus_zone(18.03, -76.80, 500, %L)', tests.uid('bus_real')), 'PT403', 'not_allowed',
                 'zone: it cannot watch another school''s bus');
select is((select count(*)::int from public.bus_zones), 1, 'zone: the parent reads their own zone');
select is((public.my_bus_settings() -> 'zone' ->> 'radius_m')::int, 1000, 'zone: my_bus_settings gives it back');
select throws_ok($$update public.bus_zones set radius_m = 3000$$, '42501', null, 'zone: no direct change, only through the function');
:login('parent_a2');
select is((select count(*)::int from public.bus_zones), 0, 'zone › another parent cannot see it');
select is(public.my_bus_settings() -> 'zone', 'null'::jsonb, 'zone: their settings have no zone');
:login('student_a1', 'aal1');
select is((select count(*)::int from public.bus_zones), 0, 'zone: the student cannot see the parent''s zone');
:login('teacher_a1');
select is((select count(*)::int from public.bus_zones), 0, 'zone: staff cannot see it');
:login('admin_a');
select is((select count(*)::int from public.bus_zones), 0, 'zone: the school admin cannot see it');
select ok(public.admin_alerts(tests.uid('school_a'))::text !~ '18\.03', 'zone: nor find it in the admin''s lists');
:postgres
select is((select count(*)::int from public.audit_log where table_name = 'bus_zones'), 0, 'zone: the home pin is not copied into the audit log');

-- The bus enters the zone: one alert, for that parent only.
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 17.9900, -76.8300, 0, 30, now() + interval '1 second');
reset role;
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0290, -76.8010, 0, 30, now() + interval '2 seconds');
reset role;
select is((select count(*)::int from public.notifications where kind = 'bus_zone' and user_id = tests.uid('parent_a1')), 1,
          'zone › entry: the parent is alerted when the bus enters their zone');
select is((select title || ' ' || body from public.notifications where kind = 'bus_zone' and user_id = tests.uid('parent_a1')),
          'Bus 1 just entered your zone Time to head out.', 'zone: in plain words');
select is((select count(*)::int from public.notifications where kind = 'bus_zone' and user_id <> tests.uid('parent_a1')), 0,
          'zone: nobody else is told');
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0295, -76.8005, 0, 30, now() + interval '3 seconds');
reset role;
select is((select count(*)::int from public.notifications where kind = 'bus_zone'), 1, 'zone: staying inside does not alert again');
:login('parent_a1');
select lives_ok('select public.clear_my_bus_zone()', 'zone: the parent removes their zone');
select is((select count(*)::int from public.bus_zones), 0, 'zone: it is gone');

-- =====================================================================
-- switch › School Bus Tracking & Zone Alerts
-- =====================================================================
:login('parent_a1');
select is((public.my_bus_settings() ->> 'tracking_on')::boolean, true, 'switch › on until the family turns it off');
select is(public.request_bus_leave_alert(tests.uid('bus_a1')) ->> 'bus_id', tests.uid('bus_a1')::text, 'notify › a parent asks to be told when Bus 1 leaves');
select is((select count(*)::int from public.bus_leave_alerts), 1, 'notify: the request is stored for that account');
select is((public.school_buses(tests.uid('school_a')) -> 'buses' -> 0 ->> 'leave_alert')::boolean, true, 'notify: the map knows it was asked');
select throws_ok(format('select public.request_bus_leave_alert(%L)', tests.uid('bus_real')), 'PT403', 'not_allowed',
                 'notify: not for another school''s bus');
:login('parent_a2');
select is((select count(*)::int from public.bus_leave_alerts), 0, 'notify: another parent cannot see the request');
:login('teacher_a1');
select throws_ok(format('select public.request_bus_leave_alert(%L)', tests.uid('bus_a1')), 'PT403', 'not_allowed',
                 'notify: staff do not ask for family alerts');
-- The bus is at school, then drives away: the alert fires once.
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0128, -76.7968, 0, 0, now() + interval '4 seconds');
reset role;
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0160, -76.7990, 20, 25, now() + interval '5 seconds');
reset role;
select is((select count(*)::int from public.notifications where kind = 'bus_left' and user_id = tests.uid('parent_a1')), 1,
          'notify › the parent is told when the bus leaves school');
select matches((select title from public.notifications where kind = 'bus_left' and user_id = tests.uid('parent_a1')),
               '^Bus 1 has left Demo High School$', 'notify: in plain words');
select ok((select fired_at is not null from public.bus_leave_alerts where user_id = tests.uid('parent_a1')), 'notify: the request is used up');
-- Switched off: no requests and no zone alerts.
:login('parent_a1');
select lives_ok('select public.set_bus_tracking(false)', 'switch › the family turns School Bus Tracking off');
select is((public.my_bus_settings() ->> 'tracking_on')::boolean, false, 'switch: it stays off for that account');
select is((public.school_buses(tests.uid('school_a')) ->> 'tracking_on')::boolean, false, 'switch: the map is told');
select throws_ok(format('select public.request_bus_leave_alert(%L)', tests.uid('bus_a1')), 'PT403', 'feature_off',
                 'switch: no "Notify me" while it is off');
select is((select count(*)::int from public.bus_prefs), 1, 'switch: the family reads its own setting');
:login('parent_a2');
select is((select count(*)::int from public.bus_prefs), 0, 'switch: another parent cannot read it');
:login('parent_a1');
select lives_ok(format('select public.set_my_bus_zone(18.0300, -76.8000, 500, %L)', tests.uid('bus_a1')), 'switch: a zone can still be kept');
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 17.9900, -76.8300, 0, 30, now() + interval '6 seconds');
reset role;
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0300, -76.8000, 0, 30, now() + interval '7 seconds');
reset role;
select is((select count(*)::int from public.notifications where kind = 'bus_zone'), 1, 'switch: with it off, the zone gives no new alert');

-- =====================================================================
-- trackers › registered by the school admin
-- =====================================================================
:login('admin_a', 'aal1');
select throws_ok(format('select public.register_bus_tracker(%L, %L)', tests.uid('bus_a1'), 'Tracker'), 'PT403', 'not_allowed',
                 'trackers › the admin needs the authenticator code');
:login('teacher_a1');
select throws_ok(format('select public.register_bus_tracker(%L, %L)', tests.uid('bus_a1'), 'Tracker'), 'PT403', 'not_allowed',
                 'trackers: a teacher cannot register one');
:login('admin_b');
select throws_ok(format('select public.register_bus_tracker(%L, %L)', tests.uid('bus_a1'), 'Tracker'), 'PT403', 'not_allowed',
                 'trackers: another school''s admin cannot');
:login('admin_a');
create temp table reg29 on commit drop as select public.register_bus_tracker(tests.uid('bus_a1'), 'New tracker') as r;
grant select on reg29 to service_role, postgres;
select ok((select r ->> 'secret' from reg29) ~ '^[0-9a-f]{64}$', 'trackers › the admin gets a 64-character secret, once');
select is((select count(*)::int from jsonb_array_elements(public.school_trackers(tests.uid('school_a'))) t where t ->> 'revoked_at' is null and t ->> 'bus' = 'Bus 1'), 1,
          'trackers: one working tracker per bus (the old one stops)');
select ok(public.school_trackers(tests.uid('school_a'))::text !~ '"secret', 'trackers: the list never shows a secret');
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report((select (r ->> 'tracker_id')::uuid from reg29), (select r ->> 'secret' from reg29), 18.0127, -76.7969,
                                null, null, now() + interval '8 seconds') ->> 'stored', 'true', 'trackers: the new tracker reports');
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 18.0127, -76.7969) ->> 'error', 'not_allowed',
          'trackers: the replaced tracker no longer can');
reset role;

-- =====================================================================
-- route lines › end at the school, stay in its parish
-- =====================================================================
select throws_ok(format($$update public.bus_routes set path = '[[18.05, -76.79], [18.04, -76.79]]' where id = %L$$, tests.uid('route_a2')),
                 '23514', null, 'route lines › a line that does not end at the school is refused');
select throws_ok(format($$update public.bus_routes set path = '[[18.05, -76.79], ["x", -76.79]]' where id = %L$$, tests.uid('route_a2')),
                 '23514', null, 'route lines: every point must be a latitude and longitude');
select throws_ok(format($$update public.bus_routes set path = '[[17.96, -76.88], [17.99, -76.84], [18.0127, -76.7969]]' where id = %L$$, tests.uid('route_a2')),
                 '23514', null, 'route lines: a line through another parish is refused unless approved as cross-parish');
select lives_ok(format($$update public.bus_routes set path = '[[18.05, -76.79], [18.03, -76.795], [18.0127, -76.7969]]' where id = %L$$, tests.uid('route_a2')),
                'route lines: a line in the parish that ends at the school is kept');
:login('admin_b');
select throws_ok(format($$select public.set_route_path(%L, '[[18.05, -76.79], [18.0127, -76.7969]]')$$, tests.uid('route_a2')), 'PT403', 'not_allowed',
                 'route lines: another school''s admin cannot set one');

select * from finish();
rollback;
