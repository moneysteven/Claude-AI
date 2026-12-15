-- Test 04: a student sees only themselves and can change nothing that
-- matters; a driver sees only their own route roster with minimal data.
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
-- Driver (driver_a drives route A1: riders student_a1 and pupil_a1)
-- ---------------------------------------------------------------
:login('driver_a');
select is_empty('select 1 from public.students', 'driver: cannot read the students table');
:reader
select is_empty('select 1 from public.marks', 'driver: cannot see grades');
:unreader
:reader
select is_empty('select 1 from public.attendance_marks', 'driver: cannot see attendance');
:unreader
select is_empty('select 1 from public.guardian_links', 'driver: cannot read guardian links');
select is_empty('select 1 from public.profiles where id <> auth.uid()', 'driver: cannot read other people''s profiles');
:reader
select is_empty('select 1 from public.incidents', 'driver: cannot see incidents');
:unreader
select results_eq('select id from public.bus_routes', $$values (tests.uid('route_a1'))$$, 'driver: sees only their own route');

:postgres
select hasnt_column('public', 'students', 'address', 'schema: students have no home address column at all');
select hasnt_column('public', 'students', 'medical_notes', 'schema: students have no health data column at all');

:login('driver_a');
create temp table trip on commit drop as select public.start_trip(tests.uid('route_a1'), gen_random_uuid()) as id;
select isnt((select id from trip), null, 'driver: can start today''s trip on their route');
select throws_ok($$select public.start_trip(tests.uid('route_a2'))$$, 'PT403', 'not_allowed',
                 'driver: cannot start a trip on someone else''s route');

-- Minimal roster: first name, stop, one emergency phone. Nothing else.
create temp table roster on commit drop as select * from public.driver_roster((select id from trip));
:postgres
select is((select string_agg(attname::text, ',' order by attnum) collate "C" from pg_attribute
             where attrelid = 'pg_temp.roster'::regclass and attnum > 0 and not attisdropped),
          'student_id,first_name,stop_seq,stop_name,emergency_phone,last_event' collate "C",
          'driver roster: only id, first name, stop, emergency phone and last event (no surname, grades, health or address)');
select is((select count(*)::int from roster), 2, 'driver roster: the 2 children on this route');
select is((select emergency_phone from roster where student_id = tests.uid('student_a1')), '+18765550101',
          'driver roster: the parent''s emergency phone is there');
select is_empty($$select 1 from roster where student_id = tests.uid('pupil_a2')$$, 'driver roster: no child from another route');

:login('driver_a2');
select throws_ok($$select * from public.driver_roster((select id from trip))$$, 'PT403', 'not_allowed',
                 'another driver: cannot read this trip''s roster');
select throws_ok($$select public.push_bus_position((select id from trip), 18.0, -76.8)$$, 'PT403', 'not_allowed',
                 'another driver: cannot push a position for this trip');

:login('driver_a');
select lives_ok($$select public.push_bus_position((select id from trip), 17.97, -76.87, 12)$$, 'driver: shares the bus position during the trip');
select throws_ok($$select public.push_bus_position((select id from trip), 17.98, -76.86, 12)$$, 'PT429', 'rate_limited',
                 'driver: a second position within 10 seconds is refused (battery and data saver)');
select throws_ok($$select public.push_bus_position((select id from trip), 40.7, -74.0)$$, 'PT400', 'invalid_input',
                 'driver: a position outside Jamaica is refused');
select is(public.record_rider_event((select id from trip), tests.uid('student_a1'), 'boarded', now(), tests.uid('tap-1')), true,
          'driver: marks a child on the bus');
select is(public.record_rider_event((select id from trip), tests.uid('student_a1'), 'boarded', now(), tests.uid('tap-1')), false,
          'driver: the same offline tap sent twice is stored once');
select throws_ok($$select public.record_rider_event((select id from trip), tests.uid('pupil_a2'), 'boarded', now(), gen_random_uuid())$$,
                 'PT403', 'not_allowed', 'driver: cannot check on a child from another route');

:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'bus_boarded'), 1,
          'parent: told once that their child boarded');

:login('parent_a1');
select is((select count(*)::int from public.bus_positions), 1, 'parent: can see the live position of their child''s bus');
:login('parent_a2');
select is((select count(*)::int from public.bus_positions), 0, 'other parent: cannot see a bus their child is not on');

-- SOS: alerts every admin and the parents of children on this bus.
:login('driver_a');
select isnt(public.raise_sos((select id from trip), 17.97, -76.87, 'Flat tyre near the stop', gen_random_uuid()), null,
            'driver: SOS goes through');
:postgres
select is((select count(*)::int from public.notifications where kind = 'sos' and user_id = tests.uid('admin_a')), 1, 'SOS: the school admin is alerted');
select is((select count(*)::int from public.notifications where kind = 'sos' and user_id = tests.uid('parent_a1')), 1,
          'SOS: the parent of a child on the bus is alerted');
select is((select count(*)::int from public.notifications where kind = 'sos' and user_id = tests.uid('parent_a2')), 0,
          'SOS: parents of children on other buses are not alerted');

-- Ending the trip stops sharing and deletes the position.
:login('driver_a');
select lives_ok($$select public.end_trip((select id from trip))$$, 'driver: ends the trip');
:postgres
select is((select count(*)::int from public.bus_positions where trip_id = (select id from trip)), 0,
          'end of trip: the bus position is deleted');
:login('driver_a');
select throws_ok($$select public.push_bus_position((select id from trip), 17.97, -76.87)$$, 'PT403', 'not_allowed',
                 'after the trip: location can no longer be sent');

select * from finish();
rollback;
