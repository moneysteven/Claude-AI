-- Test 33: Bus settings and the school admin's buses, GPS trackers and
-- routes (owner's answers 2, 3 and 4, Monday 28 December 2026).
--   * only the admin of that school manages its buses, trackers and routes
--   * secrets are shown once and are never readable afterwards
--   * replace secret, remove tracker, unlock after the wrong-secret lock
--   * routes: ordered stops, a road line, times; a stop families use stays
--   * the school's Bus tracking switch and its "Live for up to" minutes
--   * the brand-neutral tracker path: a bus_id is never authority
--   * staff downloads of class lists and marks are off and refused
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- privileges
-- =====================================================================
select is(has_function_privilege('authenticated', 'public.tracker_report_ingest(uuid, text, numeric, numeric, numeric, numeric, timestamptz, uuid, numeric, boolean)', 'execute'), false,
          'privileges › the new tracker path is server only');
select is(has_function_privilege('anon', 'public.tracker_report_ingest(uuid, text, numeric, numeric, numeric, numeric, timestamptz, uuid, numeric, boolean)', 'execute'), false,
          'privileges: not for signed-out visitors either');
select is(has_function_privilege('service_role', 'public.tracker_report_ingest(uuid, text, numeric, numeric, numeric, numeric, timestamptz, uuid, numeric, boolean)', 'execute'), true,
          'privileges: the bus-tracker Edge Function (service key) can call it');
select is(has_function_privilege('anon', 'public.admin_school_bus_list(uuid)', 'execute'), false, 'privileges: the bus list needs a sign-in');
select is(has_table_privilege('authenticated', 'public.bus_trackers', 'select'), false, 'privileges: the tracker table stays unreadable from the browser');
select is(has_column_privilege('authenticated', 'public.bus_positions', 'accuracy_m', 'select'), true, 'privileges: accuracy is readable like the rest of a position');

-- =====================================================================
-- who manages buses
-- =====================================================================
:login('teacher_a1');
select throws_ok(format('select public.admin_school_bus_list(%L)', tests.uid('school_a')), 'PT403', 'not_allowed', 'who › a teacher cannot open the bus list');
select throws_ok(format('select public.save_bus(%L, null, %L)', tests.uid('school_a'), 'Bus 7'), 'PT403', 'not_allowed', 'who: a teacher cannot add a bus');
:login('parent_a1');
select throws_ok(format('select public.admin_school_bus_list(%L)', tests.uid('school_a')), 'PT403', 'not_allowed', 'who: a parent cannot open it');
select throws_ok(format('select public.set_school_bus_settings(%L, false, 3)', tests.uid('school_a')), 'PT403', 'not_allowed', 'who: a parent cannot change Bus settings');
:login('admin_b');
select throws_ok(format('select public.admin_school_bus_list(%L)', tests.uid('school_a')), 'PT403', 'not_allowed', 'who: another school''s admin cannot open it');
select throws_ok(format('select public.retire_bus(%L)', tests.uid('bus_a1')), 'PT403', 'not_allowed', 'who: nor retire its bus');
select throws_ok(format('select public.admin_route(%L)', tests.uid('route_a1')), 'PT403', 'not_allowed', 'who: nor open its route');
select throws_ok(format('select public.unlock_bus_tracker(%L)', tests.uid('tracker_a1')), 'PT403', 'not_allowed', 'who: nor unlock its tracker');
select throws_ok(format('select public.replace_bus_tracker_secret(%L)', tests.uid('tracker_a1')), 'PT403', 'not_allowed', 'who: nor replace its secret');
select throws_ok(format('select public.save_route(%L, null, %L, %L, %L, null, null, %L)', tests.uid('school_b'), tests.uid('bus_a1'), 'Mine now', 'to_school',
                        '[{"name":"Stop","lat":18.03,"lng":-76.79}]'), 'PT400', 'invalid_input', 'who: nor put a route on another school''s bus');
:anon
select throws_ok(format('select public.admin_school_bus_list(%L)', tests.uid('school_a')), '42501', null, 'who: a signed-out visitor cannot');

-- =====================================================================
-- the bus list
-- =====================================================================
:login('admin_a');
select is(jsonb_array_length(public.admin_school_bus_list(tests.uid('school_a')) -> 'buses'), 2, 'list › the admin sees the school''s two buses');
select is(public.admin_school_bus_list(tests.uid('school_a')) -> 'buses' -> 0 -> 'tracker' ->> 'label', 'Test tracker 1', 'list: with each bus''s tracker');
select ok(public.admin_school_bus_list(tests.uid('school_a'))::text !~ '(secret|Parentone|Sasha|student)', 'list: no secret, no secret hash and no child anywhere');
select is((public.admin_school_bus_list(tests.uid('school_a')) ->> 'live_minutes')::int, 3, 'list: Live for up to 3 minutes by default');
select is((public.admin_school_bus_list(tests.uid('school_a')) ->> 'tracking_on')::boolean, true, 'list: bus tracking is on by default');

-- add, rename, refuse a duplicate
create temp table bus33 on commit drop as select public.save_bus(tests.uid('school_a'), null, 'Bus 9', 'demo 9', 40) as id;
grant select on bus33 to authenticated, service_role;
select is((select plate_number from public.buses where id = (select id from bus33)), 'DEMO 9', 'list › a new bus is added (plate in capitals)');
select throws_ok(format('select public.save_bus(%L, null, %L)', tests.uid('school_a'), 'bus 9'), 'PT409', 'conflict', 'list: two buses with the same name are refused');
select throws_ok(format('select public.save_bus(%L, null, %L, %L)', tests.uid('school_a'), 'Bus 10', 'no!'), 'PT400', 'invalid_input', 'list: a bad plate is refused');
select lives_ok(format('select public.save_bus(%L, %L, %L, null, 35)', tests.uid('school_a'), (select id from bus33), 'Bus 9A'), 'list: the admin renames a bus');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'buses' and row_id = (select id from bus33)::text and action = 'update'),
          'list: the change is in the audit log');
:login('admin_a');

-- =====================================================================
-- trackers: add with the secret once, replace, remove, unlock
-- =====================================================================
create temp table reg33 on commit drop as select public.register_bus_tracker((select id from bus33), 'Dashboard unit') as r;
grant select on reg33 to authenticated, service_role;
select ok((select r ->> 'secret' from reg33) ~ '^[0-9a-f]{64}$', 'trackers › the secret is given once, at Add tracker');
select ok(public.admin_school_bus_list(tests.uid('school_a'))::text !~ (select r ->> 'secret' from reg33), 'trackers: and never again in the bus list');
select ok(public.school_trackers(tests.uid('school_a'))::text !~ (select r ->> 'secret' from reg33), 'trackers: nor in the tracker list');
:postgres
select ok(not exists (select 1 from public.audit_log where coalesce(new_data, '{}')::text ~ (select r ->> 'secret' from reg33)
                        or coalesce(new_data, '{}') ? 'secret_hash'), 'trackers: neither the secret nor its hash is in the audit log');
:login('admin_a');

:login('admin_a', 'aal1');
select throws_ok(format('select public.replace_bus_tracker_secret(%L)', (select (r ->> 'tracker_id') from reg33)), 'PT403', 'not_allowed',
                 'trackers: replacing a secret needs the authenticator code (an admin without it counts as no admin)');
:login('admin_a');
create temp table rep33 on commit drop as select public.replace_bus_tracker_secret((select (r ->> 'tracker_id')::uuid from reg33)) as r;
grant select on rep33 to authenticated, service_role;
select is((select r ->> 'tracker_id' from rep33), (select r ->> 'tracker_id' from reg33), 'trackers › Replace secret keeps the same tracker ID');
select isnt((select r ->> 'secret' from rep33), (select r ->> 'secret' from reg33), 'trackers: with a new secret');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'bus_trackers' and row_id = (select r ->> 'tracker_id' from reg33)
                    and note = 'Tracker secret replaced'), 'trackers: the replacement is in the audit log');
:login('admin_a');

:postgres
set local role service_role;
select is(public.tracker_report_ingest((select (r ->> 'tracker_id')::uuid from reg33), (select r ->> 'secret' from reg33), 18.0127, -76.7969) ->> 'error',
          'not_allowed', 'trackers: the old secret stops working at once');
select is(public.tracker_report_ingest((select (r ->> 'tracker_id')::uuid from reg33), (select r ->> 'secret' from rep33), 18.0127, -76.7969, 90, 22.5,
                                       null, null, 8) ->> 'stored', 'true', 'trackers: the new one works');
select is((select speed from public.bus_positions where bus_id = (select id from bus33)), 22.5::numeric, 'trackers: speed (km/h) is stored');
select is((select accuracy_m from public.bus_positions where bus_id = (select id from bus33)), 8.0::numeric, 'trackers: and the accuracy in metres');
reset role;

-- The wrong-secret lock, and Unlock.
:postgres
set local role service_role;
select count(public.tracker_report_ingest(tests.uid('tracker_a2'), repeat('00', 32), 18.0127, -76.7969)) from generate_series(1, 10);
reset role;
:login('admin_a');
select is((select b -> 'tracker' ->> 'locked' from jsonb_array_elements(public.admin_school_bus_list(tests.uid('school_a')) -> 'buses') b
            where b ->> 'name' = 'Bus 2'), 'true', 'trackers › 10 wrong secrets show the tracker as Locked');
select lives_ok(format('select public.unlock_bus_tracker(%L)', tests.uid('tracker_a2')), 'trackers: the admin unlocks it');
select is((select b -> 'tracker' ->> 'locked' from jsonb_array_elements(public.admin_school_bus_list(tests.uid('school_a')) -> 'buses') b
            where b ->> 'name' = 'Bus 2'), 'false', 'trackers: no longer locked');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'bus_trackers' and row_id = tests.uid('tracker_a2')::text
                    and note = 'Tracker unlocked after wrong secrets'), 'trackers: Unlock is in the audit log');
:login('admin_a');
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report_ingest(tests.uid('tracker_a2'), repeat('a2', 32), 18.0127, -76.7969, null, null, now() + interval '1 second') ->> 'stored', 'true',
          'trackers: after Unlock the right secret works again');
reset role;

-- Remove tracker (the Checkpoint 4 function), audited.
:login('admin_a');
select lives_ok(format('select public.revoke_bus_tracker(%L)', (select r ->> 'tracker_id' from reg33)), 'trackers › the admin removes a tracker');
select is(public.admin_school_bus_list(tests.uid('school_a')) -> 'buses' -> 2 -> 'tracker', 'null'::jsonb, 'trackers: the bus shows No tracker');
:postgres
set local role service_role;
select is(public.tracker_report_ingest((select (r ->> 'tracker_id')::uuid from reg33), (select r ->> 'secret' from rep33), 18.0127, -76.7969) ->> 'error',
          'not_allowed', 'trackers: a removed tracker can no longer report');
reset role;

-- =====================================================================
-- a bus_id is never authority (decision 237)
-- =====================================================================
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report_ingest(tests.uid('tracker_a1'), repeat('a1', 32), 18.0130, -76.7972, null, 20, now() + interval '2 seconds',
                                       tests.uid('bus_a2'), null, true) ->> 'bus_id_ignored', 'true',
          'bus_id › a report naming another bus has that bus_id ignored');
reset role;
select is((select lat from public.bus_positions where bus_id = tests.uid('bus_a1')), 18.013000::numeric, 'bus_id: the position goes to the tracker''s own bus');
select isnt((select lat from public.bus_positions where bus_id = tests.uid('bus_a2')), 18.013000::numeric, 'bus_id: never to the bus it named');
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report_ingest(tests.uid('tracker_a1'), repeat('a1', 32), 18.0131, -76.7972, null, 20, now() + interval '3 seconds',
                                       tests.uid('bus_a1'), null, true) ->> 'bus_id_ignored', 'false', 'bus_id: its own bus_id is accepted as a match');
delete from public.rate_limit_counters where bucket = 'bus_tracker';
select is(public.tracker_report_ingest(tests.uid('tracker_a1'), repeat('a1', 32), 18.0132, -76.7972, null, 20, now() + interval '4 seconds',
                                       null, null, true) ->> 'bus_id_ignored', 'true', 'bus_id: a bus_id that is not an id (like "Bus 9") is ignored');
select is(public.tracker_report_ingest(tests.uid('no_tracker'), repeat('a1', 32), 18.0132, -76.7972, null, 20, null, tests.uid('bus_a1'), null, true) ->> 'error',
          'not_allowed', 'bus_id: a bus_id with no tracker is refused');
reset role;

-- =====================================================================
-- Bus settings: the school switch and the Live minutes
-- =====================================================================
:login('admin_a', 'aal1');
select throws_ok(format('select public.set_school_bus_settings(%L, false, 5)', tests.uid('school_a')), 'PT403', 'not_allowed', 'settings › changing them needs the authenticator code');
:login('admin_a');
select throws_ok(format('select public.set_school_bus_settings(%L, true, 4)', tests.uid('school_a')), 'PT400', 'invalid_input', 'settings: only 2, 3, 5 or 10 minutes');
select lives_ok(format('select public.set_school_bus_settings(%L, true, 5)', tests.uid('school_a')), 'settings: the admin sets 5 minutes');
:login('parent_a1');
select is((public.school_buses(tests.uid('school_a')) ->> 'live_minutes')::int, 5, 'settings: the families'' Map uses the school''s 5 minutes');
:login('admin_a');
select lives_ok(format('select public.set_school_bus_settings(%L, false, 5)', tests.uid('school_a')), 'settings › the admin turns bus tracking off');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'school_settings' and row_id = tests.uid('school_a')::text and action = 'update'),
          'settings: the change is in the audit log');
:login('admin_a');
select is((select count(*)::int from public.bus_positions where school_id = tests.uid('school_a')), 0, 'settings: the school''s bus positions are cleared');
:login('parent_a1');
select is((public.school_buses(tests.uid('school_a')) ->> 'school_tracking_on')::boolean, false, 'settings: the Map hears tracking is off');
select is((select count(*)::int from jsonb_array_elements(public.school_buses(tests.uid('school_a')) -> 'buses') b where b -> 'position' <> 'null'::jsonb), 0,
          'settings: and shows no bus position');
:postgres
delete from public.rate_limit_counters where bucket = 'bus_tracker';
set local role service_role;
select is(public.tracker_report_ingest(tests.uid('tracker_a1'), repeat('a1', 32), 18.0127, -76.7969, null, null, now() + interval '5 seconds') ->> 'error',
          'tracking_off', 'settings: tracker reports are refused while it is off');
reset role;
:login('admin_a');
select lives_ok(format('select public.set_school_bus_settings(%L, true, 3)', tests.uid('school_a')), 'settings: and back on');

-- =====================================================================
-- routes: stops in order, a road line, times
-- =====================================================================
:login('admin_a');
select throws_ok(format('select public.save_route(%L, null, %L, %L, %L, %L, %L, %L)', tests.uid('school_a'), tests.uid('bus_a2'), 'Evening', 'from_school',
                        '16:00', '15:00', '[{"name":"Gate","lat":18.0127,"lng":-76.7969}]'), 'PT400', 'invalid_input', 'routes › arrival before departure is refused');
select throws_ok(format('select public.save_route(%L, null, %L, %L, %L, null, null, %L)', tests.uid('school_a'), tests.uid('bus_a2'), 'Evening', 'from_school', '[]'),
                 'PT400', 'invalid_input', 'routes: a route needs a stop');
select throws_ok(format('select public.save_route(%L, null, %L, %L, %L, null, null, %L)', tests.uid('school_a'), tests.uid('bus_a2'), 'Evening', 'from_school',
                        '[{"name":"New York","lat":40.71,"lng":-74.0}]'), 'PT400', 'invalid_input', 'routes: a stop must be on Jamaica');
create temp table route33 on commit drop as
  select public.save_route(tests.uid('school_a'), null, tests.uid('bus_a2'), 'Constant Spring evening', 'from_school', '15:15', '16:00',
    '[{"name":"School gate","lat":18.0127,"lng":-76.7969,"planned_time":"15:15"},{"name":"Demo Plaza","lat":18.0300,"lng":-76.7950,"planned_time":"15:30"}]',
    '[[18.0127,-76.7969],[18.0200,-76.7960],[18.0300,-76.7950]]') as id;
grant select on route33 to authenticated, service_role;
select is((select string_agg(name, ' > ' order by seq) from public.route_stops where route_id = (select id from route33)), 'School gate > Demo Plaza',
          'routes › the stops are saved in order');
select is((select jsonb_array_length(path) from public.bus_routes where id = (select id from route33)), 3, 'routes: with the road line');
select is((select run_starts::text || '-' || run_ends::text from public.bus_routes where id = (select id from route33)), '15:15:00-16:00:00', 'routes: and the times');
select throws_ok(format('select public.save_route(%L, %L, %L, %L, %L, null, null, %L, %L)', tests.uid('school_a'), (select id from route33), tests.uid('bus_a2'),
                        'Constant Spring evening', 'from_school', '[{"name":"School gate","lat":18.0127,"lng":-76.7969}]', '[[18.05,-76.79],[18.04,-76.79]]'),
                 'PT400', 'invalid_input', 'routes: a line that doesn''t start at the school (going home) is refused, in plain words');
-- Reordering keeps each stop's id.
select lives_ok(format('select public.save_route(%L, %L, %L, %L, %L, null, null, %L)', tests.uid('school_a'), (select id from route33), tests.uid('bus_a2'),
                       'Constant Spring evening', 'from_school',
                       (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'lat', lat, 'lng', lng) order by seq desc) from public.route_stops where route_id = (select id from route33))),
                'routes: the admin swaps the two stops');
select is((select string_agg(name, ' > ' order by seq) from public.route_stops where route_id = (select id from route33)), 'Demo Plaza > School gate', 'routes: in the new order');
select is((select count(*)::int from public.route_stops where route_id = (select id from route33)), 2, 'routes: no stop doubled');
-- A stop families use cannot be taken out.
select throws_ok(format('select public.save_route(%L, %L, %L, %L, %L, null, null, %L)', tests.uid('school_a'), tests.uid('route_a2'), tests.uid('bus_a2'),
                        'Constant Spring morning', 'to_school', '[{"name":"School gate","lat":18.0127,"lng":-76.7969}]'),
                 'PT400', 'invalid_input', 'routes › a stop families use cannot be removed');
select is((select count(*)::int from public.route_stops where route_id = tests.uid('route_a2')), 2, 'routes: and nothing changed');
select ok(public.admin_route(tests.uid('route_a2'))::text !~ '(Parentone|Parenttwo|Sasha|pupil|student_id)', 'routes: the editor never shows a child');
select is((select s ->> 'in_use' from jsonb_array_elements(public.admin_route(tests.uid('route_a2')) -> 'stops') s where s ->> 'name' = 'Demo Stop Three'), 'true',
          'routes: it only says the stop is in use');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'route_stops' and action = 'create'), 'routes: stop changes are in the audit log');
:login('admin_a');
-- R5 points to Bus settings, where Add tracker lives.
:postgres
update public.bus_trackers set revoked_at = now() where bus_id = tests.uid('bus_a2') and revoked_at is null;
:login('admin_a');
select ok(exists (select 1 from jsonb_array_elements(public.admin_route((select id from route33)) -> 'readiness' -> 'problems') p
                   where p ->> 'rule' = 'R5' and p ->> 'message' ~ 'Bus settings'), 'routes: R5 (no tracker) points to Bus settings');
select lives_ok(format('select public.retire_route(%L)', (select id from route33)), 'routes › the admin retires a route');
select is((select active from public.bus_routes where id = (select id from route33)), false, 'routes: it is closed');

-- Retiring a bus.
select lives_ok(format('select public.retire_bus(%L)', (select id from bus33)), 'retire › the admin retires a bus');
select is((select active from public.buses where id = (select id from bus33)), false, 'retire: it is no longer active');
:login('parent_a1');
select is((select count(*)::int from jsonb_array_elements(public.school_buses(tests.uid('school_a')) -> 'buses') b where b ->> 'number' = 'Bus 9A'), 0,
          'retire: families no longer see it');

-- =====================================================================
-- exports: off for launch (owner's answer 2, 28 December 2026)
-- =====================================================================
:postgres
select is((select staff_exports_on from public.app_settings where id), false, 'exports › staff downloads of class lists and marks are off');
select throws_ok('update public.app_settings set staff_exports_on = true where id', '23514', null,
                 'exports: the switch cannot be turned on without a new migration (after the attorney''s review)');
select throws_ok('select private.require_staff_exports()', 'PT403', 'feature_off', 'exports: any export function is refused on the server');
:login('teacher_a1');
select is(public.staff_exports_status() ->> 'on', 'false', 'exports: the app is told they are off');
:postgres
select is_empty($$
  select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname ~* '(export|csv|xlsx|excel|spreadsheet|download|class_list|mark_sheet|gradebook)'
     -- term_report_download: one family's own term report PDF (decision 83), kept.
     -- report_class_list: the form teacher's on-screen list of report cards to write, not a file.
     and p.proname not in ('term_report_download', 'staff_exports_status', 'report_class_list')$$,
  'exports: no function that downloads class lists, marks or a gradebook exists (the family''s own term report PDF stays)');

select * from finish();
rollback;
