-- Test 04: a student sees only themselves and can change nothing that
-- matters. The Bus Driver role was removed in Checkpoint 4 (27 December
-- 2026, the owner: hardware GPS trackers replace it): a former driver
-- gets nothing, and the driver's functions no longer exist.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Student
-- ---------------------------------------------------------------
:login('student_a1', 'aal1');
select results_eq('select id from public.students', $$values (tests.uid('student_a1'))$$, 'student: sees only themselves');
:reader
select results_eq('select student_id from public.marks', $$values (tests.uid('student_a1'))$$, 'student: sees only their own marks');
:unreader
:reader
select is((select count(*)::int from public.attendance_marks where student_id <> tests.uid('student_a1')), 0,
          'student: sees no other pupil''s attendance');
:unreader
select is_empty('select 1 from public.conversations', 'student: no access to conversations');
select is_empty('select 1 from public.messages', 'student: no access to messages');
select is_empty('select 1 from public.guardian_links', 'student: cannot read guardian links');
:reader
select is_empty('select 1 from public.incidents', 'student: cannot read incident reports');
:unreader

-- Cannot change grades or attendance, directly or through functions.
select throws_ok($$update public.marks set score = 50 where student_id = tests.uid('student_a1')$$, '42501', null,
                 'student: cannot edit their own grade directly');
select throws_ok($$update public.attendance_marks set status = 'present' where student_id = tests.uid('student_a1')$$, '42501', null,
                 'student: cannot edit their own attendance directly');
select throws_ok($$insert into public.marks (school_id, assessment_id, student_id, score, updated_by)
                   values (tests.uid('school_a'), tests.uid('assess_7a'), tests.uid('student_a1'), 50, tests.uid('student_a1'))$$,
                 '42501', null, 'student: cannot insert a grade');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'score', 50)))$$,
                 'PT403', 'not_allowed', 'student: upsert_marks refused');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), '2026-12-01', '[]')$$, 'PT403', 'not_allowed',
                 'student: submit_register refused');
:reader
select throws_ok($$select public.correct_attendance((select id from public.attendance_marks limit 1), 'present', 'I was here', 1)$$,
                 'PT403', 'not_allowed', 'student: correct_attendance refused');
:unreader
select throws_ok($$select public.admin_change_mark(tests.uid('mark_a1'), 50, 'please', 1)$$, 'PT403', 'not_allowed',
                 'student: admin_change_mark refused');

-- No free-form messages to adults.
select throws_ok($$select public.start_conversation(tests.uid('student_a1'), 'Hi', 'Hello sir', tests.uid('m:teacher_a1'))$$,
                 'PT403', 'not_allowed', 'student: cannot start a conversation with a teacher');

-- Notices: students' and own class notices only.
select results_eq('select id from public.notices', $$values (tests.uid('notice_7a'))$$,
                  'student: sees their class notice, not the parents or staff notices');

-- ---------------------------------------------------------------
-- The removed Bus Driver role (Checkpoint 4)
-- ---------------------------------------------------------------
:postgres
select is((select count(*)::int from public.memberships where role = 'driver' and deleted_at is null), 0,
          'driver removed: no driver membership is active');
select throws_ok($$insert into public.memberships (user_id, school_id, role) values (tests.uid('outsider'), tests.uid('school_a'), 'driver')$$,
                 '23514', null, 'driver removed: the database refuses a new driver membership');
select is(to_regprocedure('public.start_trip(uuid, uuid)'), null, 'driver removed: no start_trip');
select is(to_regprocedure('public.driver_roster(uuid)'), null, 'driver removed: no driver roster');
select is(to_regprocedure('public.push_bus_position(uuid, numeric, numeric, numeric, numeric)'), null, 'driver removed: no position push from a phone');
select is(to_regprocedure('public.record_rider_event(uuid, uuid, public.rider_event_kind, timestamptz, uuid)'), null, 'driver removed: no check-on taps');
select is(to_regprocedure('public.raise_sos(uuid, numeric, numeric, text, uuid)'), null, 'driver removed: no Bus SOS');
select is(to_regprocedure('public.end_trip(uuid)'), null, 'driver removed: no end_trip');
select is(to_regprocedure('public.home_driver(uuid)'), null, 'driver removed: no driver Home');
select is(to_regclass('public.route_drivers'), null, 'driver removed: no route-driver table');

:login('driver_a');
select is_empty('select 1 from public.students', 'former driver: cannot read the students table');
select is_empty('select 1 from public.bus_routes', 'former driver: sees no route');
select is_empty('select 1 from public.route_riders', 'former driver: sees no rider');
select is_empty('select 1 from public.bus_positions', 'former driver: sees no bus position');
select is_empty('select 1 from public.guardian_links', 'former driver: cannot read guardian links');
select is_empty('select 1 from public.profiles where id <> auth.uid()', 'former driver: cannot read other people''s profiles');
select throws_ok(format('select public.school_buses(%L)', tests.uid('school_a')), 'PT403', 'not_allowed',
                 'former driver: cannot open the school''s live bus map');

select * from finish();
rollback;
