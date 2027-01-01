-- Test 52: Helm AI, Part 9 (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- "Helm AI stays hidden for under-13 students and OFF for real data until I confirm attorney approval."
-- Every Stage 3 entry point is checked here against a real (not demo) school before approval, and
-- against an under-13 student at a demo school.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.schools set is_demo = false where id = tests.uid('school_a');
select is((select real_data_approved from private.helm_launch), false, 'launch › real data is not approved');

:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'reason', 'coming_soon', 'launch › a real school: Helm AI is off (coming soon)');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'When does school reopen?') $$, 'PT403', 'feature_off', 'launch: no question');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'parent', 'reminder', 'low', 'x', '[]', '{}') $$, 'PT403', 'feature_off', 'launch: no action');
select throws_ok($$ select public.helm_cache_get(tests.uid('school_a'), 'parent', repeat('a', 64)) $$, 'PT403', 'not_allowed', 'launch: no saved answers');
select throws_ok($$ select public.helm_cache_put(tests.uid('school_a'), 'parent', repeat('a', 64), '{}', repeat('b', 64)) $$, 'PT403', 'not_allowed', 'launch: nothing saved');
select throws_ok($$ select public.helm_memory_add(tests.uid('school_a'), 'parent', 'I prefer short answers.') $$, 'PT403', 'not_allowed', 'launch: nothing remembered');
select throws_ok($$ select public.helm_safeguarding_alert(tests.uid('school_a'), 'parent', 'danger', 'x') $$, 'PT403', 'not_allowed', 'launch: no alert through Helm AI');
select throws_ok($$ select public.helm_budget(tests.uid('school_a'), 'parent') $$, 'PT403', 'not_allowed', 'launch: no budget read');
:login('teacher_a1');
select is((public.helm_status(tests.uid('school_a'), 'teacher')) ->> 'reason', 'coming_soon', 'launch › teachers too');
:login('admin_a');
select is((public.helm_status(tests.uid('school_a'), 'school_admin')) ->> 'reason', 'coming_soon', 'launch › and admins');

-- A demo school: under-13 students are hidden from every entry point.
:postgres
update public.schools set is_demo = true where id = tests.uid('school_a');
update public.students set date_of_birth = (private.today_jm() - interval '12 years')::date where id = tests.uid('student_a1');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'reason', 'under_13', 'launch › under 13: hidden');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'student', 'What is due?') $$, 'PT403', 'feature_off', 'launch: no question');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'student', 'reminder', 'low', 'x', '[]', '{}') $$, 'PT403', 'feature_off', 'launch: no action');
select throws_ok($$ select public.helm_memory_add(tests.uid('school_a'), 'student', 'I like maths.') $$, 'PT403', 'not_allowed', 'launch: nothing remembered');
select throws_ok($$ select public.helm_cache_get(tests.uid('school_a'), 'student', repeat('a', 64)) $$, 'PT403', 'not_allowed', 'launch: no saved answers');
:postgres
update public.students set date_of_birth = null where id = tests.uid('student_a1');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'reason', 'under_13', 'launch › no date of birth counts as under 13');

select * from finish();
rollback;
