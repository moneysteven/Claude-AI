-- Test 47: Helm AI, Part 4, access (owner's all-in-one prompt, Stage 3; Friday 1 January 2027).
-- A parent switches Helm AI off (or back on) for their own child at any time; while it is off the
-- child has no Helm AI and the server refuses their questions and actions. Only the child's own
-- guardians can change it; nobody else can see it.
begin;
\ir _fixture.sql
select * from no_plan();

select is(has_table_privilege('authenticated', 'public.helm_child_settings', 'insert'), false, 'access › nobody writes the switch directly');
select is(has_function_privilege('anon', 'public.helm_child_set(uuid, boolean)', 'execute'), false, 'access: signed out cannot change it');

-- student_a1 is 13 today, so Helm AI is there for them.
:postgres
update public.students set date_of_birth = (private.today_jm() - interval '13 years')::date where id = tests.uid('student_a1');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'available', 'true', 'access: a 13-year-old has Helm AI');

:login('parent_a2');
select throws_ok($$ select public.helm_child_set(tests.uid('student_a1'), true) $$, 'PT403', 'not_allowed', 'access › another parent cannot switch it off');
:login('teacher_a1');
select throws_ok($$ select public.helm_child_set(tests.uid('student_a1'), true) $$, 'PT403', 'not_allowed', 'access: nor can a teacher');
:login('parent_a1');
select is((public.helm_child_set(tests.uid('student_a1'), true)) ->> 'helm_off', 'true', 'access › the child''s parent switches it off');
select is((select helm_off from public.helm_child_settings where student_id = tests.uid('student_a1')), true, 'access: the parent reads it');
:login('parent_a2');
select is_empty($$ select 1 from public.helm_child_settings $$, 'access › RLS: another parent cannot see it');

:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'reason', 'parent_off', 'access › off: the child has no Helm AI (parent_off)');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'student', 'What is due?') $$, 'PT403', 'feature_off', 'access: and cannot ask by calling the server');
select throws_ok($$ select public.helm_action_propose(tests.uid('school_a'), 'student', 'reminder', 'low', 'x', '[]', '{}') $$, 'PT403', 'feature_off', 'access: nor start an action');
select is((select helm_off from public.helm_child_settings where student_id = tests.uid('student_a1')), true, 'access: the child can see why');
select throws_ok($$ select public.helm_child_set(tests.uid('student_a1'), false) $$, 'PT403', 'not_allowed', 'access: the child cannot switch it back on');

:login('parent_a1');
select lives_ok($$ select public.helm_child_set(tests.uid('student_a1'), false) $$, 'access › the parent switches it back on');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'available', 'true', 'access: Helm AI is back');
:postgres
select is((select count(*)::int from public.audit_log where table_name = 'helm_child_settings'), 2, 'access › audit: both changes are in the audit log');

select * from finish();
rollback;
