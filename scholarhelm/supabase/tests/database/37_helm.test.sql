-- Test 37: @Helm, the school assistant (owner, Tuesday 29 December 2026).
-- The database side: who may use it (role at that school, the school's and the role's switch,
-- students 13 and over, the real-data lock), the daily limit (30 by default, set by the school
-- admin), the question log (own rows, or the admin's own school, nobody else), the admin's
-- settings, and the facts @Helm reads for teachers and admins (own classes, own school only).
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- helm › who can call what
-- =====================================================================
select is(has_function_privilege('anon', 'public.helm_status(uuid, public.member_role)', 'execute'), false, 'helm › who: signed out cannot ask for the status');
select is(has_function_privilege('anon', 'public.helm_begin(uuid, public.member_role, text)', 'execute'), false, 'helm: signed out cannot ask a question');
select is(has_function_privilege('authenticated', 'public.helm_begin(uuid, public.member_role, text)', 'execute'), true, 'helm: a signed-in person can');
select is(has_function_privilege('authenticated', 'private.helm_blocked(uuid, uuid, public.member_role)', 'execute'), false, 'helm: the rules themselves are server-only');
select is(has_table_privilege('authenticated', 'public.helm_questions', 'insert'), false, 'helm: nobody writes the log directly');
select is(has_table_privilege('authenticated', 'public.helm_settings', 'update'), false, 'helm: nobody changes the settings directly');
select is((select pg_get_userbyid(proowner) from pg_proc where proname = 'helm_class_facts_unlogged'), 'scholarhelm_record_reader',
  'helm: the teacher facts are read as the reader role, which keeps the row rules');
select is((select pg_get_userbyid(proowner) from pg_proc where proname = 'helm_school_trend_unlogged'), 'scholarhelm_record_reader',
  'helm: the school trend too');
select is((select real_data_approved from private.helm_launch), false, 'helm › lock: real data is not approved yet');

-- =====================================================================
-- helm › status and begin, demo school
-- =====================================================================
:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'available', 'true', 'helm › status: a parent at a demo school can use it');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'limit', '30', 'helm: 30 questions a day by default');
select is((public.helm_status(tests.uid('school_b'), 'parent')) ->> 'reason', 'not_allowed', 'helm: not at another school');
select is((public.helm_status(tests.uid('school_a'), 'teacher')) ->> 'reason', 'not_allowed', 'helm: not in a role they do not hold');
select throws_ok($$ select public.helm_begin(tests.uid('school_b'), 'parent', 'How is my child?') $$, 'PT403', 'not_allowed', 'helm › begin: refused at another school');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', '   ') $$, 'PT400', 'invalid_input', 'helm: an empty question is refused');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', repeat('a', 501)) $$, 'PT400', 'invalid_input', 'helm: over 500 characters is refused');
select is((public.helm_begin(tests.uid('school_a'), 'parent', 'How is Sasha doing?')) ->> 'remaining', '29', 'helm: one question taken, 29 left');
select is((select count(*)::int from public.helm_questions where user_id = tests.uid('parent_a1')), 1, 'helm: the question is in the log');
select is((select question_text from public.helm_questions where user_id = tests.uid('parent_a1')), 'How is Sasha doing?', 'helm: the person reads their own question');

:login('ministry_nat');
select is((public.helm_status(tests.uid('school_a'), 'ministry_viewer')) ->> 'reason', 'role_not_supported', 'helm: the Ministry view has no @Helm');

-- =====================================================================
-- helm › students: 13 and over only (no date of birth: hidden)
-- =====================================================================
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'reason', 'under_13', 'helm › under 13: no date of birth on record, hidden (fail safe)');
:postgres
update public.students set date_of_birth = (private.today_jm() - interval '12 years')::date where id = tests.uid('student_a1');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'reason', 'under_13', 'helm: a 12-year-old student does not get @Helm');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'student', 'What is due?') $$, 'PT403', 'feature_off', 'helm: and cannot ask by calling the server directly');
:postgres
update public.students set date_of_birth = (private.today_jm() - interval '13 years' + interval '1 day')::date where id = tests.uid('student_a1');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'reason', 'under_13', 'helm: the day before the 13th birthday, still hidden');
:postgres
update public.students set date_of_birth = (private.today_jm() - interval '13 years')::date where id = tests.uid('student_a1');
:login('student_a1');
select is((public.helm_status(tests.uid('school_a'), 'student')) ->> 'available', 'true', 'helm: on the 13th birthday, @Helm is there');

-- =====================================================================
-- helm › the admin's switches
-- =====================================================================
:login('parent_a1');
select throws_ok($$ select public.helm_save_settings(tests.uid('school_a'), false, true, true, true, true, 30) $$, 'PT403', 'not_allowed', 'helm › switches: a parent cannot change them');
:login('teacher_a1');
select throws_ok($$ select public.helm_admin_settings(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'helm: a teacher cannot read them');
:login('admin_b');
select throws_ok($$ select public.helm_save_settings(tests.uid('school_a'), false, true, true, true, true, 30) $$, 'PT403', 'not_allowed', 'helm: another school''s admin cannot change them');
:login('admin_a');
select is((public.helm_admin_settings(tests.uid('school_a'))) ->> 'daily_limit', '30', 'helm: the admin sees the default limit');
select throws_ok($$ select public.helm_save_settings(tests.uid('school_a'), true, true, true, true, true, 0) $$, 'PT400', 'invalid_input', 'helm: a limit of 0 is refused');
select throws_ok($$ select public.helm_save_settings(tests.uid('school_a'), true, true, true, true, true, 201) $$, 'PT400', 'invalid_input', 'helm: over 200 is refused');
-- Parents off.
select is((public.helm_save_settings(tests.uid('school_a'), true, false, true, true, true, 30)) ->> 'parent_on', 'false', 'helm › off per role: the admin turns parents off');
:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'reason', 'role_off', 'helm: a parent then has no @Helm');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'What homework is due?') $$, 'PT403', 'feature_off', 'helm: and the server refuses their question');
:login('teacher_a1');
select is((public.helm_status(tests.uid('school_a'), 'teacher')) ->> 'available', 'true', 'helm: teachers still have it');
-- The whole school off.
:login('admin_a');
select lives_ok($$ select public.helm_save_settings(tests.uid('school_a'), false, true, true, true, true, 30) $$, 'helm › off per school: the admin turns @Helm off for the school');
:login('teacher_a1');
select is((public.helm_status(tests.uid('school_a'), 'teacher')) ->> 'reason', 'school_off', 'helm: then no role has it');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'teacher', 'Who missed 3 or more days?') $$, 'PT403', 'feature_off', 'helm: and the server refuses');
:login('admin_a');
select is((public.helm_status(tests.uid('school_a'), 'school_admin')) ->> 'reason', 'school_off', 'helm: the admin too');
:login('admin_b');
select is((public.helm_status(tests.uid('school_b'), 'school_admin')) ->> 'available', 'true', 'helm: another school is not affected');
:postgres
select is((select count(*)::int from public.audit_log where table_name = 'helm_settings' and school_id = tests.uid('school_a')), 2, 'helm: each change of the settings is in the audit log');

-- =====================================================================
-- helm › the daily limit (set by the admin)
-- =====================================================================
:login('admin_a');
select is((public.helm_save_settings(tests.uid('school_a'), true, true, true, true, true, 3)) ->> 'daily_limit', '3', 'helm › limit: the admin sets 3 a day');
:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'remaining', '2', 'helm: one used earlier today, 2 left');
select lives_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'Question two') $$, 'helm: the second question');
select lives_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'Question three') $$, 'helm: the third question');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'Question four') $$, 'PT429', 'rate_limited', 'helm: the fourth is refused (429)');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'remaining', '0', 'helm: none left today');
select is((select count(*)::int from public.helm_questions where user_id = tests.uid('parent_a1')), 3, 'helm: the refused one is not logged as asked');
:login('parent_a2');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'remaining', '3', 'helm: the limit is per person');
:postgres
update public.helm_questions set asked_on = asked_on - 1 where user_id = tests.uid('parent_a1');
:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'remaining', '3', 'helm: a new day, a new allowance (Jamaica date)');
:login('admin_a');
select lives_ok($$ select public.helm_save_settings(tests.uid('school_a'), true, true, true, true, true, 30) $$, 'helm: back to 30');

-- =====================================================================
-- helm › finish: only the person's own question, once
-- =====================================================================
:login('parent_a2');
select lives_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'Homework due?') $$, 'helm › finish: parent 2 asks');
:postgres
create temporary table q2 as select id from public.helm_questions where user_id = tests.uid('parent_a2');
grant select on q2 to authenticated;
:login('parent_a1');
select throws_ok($$ select public.helm_finish((select id from q2), true) $$, 'PT404', 'not_found', 'helm: someone else cannot mark another person''s question');
:login('parent_a2');
select lives_ok($$ select public.helm_finish((select id from q2), false, 'other_student') $$, 'helm: the person marks it refused');
select throws_ok($$ select public.helm_finish((select id from q2), true) $$, 'PT404', 'not_found', 'helm: only once');
select throws_ok($$ select public.helm_finish((select id from q2), false, 'Not A Code') $$, 'PT400', 'invalid_input', 'helm: refusal codes are short codes only');

-- =====================================================================
-- helm › who reads the log
-- =====================================================================
:login('parent_a2');
select is((select count(*)::int from public.helm_questions), 1, 'helm › log: a parent reads only their own questions');
:login('teacher_a1');
select is((select count(*)::int from public.helm_questions), 0, 'helm: a teacher reads none of them');
:login('admin_b');
select is((select count(*)::int from public.helm_questions), 0, 'helm: another school''s admin reads none');
select throws_ok($$ select * from public.helm_question_log(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'helm: nor through the review list');
:login('admin_a');
select is((select count(*)::int from public.helm_questions), 4, 'helm: the school admin reads the school''s questions');
select is((select count(*)::int from public.helm_question_log(tests.uid('school_a'))), 4, 'helm: and the review list, newest first');
select is((select refused from public.helm_question_log(tests.uid('school_a')) where question = 'Homework due?'), 'other_student', 'helm: with the refusal reason');
select is((select count(*)::int from public.helm_question_log(tests.uid('school_a'), null, 2)), 2, 'helm: a page at a time');
:postgres
select is((select count(*)::int from public.audit_log where table_name = 'helm_questions' and (new_data ? 'question_text' or old_data ? 'question_text')), 0,
  'helm: the audit log never copies the words of a question');
select ok((select count(*) from public.audit_log where action = 'list_open' and table_name = 'helm_question_log') >= 1, 'helm: opening the review list is logged');

-- =====================================================================
-- helm › the facts @Helm reads (row rules decide)
-- =====================================================================
:login('teacher_a1');
select ok(jsonb_array_length((public.helm_class_facts(tests.uid('school_a'))) -> 'students') > 0, 'helm › facts: the teacher sees their own pupils');
select is((select count(*)::int from jsonb_array_elements((public.helm_class_facts(tests.uid('school_a'))) -> 'students') e where e ->> 'class' = '8B'), 0,
  'helm: never a pupil from a class they do not teach');
select is((select (e ->> 'absent_days')::int from jsonb_array_elements((public.helm_class_facts(tests.uid('school_a'))) -> 'students') e where e ->> 'name' like 'Sasha%'), 1,
  'helm: the absent day on record is counted (and only that one)');
select is((select e -> 'subjects' -> 0 ->> 'average' from jsonb_array_elements((public.helm_class_facts(tests.uid('school_a'))) -> 'students') e where e ->> 'name' like 'Sasha%'), '80',
  'helm: the average is worked out from the mark on record (40 out of 50)');
select throws_ok($$ select public.helm_class_facts(tests.uid('school_b')) $$, 'PT403', 'not_allowed', 'helm: not at another school');
:login('parent_a1');
select throws_ok($$ select public.helm_class_facts(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'helm: a parent cannot read class facts');
select throws_ok($$ select public.helm_school_trend(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'helm: nor the school trend');
:login('admin_b');
select throws_ok($$ select public.helm_school_trend(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'helm: another school''s admin cannot read this school''s trend');
:login('admin_a');
select is(jsonb_array_length(public.helm_school_trend(tests.uid('school_a'))), 1, 'helm: the admin reads their own school''s trend (one week of registers)');
select is((public.helm_school_trend(tests.uid('school_a'))) -> 0 ->> 'marks', '14', 'helm: counted from their school''s marks only');

-- =====================================================================
-- helm › the real-data lock
-- =====================================================================
:postgres
update public.schools set is_demo = false where id = tests.uid('school_a');
:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'reason', 'coming_soon', 'helm › lock: a real school gets "coming soon"');
select throws_ok($$ select public.helm_begin(tests.uid('school_a'), 'parent', 'How is Sasha doing?') $$, 'PT403', 'feature_off', 'helm: and the server refuses its questions');
:postgres
update private.helm_launch set real_data_approved = true;
:login('parent_a1');
select is((public.helm_status(tests.uid('school_a'), 'parent')) ->> 'available', 'true', 'helm: only once the owner records the attorney''s approval');

select * from finish();
rollback;
