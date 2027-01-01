-- Test 54: Stage 4 (owner's prompts of Friday 1 January 2027): the living Helm AI character and the agent.
--   * Customise: each person's own look (style, colour, accessory, eyes, energy, Calm mode, nickname with a
--     bad-word filter, personality, answer length, voice, speed), saved and reset only through functions,
--     read only by them; the school admin fixes options for students.
--   * Watches: own child (or self) only, at most 10, fired by the database when marks are released or the
--     child is marked absent, only while the person may still see that child; deleted one or all.
--   * Multi-step plans: every step pending until "Confirm all"; only the person's own plan; once.
--   * Prepare tomorrow: the teacher's own lessons and form class only.
--   * Every entry point is refused for under-13 students and at a real school before the attorney's approval.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.schools set is_demo = true where id in (tests.uid('school_a'), tests.uid('school_b'));
update public.students set date_of_birth = '2010-05-01' where id in (tests.uid('student_a1'), tests.uid('student_a2'));

-- =====================================================================
-- s4 › the browser writes nothing directly; row rules are on
-- =====================================================================
select is(has_table_privilege('authenticated', 'public.helm_looks', 'insert'), false, 's4 › nobody writes a look directly');
select is(has_table_privilege('authenticated', 'public.helm_looks', 'update'), false, 's4: nor changes one');
select is(has_table_privilege('authenticated', 'public.helm_student_locks', 'insert'), false, 's4: nor the student locks');
select is(has_table_privilege('authenticated', 'public.helm_watches', 'insert'), false, 's4 › nobody writes a watch directly');
select is(has_table_privilege('authenticated', 'public.helm_watches', 'delete'), false, 's4: nor deletes one');
select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.helm_looks'::regclass, 'public.helm_student_locks'::regclass, 'public.helm_watches'::regclass)),
  's4: row rules are on for looks, locks and watches');
select is(has_function_privilege('anon', 'public.helm_look_set(uuid, jsonb)', 'execute'), false, 's4: a signed-out visitor cannot save a look');
select is(has_function_privilege('anon', 'public.helm_watch_add(uuid, public.member_role, uuid, text, text)', 'execute'), false, 's4: nor add a watch');
select is(has_function_privilege('anon', 'public.helm_plan_propose(uuid, public.member_role, jsonb)', 'execute'), false, 's4: nor propose a plan');
select is(has_function_privilege('authenticated', 'private.helm_watch_fire(public.helm_watches, text, text, text, text)', 'execute'), false, 's4: the browser cannot fire a watch');

-- =====================================================================
-- customise › save, read back, reset, nickname filter
-- =====================================================================
:login('parent_a1');
select is((public.helm_look_get(tests.uid('school_a')) -> 'look' ->> 'style'), 'helm', 'customise › the default is the living Helm');
select is((public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"ocean","accessory":"headphones","eyes":"round","energy":"playful","calm":false,"nickname":"Skipper","personality":"coach","answer_length":"detailed","voice":"","rate":1.2}')) ->> 'colour',
  'ocean', 'customise › a parent saves their look');
select is((public.helm_look_get(tests.uid('school_a')) -> 'look' ->> 'nickname'), 'Skipper', 'customise › and reads it back (on any device)');
select is((select rate from public.helm_looks), 1.2::numeric, 'customise: the speed is kept');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"nickname":"Bumb0 clot","personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT400', 'invalid_input', 'customise › a nickname with a bad word is refused by the server too');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"nickname":"sh1t","personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT400', 'invalid_input', 'customise: numbers for letters do not get round it');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"nickname":"A55hole","personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT400', 'invalid_input', 'customise: 5 for s is folded the same as in the app');
select lives_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"nickname":"Skipper 4","personality":"friendly","answer_length":"short","rate":1.2}') $$,
  'customise: an ordinary nickname with a number is allowed');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"nickname":"Seventeen letters","personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT400', 'invalid_input', 'customise: 16 characters at most');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"photo","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT400', 'invalid_input', 'customise › no photo style (only the styles on the list)');
select throws_ok($$ select public.helm_look_set(tests.uid('school_b'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT403', 'not_allowed', 'customise: not at a school where they are not a member');
:login('parent_a2');
select is_empty($$ select 1 from public.helm_looks $$, 'customise › RLS: nobody else reads another person''s look');
select is((public.helm_look_get(tests.uid('school_a')) -> 'look' ->> 'colour'), 'app', 'customise: another parent still has the default');
:login('parent_a1');
select is((public.helm_look_reset(tests.uid('school_a'))) ->> 'colour', 'app', 'customise › Reset to default');
select is_empty($$ select 1 from public.helm_looks $$, 'customise: the saved look is gone');

-- =====================================================================
-- customise › the admin fixes options for students
-- =====================================================================
:login('teacher_a1');
select throws_ok($$ select public.helm_student_lock_set(tests.uid('school_a'), array['colour']) $$, 'PT403', 'not_allowed', 'lock › a teacher cannot fix options');
:login('admin_b');
select throws_ok($$ select public.helm_student_lock_set(tests.uid('school_a'), array['colour']) $$, 'PT403', 'not_allowed', 'lock › nor another school''s admin');
:login('admin_a');
select throws_ok($$ select public.helm_student_lock_set(tests.uid('school_a'), array['voice']) $$, 'PT400', 'invalid_input', 'lock: only the options on the list');
select is((public.helm_student_lock_set(tests.uid('school_a'), array['colour', 'nickname'])) -> 'locked', '["colour", "nickname"]'::jsonb, 'lock › the admin fixes colour and nickname for students');
:login('student_a1', 'aal1');
select is((public.helm_look_get(tests.uid('school_a')) -> 'locked'), '["colour", "nickname"]'::jsonb, 'lock › the student sees what is fixed');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"plum","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"nickname":"","personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT403', 'not_allowed', 'lock › a student cannot change a fixed option');
select is((public.helm_look_set(tests.uid('school_a'), '{"style":"star","colour":"app","accessory":"cap","eyes":"pills","energy":"calm","calm":true,"nickname":"","personality":"friendly","answer_length":"short","rate":1}')) ->> 'style',
  'star', 'lock › but can change the rest');
:login('parent_a1');
select is((public.helm_look_get(tests.uid('school_a')) -> 'locked'), '[]'::jsonb, 'lock: parents are never locked');

-- =====================================================================
-- watches › own child only, limit 10, fired by the database, deleted
-- =====================================================================
:login('parent_a1');
select is((public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'absent')) ->> 'label', 'If Sasha is marked absent', 'watch › a parent watches their own child for absence');
select is((public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'marks_posted', 'math')) ->> 'label', 'Mathematics marks posted for Sasha', 'watch › and for new Maths marks');
select is((public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'absent')) ->> 'existing', 'true', 'watch: the same watch twice is kept once');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a2'), 'absent') $$, 'PT403', 'not_allowed', 'watch › Not your child');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_b1'), 'absent') $$, 'PT403', 'not_allowed', 'watch: nor a child at another school');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'marks_posted', 'Underwater basket weaving') $$, 'PT400', 'invalid_input', 'watch: a subject not on the school''s list');
select is((select count(*)::int from public.helm_watches), 2, 'watch: the parent sees their two watches');
:login('parent_a2');
select is_empty($$ select 1 from public.helm_watches $$, 'watch › RLS: nobody else sees them');
select is(public.helm_watch_remove(null), 0, 'watch › nor can delete them');
:login('student_a1', 'aal1');
select is((public.helm_watch_add(tests.uid('school_a'), 'student', tests.uid('student_a1'), 'marks_posted')) ->> 'label', 'New marks posted', 'watch › a student watches their own marks');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'student', tests.uid('student_a2'), 'absent') $$, 'PT403', 'not_allowed', 'watch: not another student');

-- The limit of 10.
:postgres
with s as (insert into public.subjects (school_id, name, code) select tests.uid('school_a'), 'Filler ' || g, 'FIL' || g from generate_series(1, 8) g returning id, name)
insert into public.helm_watches (user_id, school_id, role, student_id, kind, subject_id, label)
select tests.uid('parent_a1'), tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'marks_posted', s.id, 'filler ' || s.name from s;
:login('parent_a1');
select is((select count(*)::int from public.helm_watches), 10, 'watch: the parent now has 10 watches');
:postgres
insert into public.subjects (school_id, name, code) values (tests.uid('school_a'), 'Spanish', 'SPAN');
:login('parent_a1');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'marks_posted', 'spanish') $$, 'PT400', 'invalid_input', 'watch › an 11th watch is refused');
:postgres
delete from public.helm_watches where label like 'filler %';

-- Fired: marked absent today (once a day), and marks released.
delete from public.notifications where kind = 'helm_watch';
insert into public.attendance_registers (id, school_id, class_id, register_date, taken_by)
values (tests.uid('reg_today'), tests.uid('school_a'), tests.uid('class_7a'), private.today_jm(), tests.uid('teacher_a1'));
insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
values (tests.uid('school_a'), tests.uid('reg_today'), tests.uid('student_a1'), 'absent', tests.uid('teacher_a1'));
select is((select count(*)::int from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a1')), 1, 'watch › marked absent: the parent is alerted');
select is((select body from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a1')), 'Sasha was marked absent today.', 'watch: in plain words');
update public.attendance_marks set status = 'present' where register_id = tests.uid('reg_today');
update public.attendance_marks set status = 'absent' where register_id = tests.uid('reg_today');
select is((select count(*)::int from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a1')), 1, 'watch › once a day, not again');
select is((select count(*)::int from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a2')), 0, 'watch: nobody else is told');

insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by)
values (tests.uid('assess_new'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Decimals quiz', 'test', 20, tests.uid('teacher_a1'));
insert into public.marks (school_id, assessment_id, student_id, score, updated_by) values (tests.uid('school_a'), tests.uid('assess_new'), tests.uid('student_a1'), 15, tests.uid('teacher_a1'));
select is((select count(*)::int from public.notifications where kind = 'helm_watch' and body like '%marks%'), 0, 'watch: nothing before the marks are released');
update public.assessments set released_at = now(), released_by = tests.uid('teacher_a1') where id = tests.uid('assess_new');
select is((select body from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a1') and body like '%marks%'), 'Mathematics marks are posted for Sasha.', 'watch › marks released: the parent is alerted');
select is((select body from public.notifications where kind = 'helm_watch' and user_id = tests.uid('student_a1')), 'Mathematics marks are posted.', 'watch › and the student who asked');
select is((select link from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a1') and body like '%marks%'), '/progress', 'watch: it opens Progress');

-- Only while they may still see that child: an unlinked parent is not told.
delete from public.notifications where kind = 'helm_watch';
update public.guardian_links set deleted_at = now() where guardian_user_id = tests.uid('parent_a1');
insert into public.attendance_registers (id, school_id, class_id, register_date, session, taken_by)
values (tests.uid('reg_today_pm'), tests.uid('school_a'), tests.uid('class_7a'), private.today_jm() + 1, 'day', tests.uid('teacher_a1'));
insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
values (tests.uid('school_a'), tests.uid('reg_today_pm'), tests.uid('student_a1'), 'absent', tests.uid('teacher_a1'));
select is((select count(*)::int from public.notifications where kind = 'helm_watch' and user_id = tests.uid('parent_a1')), 0, 'watch › a parent no longer linked is not told');
update public.guardian_links set deleted_at = null where guardian_user_id = tests.uid('parent_a1');

:login('parent_a1');
select is(public.helm_watch_remove((select id from public.helm_watches where kind = 'absent')), 1, 'watch › delete one');
select is(public.helm_watch_remove(null), 1, 'watch › delete all');
select is_empty($$ select 1 from public.helm_watches $$, 'watch: none left');

-- =====================================================================
-- plans › pending until Confirm all; own plan only; once
-- =====================================================================
:login('parent_a1');
create temp table plan on commit drop as
select public.helm_plan_propose(tests.uid('school_a'), 'parent', '[
  {"tool":"absence_note","risk":"low","title":"Absence note","summary":["Friday 1 January 2027"],"payload":{"student_id":"x"}},
  {"tool":"reminder","risk":"low","title":"Reminder","summary":["3:00 pm"],"payload":{"title":"Pick up homework"}}]'::jsonb) as p;
select is((select count(*)::int from public.helm_actions where plan_id = ((select p from plan) ->> 'plan_id')::uuid and status = 'pending'), 2, 'plan › both steps wait, pending');
select throws_ok($$ select public.helm_plan_propose(tests.uid('school_a'), 'parent', '[{"tool":"reminder","risk":"low","title":"x","summary":[],"payload":{}}]'::jsonb) $$, 'PT400', 'invalid_input', 'plan: two steps at least');
:login('parent_a2');
select throws_ok(format($$ select public.helm_plan_take(%L, null) $$, (select p ->> 'plan_id' from plan)), 'PT404', 'not_found', 'plan › nobody else can confirm it');
select throws_ok(format($$ select public.helm_plan_cancel(%L) $$, (select p ->> 'plan_id' from plan)), 'PT404', 'not_found', 'plan: nor cancel it');
:login('parent_a1');
select is(jsonb_array_length((public.helm_plan_take(((select p from plan) ->> 'plan_id')::uuid, array[((select p from plan) -> 'ids' ->> 1)::uuid])) -> 'steps'), 1,
  'plan › Confirm all with one step unticked: only the kept step is handed back to run');
select is(array[(select status from public.helm_actions where id = ((select p from plan) -> 'ids' ->> 0)::uuid), (select status from public.helm_actions where id = ((select p from plan) -> 'ids' ->> 1)::uuid)], array['cancelled', 'running'],
  'plan › the unticked step is cancelled, never run');
select throws_ok(format($$ select public.helm_plan_take(%L, null) $$, (select p ->> 'plan_id' from plan)), 'PT400', 'invalid_input', 'plan › a second Confirm all does nothing');

-- =====================================================================
-- prepare tomorrow › the teacher's own day only
-- =====================================================================
:login('teacher_a1');
select ok(jsonb_array_length(public.helm_teacher_day(tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date) -> 'form_classes') >= 1, 'tomorrow › a form teacher gets their own form class list');
select is((select count(*)::int from jsonb_array_elements(public.helm_teacher_day(tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date) -> 'form_classes') f where f ->> 'class' <> '7A'), 0, 'tomorrow: only their own form class');
:login('parent_a1');
select throws_ok($$ select public.helm_teacher_day(tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date) $$, 'PT403', 'not_allowed', 'tomorrow › a parent cannot read a teacher''s day');

-- =====================================================================
-- launch gate › under 13 and real schools
-- =====================================================================
:postgres
update public.students set date_of_birth = (private.today_jm() - interval '12 years')::date where id = tests.uid('student_a1');
:login('student_a1', 'aal1');
select throws_ok($$ select public.helm_look_get(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'launch › under 13: no Customise');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'student', tests.uid('student_a1'), 'absent') $$, 'PT403', 'feature_off', 'launch › under 13: no watch');
select throws_ok($$ select public.helm_plan_propose(tests.uid('school_a'), 'student', '[{"tool":"reminder","risk":"low","title":"x","summary":[],"payload":{}},{"tool":"reminder","risk":"low","title":"y","summary":[],"payload":{}}]'::jsonb) $$,
  'PT403', 'feature_off', 'launch › under 13: no plan');
:postgres
update public.schools set is_demo = false where id = tests.uid('school_a');
:login('parent_a1');
select throws_ok($$ select public.helm_look_set(tests.uid('school_a'), '{"style":"helm","colour":"app","accessory":"cap","eyes":"pills","energy":"normal","calm":false,"personality":"friendly","answer_length":"short","rate":1}') $$,
  'PT403', 'not_allowed', 'launch › a real school before approval: no Customise');
select throws_ok($$ select public.helm_watch_add(tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'absent') $$, 'PT403', 'feature_off', 'launch: no watch');
select throws_ok($$ select public.helm_plan_propose(tests.uid('school_a'), 'parent', '[{"tool":"reminder","risk":"low","title":"x","summary":[],"payload":{}},{"tool":"reminder","risk":"low","title":"y","summary":[],"payload":{}}]'::jsonb) $$,
  'PT403', 'feature_off', 'launch: no plan');
:login('teacher_a1');
select throws_ok($$ select public.helm_teacher_day(tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date) $$, 'PT403', 'feature_off', 'launch: no drafts pack');
-- And an existing watch stays silent at a real school.
:postgres
insert into public.helm_watches (user_id, school_id, role, student_id, kind, label) values (tests.uid('parent_a1'), tests.uid('school_a'), 'parent', tests.uid('student_a1'), 'absent', 'If Sasha is marked absent');
delete from public.notifications where kind = 'helm_watch';
update public.attendance_marks set status = 'present' where register_id = tests.uid('reg_today');
update public.attendance_marks set status = 'absent' where register_id = tests.uid('reg_today');
select is((select count(*)::int from public.notifications where kind = 'helm_watch'), 0, 'launch › a watch never fires at a real school before approval');

select * from finish();
rollback;
