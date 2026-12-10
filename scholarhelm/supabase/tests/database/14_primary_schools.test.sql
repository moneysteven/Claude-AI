-- Test 14: primary schools (owner, 10 December 2026). Children never sign in;
-- the teacher sends progress to parents; the admin sees the whole school and
-- names the classes. School B in the fixture is a primary school.
begin;
\ir _fixture.sql
select * from no_plan();

-- No primary child can have a login, not even when the database owner tries.
:postgres
select throws_ok($$update public.students set user_id = tests.uid('student_a1') where id = tests.uid('student_b1')$$,
  '23514', null, 'primary: a child record cannot be linked to a login');
select throws_ok($$insert into public.memberships (user_id, school_id, role, capabilities)
  values (tests.uid('parent_a1'), tests.uid('school_b'), 'student', '{}')$$,
  '23514', null, 'primary: a student membership cannot be created');
select lives_ok($$insert into public.memberships (user_id, school_id, role, capabilities)
  values (tests.uid('parent_a2'), tests.uid('school_a'), 'student', '{}')$$,
  'high school: a student membership is still allowed');

-- The school kind is told only to its own members.
:login('parent_b');
select is(public.my_school_kind(tests.uid('school_b')), 'primary', 'kind: the parent sees primary');
:login('parent_a1');
select is(public.my_school_kind(tests.uid('school_b')), null, 'kind: another school''s parent is told nothing');

-- The class teacher sends progress; only that child's parent can read it.
:login('teacher_a');
select throws_ok($$select public.send_progress_reports(tests.uid('class_4b'), null)$$, 'PT403', 'not_allowed',
  'progress: a teacher at another school cannot send');
:login('teacher_b');
select ok(public.send_progress_reports(tests.uid('class_4b'), 'Reading week starts Monday.', tests.uid('student_b1')) = 1,
  'progress: the class teacher sends one child''s report');
select throws_ok($$select public.send_progress_reports(tests.uid('class_4b'), repeat('x', 1001))$$, 'PT400', 'invalid_input',
  'progress: the note is limited to 1000 characters');
:login('parent_b');
select is((select count(*)::int from public.progress_reports where student_id = tests.uid('student_b1')), 1,
  'progress: the parent sees their child''s report');
select is((select note from public.progress_reports where student_id = tests.uid('student_b1')), 'Reading week starts Monday.',
  'progress: with the teacher''s note');
:login('parent_a1');
select is((select count(*)::int from public.progress_reports), 0, 'progress: another parent sees nothing');
:anon
select throws_ok($$select count(*) from public.progress_reports$$, '42501', null, 'progress: signed out cannot read');

-- The admin overview is for the school's own admin only.
:login('admin_b');
select ok(jsonb_array_length(public.school_overview(tests.uid('school_b')) -> 'classes') >= 1, 'overview: the admin sees the classes');
:login('admin_a');
select throws_ok($$select public.school_overview(tests.uid('school_b'))$$, 'PT403', 'not_allowed',
  'overview: another school''s admin gets nothing');
:login('teacher_b');
select throws_ok($$select public.school_overview(tests.uid('school_b'))$$, 'PT403', 'not_allowed',
  'overview: a teacher cannot open it');

-- Class names: the admin renames and adds; primary grades are 1 to 6.
:login('admin_b');
select lives_ok($$select public.rename_class(tests.uid('class_4b'), '4 Blue')$$, 'classes: the admin renames 4B to 4 Blue');
select is((select name from public.classes where id = tests.uid('class_4b')), '4 Blue', 'classes: the new name is saved');
select throws_ok($$select public.add_class(tests.uid('school_b'), '7 Red', 7)$$, 'PT400', 'invalid_input',
  'classes: grade 7 is refused at a primary school');
select throws_ok($$select public.remove_class(tests.uid('class_4b'))$$, 'PT400', 'invalid_input',
  'classes: a class with children cannot be removed');
:login('teacher_b');
select throws_ok($$select public.rename_class(tests.uid('class_4b'), '4 Red')$$, 'PT403', 'not_allowed',
  'classes: a teacher cannot rename');
:login('admin_a');
select throws_ok($$select public.rename_class(tests.uid('class_4b'), '4 Red')$$, 'PT403', 'not_allowed',
  'classes: another school''s admin cannot rename');

select * from finish();
rollback;
