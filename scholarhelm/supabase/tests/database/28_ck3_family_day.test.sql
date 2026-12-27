-- Test 28: Checkpoint 3 of the owner's final locked design prompt (Sunday 27
-- December 2026), "SCREEN 1 - PARENT HOME". public.family_day gives a parent
-- one of their own children's school day (timetable times, today's register
-- mark, no-school days, the latest teacher note and the child's bus);
-- public.family_notes gives the child's teacher notes. Only the child's own
-- guardians can read either; both are logged and POST only.
begin;
\ir _fixture.sql
select * from no_plan();

-- Monday 30 November 2026 (in term A): 7A has two lessons; student_a1 was marked absent
-- that day by the fixture. A comment on the released Fractions test is the teacher note.
:postgres
insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room) values
  (tests.uid('school_a'), tests.uid('cs_7a_math'), 1, '07:48', '08:30', 'Room 12'),
  (tests.uid('school_a'), tests.uid('cs_7a_math'), 1, '14:30', '15:15', 'Room 12');
update public.marks set comment = 'Great improvement on fractions.' where id = tests.uid('mark_a1');

-- =====================================================================
-- family day › who can read it
-- =====================================================================
select is(has_function_privilege('anon', 'public.family_day(uuid, date)', 'execute'), false, 'family day › who: a signed-out visitor cannot call it');
select is(has_function_privilege('anon', 'public.family_notes(uuid)', 'execute'), false, 'family day: a signed-out visitor cannot read the notes');
select is((select provolatile from pg_proc where oid = 'public.family_day(uuid, date)'::regprocedure), 'v'::"char", 'family day: POST only (VOLATILE), so a GET cannot read it without a log entry');
select is((select provolatile from pg_proc where oid = 'public.family_notes(uuid)'::regprocedure), 'v'::"char", 'family day: the notes are POST only too');
select is(has_function_privilege('authenticated', 'private.ck3_teacher_notes(uuid, int, timestamptz)', 'execute'), false, 'family day: the private note reader cannot be called from the browser');
select is(has_function_privilege('authenticated', 'private.ck3_no_school(uuid, date)', 'execute'), false, 'family day: the private school-day check cannot be called from the browser');

:login('parent_a2');
select throws_ok(format('select public.family_day(%L, %L)', tests.uid('student_a1'), '2026-11-30'), 'PT403', 'not_allowed', 'family day › who: another parent at the same school cannot read the child');
select throws_ok(format('select public.family_notes(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'family day: nor the child''s notes');
:login('teacher_a1');
select throws_ok(format('select public.family_day(%L, %L)', tests.uid('student_a1'), '2026-11-30'), 'PT403', 'not_allowed', 'family day: a teacher uses their own screens, not the parent''s');
:login('student_a1');
select throws_ok(format('select public.family_day(%L, %L)', tests.uid('student_a1'), '2026-11-30'), 'PT403', 'not_allowed', 'family day: the student cannot call the parent''s function');
:login('parent_b');
select throws_ok(format('select public.family_day(%L, %L)', tests.uid('student_a1'), '2026-11-30'), 'PT403', 'not_allowed', 'family day: a parent at another school cannot read the child');

-- =====================================================================
-- family day › the school day
-- =====================================================================
:login('parent_a1');
select throws_ok(format('select public.family_day(%L, %L)', tests.uid('student_a1'), (current_date + 800)::text), 'PT400', 'invalid_input', 'family day: a date more than a year away is refused');
select throws_ok(format('select public.family_day(%L, null)', tests.uid('student_a1')), 'PT400', 'invalid_input', 'family day: a missing date is refused');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'student' ->> 'school', 'Demo High School', 'family day › the day: the child''s own school name');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'student' ->> 'grade', '7', 'family day: the child''s grade (for "Sasha · Gr 7")');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'student' ->> 'first_name', 'Sasha', 'family day: the child''s first name');
select is((public.family_day(tests.uid('student_a1'), '2026-11-30') ->> 'school_day')::boolean, true, 'family day: a Monday in term is a school day');
select is(jsonb_array_length(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'lessons'), 2, 'family day: both lessons that Monday');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'lessons' -> 0 ->> 'starts_at', '07:48:00', 'family day: the arc starts at the first lesson (7:48)');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'lessons' -> 1 ->> 'ends_at', '15:15:00', 'family day: and ends at the last (3:15)');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'lessons' -> 0 ->> 'room', 'Room 12', 'family day: the room comes from the timetable');
select is(public.family_day(tests.uid('student_a1'), '2026-12-01') -> 'lessons', '[]'::jsonb, 'family day: no timetable on Tuesday = no times (nothing invented)');

-- No school
select is(public.family_day(tests.uid('student_a1'), '2026-11-28') ->> 'reason', 'weekend', 'family day › no school: a Saturday is the weekend');
select is(public.family_day(tests.uid('student_a1'), '2026-11-28') -> 'lessons', '[]'::jsonb, 'family day: no lessons at the weekend');
select is(public.family_day(tests.uid('student_a1'), '2026-12-25') ->> 'reason', 'holiday', 'family day: Christmas Day is a public holiday');
select is(public.family_day(tests.uid('student_a1'), '2026-12-25') ->> 'reason_name', 'Christmas Day', 'family day: with its name');
select is(public.family_day(tests.uid('student_a1'), '2026-12-22') ->> 'reason', 'term_break', 'family day: after the term ends it is between terms');
select is(public.family_day(tests.uid('student_a1'), '2026-11-27') ->> 'next_school_day', '2026-11-30', 'family day: the next school day after a Friday is the Monday');
:postgres
insert into public.calendar_events (school_id, title, starts_at, ends_at, all_day, audience, created_by, kind)
values (tests.uid('school_a'), 'Mid-term break', '2026-12-02 08:00-05', '2026-12-02 15:00-05', true, 'everyone', tests.uid('admin_a'), 'holiday');
:login('parent_a1');
select is(public.family_day(tests.uid('student_a1'), '2026-12-02') ->> 'reason_name', 'Mid-term break', 'family day: a school holiday on the school calendar');
select is(public.family_day(tests.uid('student_a1'), '2026-12-01') ->> 'next_school_day', '2026-12-03', 'family day: the next school day skips the school holiday');

-- =====================================================================
-- family day › the register
-- =====================================================================
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'mark' ->> 'status', 'absent', 'family day › register: the mark from that day''s register');
select ok(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'mark' ->> 'register_at' is not null, 'family day: when the register was taken');
select is(public.family_day(tests.uid('student_a1'), '2026-11-26') -> 'mark', 'null'::jsonb, 'family day: no register that day = no mark');
:postgres
update public.attendance_marks set status = 'late', minutes_late = 12
 where student_id = tests.uid('student_a1') and register_id = tests.uid('reg_7a_past');
:login('parent_a1');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'mark' ->> 'minutes_late', '12', 'family day: late, with the minutes late');

-- =====================================================================
-- family day › teacher note and bus
-- =====================================================================
select is(public.family_day(tests.uid('student_a1'), current_date) -> 'note' ->> 'text', 'Great improvement on fractions.', 'family day › note: the latest teacher comment');
select is(public.family_day(tests.uid('student_a1'), current_date) -> 'note' ->> 'subject', 'Mathematics', 'family day: with its subject');
select ok(length(public.family_day(tests.uid('student_a1'), current_date) -> 'note' ->> 'teacher') > 0, 'family day: and the teacher''s name');
select is(public.family_day(tests.uid('student_a1'), current_date - 30) -> 'note', 'null'::jsonb, 'family day: a past day never shows a note written later');
select is(jsonb_array_length(public.family_notes(tests.uid('student_a1'))), 1, 'family day: the Notes tab lists the child''s notes');
:postgres
update public.assessments set released_at = null, released_by = null where id = tests.uid('assess_7a');
:login('parent_a1');
select is(public.family_day(tests.uid('student_a1'), current_date) -> 'note', 'null'::jsonb, 'family day: a comment on a mark that is not released yet stays hidden');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'bus' ->> 'bus', 'Bus 1', 'family day › bus: the child''s bus');
select is(public.family_day(tests.uid('student_a1'), '2026-11-30') -> 'bus' ->> 'trip_status', null, 'family day: no trip that day = no status (never a made-up "On time")');
:login('parent_a2');
select is(public.family_day(tests.uid('student_a2'), '2026-11-30') -> 'bus', 'null'::jsonb, 'family day: a child with no bus has no bus row');

-- =====================================================================
-- family day › logged
-- =====================================================================
:postgres
select ok((select count(*) from public.audit_log where action = 'list_open' and table_name = 'family_day' and actor_user_id = tests.uid('parent_a1')) > 0,
          'family day › logged: each read is in the audit log');
select ok((select count(*) from public.audit_log where action = 'list_open' and table_name = 'family_notes' and actor_user_id = tests.uid('parent_a1')) > 0,
          'family day: each notes read is in the audit log');

select * from finish();
rollback;
