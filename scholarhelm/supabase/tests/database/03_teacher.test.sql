-- Test 03: a teacher sees and changes only the classes they teach.
-- teacher_a1 teaches 7A (13 pupils); teacher_a2 teaches 8B (1 pupil).
begin;
\ir _fixture.sql
select * from no_plan();

:login('teacher_a2');
select results_eq('select id from public.pupil_list()', $$values (tests.uid('student_a2'))$$,
                  'teacher of 8B: sees only the 8B student');
select is_empty('select 1 from public.students',
                'lists › staff read no names from the students table directly (only through logged lists)');
select is_empty($$select 1 from public.students where class_id = tests.uid('class_7a')$$,
                'teacher of 8B: cannot read students of 7A (a class that is not theirs)');
:reader
select is_empty($$select 1 from public.attendance_marks where student_id = tests.uid('student_a1')$$,
                'teacher of 8B: cannot read 7A attendance');
:unreader
:reader
select is_empty($$select 1 from public.marks where student_id = tests.uid('student_a1')$$,
                'teacher of 8B: cannot read 7A marks');
:unreader
select is_empty($$select 1 from public.profiles where id = tests.uid('parent_a1')$$,
                'teacher of 8B: cannot read the profile of a 7A parent');
select is_empty($$select 1 from public.profiles where id = tests.uid('parent_a2')$$,
                'lists › staff read no other person''s profile directly, not even their own pupil''s parent (only through logged lists)');

-- Tampered requests: another class's id.
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date, '[]')$$,
                 'PT403', 'not_allowed', 'teacher of 8B: register for 7A is refused');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'score', 50)))$$,
                 'PT403', 'not_allowed', 'teacher of 8B: marks for a 7A test are refused');
select throws_ok($$select public.create_assessment(tests.uid('cs_7a_math'), tests.uid('term_a'), 'Sneaky test', 'test', 10)$$,
                 'PT403', 'not_allowed', 'teacher of 8B: cannot create an assessment for 7A');
select throws_ok($$select public.report_incident(tests.uid('student_a1'), now(), 'Behaviour', 'Not my student')$$,
                 'PT403', 'not_allowed', 'teacher of 8B: cannot report an incident about a 7A pupil');

-- Direct writes are impossible.
select throws_ok($$update public.marks set score = 50 where id = tests.uid('mark_a2')$$, '42501', null,
                 'teacher: cannot change a mark directly (must use the function)');
select throws_ok($$delete from public.attendance_marks$$, '42501', null, 'teacher: cannot delete attendance directly');

-- Confidential and admin-only
select throws_ok('select * from public.counsellor_notes', '42501', null, 'teacher: cannot read counsellor notes');
select throws_ok($$select * from public.read_counsellor_notes(tests.uid('student_a2'))$$, 'PT403', 'not_allowed',
                 'teacher (not counsellor): read_counsellor_notes refused');
:reader
select is_empty($$select 1 from public.incidents where reported_by <> auth.uid()$$,
                'teacher: cannot read incident reports written by other teachers');
:unreader
select is_empty('select 1 from public.payments', 'teacher (not fees clerk): cannot read payments');
select throws_ok($$select * from public.audit_search(tests.uid('school_a'))$$, 'PT403', 'not_allowed',
                 'teacher: cannot search the audit log');

-- ---------------------------------------------------------------
-- The 10-second register, done properly by the 7A teacher.
-- ---------------------------------------------------------------
:login('teacher_a1');
select is((select count(*)::int from public.pupil_list()), 13, 'teacher of 7A: sees the 13 pupils of 7A');

create temp table reg on commit drop as
select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date,
         jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'status', 'absent'),
                           jsonb_build_object('student_id', tests.uid('pupil_a1'), 'status', 'late', 'minutes_late', 12)),
         'day', null, tests.uid('event-1')) as r;
select is((select (r ->> 'changed')::int from reg), 13, 'register: all 13 pupils get a mark from one call');
:reader
select is((select count(*)::int from public.attendance_marks m join public.attendance_registers g on g.id = m.register_id
            where g.register_date = (now() at time zone 'America/Jamaica')::date and m.status = 'present'), 11,
          'register: the 11 not listed are marked present');
:unreader

-- Offline re-send of the same tap: ignored, nothing duplicated.
select is((public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date, '[]', 'day', 1, tests.uid('event-1')) ->> 'duplicate')::boolean,
          true, 'register: the same offline send twice is recognised and ignored');

-- A stale edit never silently overwrites.
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date, '[]', 'day', 99, tests.uid('event-2'))$$,
                 'PT409', 'conflict', 'register: a change based on an old version is refused (conflict)');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date, '[]', 'day', null, tests.uid('event-3'))$$,
                 'PT409', 'conflict', 'register: a second "first" register for the same day is refused (conflict)');

-- Input validation.
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date + 1, '[]')$$,
                 'PT400', 'invalid_input', 'register: a future date is refused');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), '2026-12-01', jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a2'), 'status', 'absent')))$$,
                 'PT403', 'not_allowed', 'register: a student from another class in the list is refused');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date - 2, jsonb_build_array(jsonb_build_object('student_id', tests.uid('pupil_a3'), 'status', 'absent', 'minutes_late', 5)))$$,
                 'PT400', 'invalid_input', 'register: minutes late on an absent pupil is refused');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date - 2, '[{"student_id":"not-a-uuid","status":"absent"}]')$$,
                 'PT400', 'invalid_input', 'register: a malformed student id is refused');

-- Parents of absent or late pupils are told.
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'attendance_absent'), 1,
          'register: the absent pupil''s parent gets an in-app alert');
select is((select count(*)::int from public.notifications where kind like 'attendance_%' and user_id = tests.uid('parent_a2')), 0,
          'register: parents of other classes get nothing');

-- Correct a mark: old value kept in the audit log.
:login('teacher_a1');
:reader
select lives_ok($$select public.correct_attendance(
    (select m.id from public.attendance_marks m join public.attendance_registers g on g.id = m.register_id
      where m.student_id = tests.uid('student_a1') and g.register_date = (now() at time zone 'America/Jamaica')::date),
    'present', 'Arrived after the register was taken', 1)$$,
  'teacher: can correct today''s mark with a reason');
:unreader
:postgres
select ok(exists (select 1 from public.audit_log a where a.table_name = 'attendance_marks' and a.action = 'update'
                   and a.old_data ->> 'status' = 'absent' and a.new_data ->> 'status' = 'present'
                   and a.note = 'Arrived after the register was taken' and a.actor_user_id = tests.uid('teacher_a1')),
          'audit: the correction is logged with old value, new value, reason and who did it');

-- Marks: own subject only, score within the maximum, conflicts reported.
:login('teacher_a1');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), jsonb_build_array(jsonb_build_object('student_id', tests.uid('pupil_a1'), 'score', 51)))$$,
                 'PT400', 'invalid_input', 'marks: a score above the maximum (50) is refused');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), jsonb_build_array(jsonb_build_object('student_id', tests.uid('pupil_a1'), 'score', -1)))$$,
                 'PT400', 'invalid_input', 'marks: a negative score is refused');
select is((public.upsert_marks(tests.uid('assess_7a'), jsonb_build_array(jsonb_build_object('student_id', tests.uid('pupil_a1'), 'score', 33))) ->> 'saved')::int,
          1, 'marks: a valid new mark is saved');
select is(jsonb_array_length(public.upsert_marks(tests.uid('assess_7a'),
            jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'score', 45, 'expected_version', 7))) -> 'conflicts'),
          1, 'marks: an edit based on an old version comes back as a conflict, not saved');
:reader
select results_eq($$select score from public.marks where id = tests.uid('mark_a1')$$, $$values (40.00::numeric)$$,
                  'marks: the conflicting edit did not overwrite the existing mark');
:unreader

-- Teachers cannot use admin-only correction.
select throws_ok($$select public.admin_change_mark(tests.uid('mark_a1'), 10, 'Because', 1)$$, 'PT403', 'not_allowed',
                 'teacher: admin_change_mark is refused');

-- A teacher of school A sees nothing of school B.
select tests.count_visible('teacher_a1', tests.uid('school_b'));
:postgres
select is((select count(*)::int from tests.findings where who = 'teacher_a1' and rows_seen > 0 and table_name <> 'privacy_notices'), 0,
          'teacher of school A: sees no rows of school B in any table');

-- A deactivated teacher loses access at once.
update public.memberships set active = false where id = tests.uid('m:teacher_a1');
:login('teacher_a1');
select is((select count(*)::int from public.students), 0, 'deactivated teacher: sees no students');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), '2026-12-03', '[]')$$, 'PT403', 'not_allowed',
                 'deactivated teacher: cannot take a register');

select * from finish();
rollback;
