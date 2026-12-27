-- Test 30: Checkpoint 5 of the owner's final locked design prompt (Sunday 27
-- December 2026), "SCREEN 3 - PROGRESS". public.family_progress gives a child's
-- own guardians, and the student themselves, the term average, the subject
-- averages with every piece of RELEASED work and its topics, the trend, the
-- term's attendance and the Teacher Spotlight, with the school's own colour
-- cut-offs. public.set_assessment_topic lets the subject's teacher name the topic
-- of a piece of work. Unreleased marks are never counted or shown.
begin;
\ir _fixture.sql
select * from no_plan();

-- The fixture: student_a1 (Sasha, 7A) has one released Mathematics test, 40 / 50 = 80%,
-- and was marked absent on Monday 30 November 2026. Term A runs 1 September to 18 December 2026.
:postgres
update public.assessments set released_at = '2026-09-20 10:00-05' where id = tests.uid('assess_7a');

-- =====================================================================
-- progress › who can read it
-- =====================================================================
select is(has_function_privilege('anon', 'public.family_progress(uuid)', 'execute'), false, 'progress › who: a signed-out visitor cannot call it');
select is(has_function_privilege('anon', 'public.set_assessment_topic(uuid, text)', 'execute'), false, 'progress: a signed-out visitor cannot set a topic');
select is((select provolatile from pg_proc where oid = 'public.family_progress(uuid)'::regprocedure), 'v'::"char", 'progress: POST only (VOLATILE), so a GET cannot read it without a log entry');
select is((select prosecdef from pg_proc where oid = 'public.family_progress(uuid)'::regprocedure), true, 'progress: it checks the caller itself (security definer)');
select is(has_function_privilege('authenticated', 'private.ck5_mean_of_subjects(jsonb)', 'execute'), false, 'progress: the private averaging helper cannot be called from the browser');

:login('parent_a2');
select throws_ok(format('select public.family_progress(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'progress › who: another parent at the same school cannot read the child');
:login('teacher_a1');
select throws_ok(format('select public.family_progress(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'progress: a teacher uses the gradebook, not the family screen');
:login('parent_b');
select throws_ok(format('select public.family_progress(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'progress: a parent at another school cannot read the child');
:login('admin_b');
select throws_ok(format('select public.family_progress(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'progress: another school''s admin cannot read the child');
:login('student_a1');
select throws_ok(format('select public.family_progress(%L)', tests.uid('student_a2')), 'PT403', 'not_allowed', 'progress: a student cannot read another student');
select lives_ok(format('select public.family_progress(%L)', tests.uid('student_a1')), 'progress: a student reads their own progress');
:login('parent_a1');
select throws_ok('select public.family_progress(null)', 'PT403', 'not_allowed', 'progress: no child, no answer');

-- =====================================================================
-- progress › the numbers
-- =====================================================================
select is(public.family_progress(tests.uid('student_a1')) -> 'student' ->> 'school', 'Demo High School', 'progress › numbers: the child''s own school name (the header, right)');
select is(public.family_progress(tests.uid('student_a1')) -> 'student' ->> 'first_name', 'Sasha', 'progress: the child''s first name (the header, left)');
select is(public.family_progress(tests.uid('student_a1')) -> 'term' ->> 'no', '1', 'progress: the school''s current term ("Term 1")');
select is((public.family_progress(tests.uid('student_a1')) ->> 'term_average')::int, 80, 'progress: the term average is the released work (40 / 50 = 80%)');
select is((public.family_progress(tests.uid('student_a1')) ->> 'subject_count')::int, 1, 'progress: one subject');
select is(public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 ->> 'subject', 'Mathematics', 'progress: the subject''s name');
select is((public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 ->> 'average')::int, 80, 'progress: the subject average');
select is(public.family_progress(tests.uid('student_a1')) -> 'cutoffs', '{"grade": {"good": 75, "watch": 55}, "attendance": {"good": 75, "watch": 55}}'::jsonb,
          'progress: no cut-offs saved = the owner''s 75 and 55 (the legend is built from these)');
select is(public.family_progress(tests.uid('student_a1')) ->> 'trend', null, 'progress: no work from the second half of the term = no trend (nothing invented)');
select is(public.family_progress(tests.uid('student_a1')) -> 'attendance' ->> 'percent', '0', 'progress: attendance this term (absent on the only register day)');

-- Unreleased marks are never counted or shown.
:postgres
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by, topic) values
  (tests.uid('assess_7a_late'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Word problems quiz', 'classwork', 20, tests.uid('teacher_a1'), 'Word problems');
insert into public.marks (school_id, assessment_id, student_id, score, comment, updated_by) values
  (tests.uid('school_a'), tests.uid('assess_7a_late'), tests.uid('student_a1'), 4, 'Practise these at home.', tests.uid('teacher_a1'));
:login('parent_a1');
select is((public.family_progress(tests.uid('student_a1')) ->> 'term_average')::int, 80, 'progress › not released: an unreleased mark does not change the average');
select is(jsonb_array_length(public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 -> 'items'), 1, 'progress: and it is not listed');
select ok(strpos(public.family_progress(tests.uid('student_a1'))::text, 'Word problems') = 0, 'progress: not even its title or topic');
select is(public.family_progress(tests.uid('student_a1')) ->> 'spotlight', null, 'progress: nor its comment');

-- Released in the second half of the term: 4 / 20 = 20%.
:postgres
update public.assessments set released_at = '2026-11-20 10:00-05', released_by = tests.uid('teacher_a1') where id = tests.uid('assess_7a_late');
:login('parent_a1');
select is((public.family_progress(tests.uid('student_a1')) ->> 'term_average')::int, 50, 'progress › released: the average now counts it ((80 + 20) / 2)');
select is(jsonb_array_length(public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 -> 'items'), 2, 'progress: both pieces of work are listed');
select is(public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 -> 'items' -> 0 ->> 'title', 'Word problems quiz', 'progress: newest work first');
select is((public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 -> 'items' -> 0 ->> 'percent')::int, 20, 'progress: each piece has its whole-number percentage');
select is((public.family_progress(tests.uid('student_a1')) -> 'trend' ->> 'points')::int, -30,
          'progress › trend: the term average now (50) minus the average from the first half of the term (80)');
select is(public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 -> 'topics' -> 0, '{"topic": "Word problems", "average": 20, "count": 1}'::jsonb,
          'progress › topics: the weakest topic comes first, with its average');
select is(public.family_progress(tests.uid('student_a1')) -> 'subjects' -> 0 -> 'topics' -> 1 ->> 'topic', null, 'progress: work with no topic is grouped on its own ("Other work")');
select is(public.family_progress(tests.uid('student_a1')) ->> 'spotlight', null, 'progress › spotlight: a comment on a mark under Good is not a spotlight');

-- A comment on a Good mark is the spotlight, with the teacher and subject.
:postgres
update public.marks set comment = 'Sasha explained her method to the class.' where id = tests.uid('mark_a1');
:login('parent_a1');
select is(public.family_progress(tests.uid('student_a1')) -> 'spotlight' ->> 'text', 'Sasha explained her method to the class.', 'progress › spotlight: the latest comment on a Good mark');
select is(public.family_progress(tests.uid('student_a1')) -> 'spotlight' ->> 'subject', 'Mathematics', 'progress: with its subject');
select is(public.family_progress(tests.uid('student_a1')) -> 'spotlight' ->> 'teacher', 'Terry Formseven', 'progress: and the teacher who wrote it');

-- Attendance: a present day and an excused day (excused days are left out, as on Home).
:postgres
insert into public.attendance_registers (id, school_id, class_id, register_date, taken_by) values
  (tests.uid('reg_7a_d2'), tests.uid('school_a'), tests.uid('class_7a'), '2026-12-01', tests.uid('teacher_a1')),
  (tests.uid('reg_7a_d3'), tests.uid('school_a'), tests.uid('class_7a'), '2026-12-02', tests.uid('teacher_a1')),
  (tests.uid('reg_7a_old'), tests.uid('school_a'), tests.uid('class_7a'), '2026-08-20', tests.uid('teacher_a1'));
insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by) values
  (tests.uid('school_a'), tests.uid('reg_7a_d2'), tests.uid('student_a1'), 'late', tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('reg_7a_d3'), tests.uid('student_a1'), 'excused', tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('reg_7a_old'), tests.uid('student_a1'), 'present', tests.uid('teacher_a1'));
:login('parent_a1');
select is(public.family_progress(tests.uid('student_a1')) -> 'attendance', '{"days": 2, "percent": 50}'::jsonb,
          'progress › attendance: this term only, late counts as present, excused days left out');

-- The school's own cut-offs come back, so the screen colours with them.
:login('admin_a');
select lives_ok(format('select public.set_colour_cutoffs(%L, 85, 60, 90, 70)', tests.uid('school_a')), 'progress › cut-offs: the admin changes them');
:login('parent_a1');
select is(public.family_progress(tests.uid('student_a1')) -> 'cutoffs', '{"grade": {"good": 85, "watch": 60}, "attendance": {"good": 90, "watch": 70}}'::jsonb,
          'progress: the new cut-offs come back with the numbers');
select is(public.family_progress(tests.uid('student_a1')) ->> 'spotlight', null, 'progress: 80% is no longer Good at this school, so it is not a spotlight');

-- Another term's work is not this term's.
:postgres
insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on) values
  (tests.uid('term_a0'), tests.uid('school_a'), tests.uid('year_a'), 3, 'Summer term (old)', '2026-04-20', '2026-07-03');
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by, released_at, released_by) values
  (tests.uid('assess_7a_old'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a0'), 'Old test', 'test', 10, tests.uid('teacher_a1'), '2026-05-01', tests.uid('teacher_a1'));
insert into public.marks (school_id, assessment_id, student_id, score, updated_by) values
  (tests.uid('school_a'), tests.uid('assess_7a_old'), tests.uid('student_a1'), 10, tests.uid('teacher_a1'));
:login('parent_a1');
select is((public.family_progress(tests.uid('student_a1')) ->> 'term_average')::int, 50, 'progress › term: last term''s work is not counted');

-- =====================================================================
-- topic › who can set it
-- =====================================================================
:login('teacher_a1');
select lives_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), '  Fractions  '), 'topic › who: the subject''s teacher names the topic');
select is((select topic from public.assessments where id = tests.uid('assess_7a')), 'Fractions', 'topic: stored without the spaces');
select throws_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), repeat('x', 81)), 'PT400', 'invalid_input', 'topic: at most 80 letters');
select lives_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), ''), 'topic: an empty topic clears it');
select is((select topic from public.assessments where id = tests.uid('assess_7a')), null, 'topic: cleared');
:login('teacher_a2');
select throws_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), 'Fractions'), 'PT403', 'not_allowed', 'topic: a teacher of another class cannot set it');
:login('parent_a1');
select throws_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), 'Fractions'), 'PT403', 'not_allowed', 'topic: a parent cannot set it');
:login('admin_b');
select throws_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), 'Fractions'), 'PT403', 'not_allowed', 'topic: another school''s admin cannot set it');
:login('admin_a');
select lives_ok(format('select public.set_assessment_topic(%L, %L)', tests.uid('assess_7a'), 'Fractions'), 'topic: the school''s admin can');
:postgres
select throws_ok(format('update public.assessments set topic = %L where id = %L', ' padded ', tests.uid('assess_7a')), '23514', null, 'topic › stored: the table refuses a topic with spaces around it');

-- =====================================================================
-- progress › logged
-- =====================================================================
select ok((select count(*) from public.audit_log where action = 'list_open' and table_name = 'family_progress' and actor_user_id = tests.uid('parent_a1')) > 0,
          'progress › logged: each read is in the audit log');

select * from finish();
rollback;
