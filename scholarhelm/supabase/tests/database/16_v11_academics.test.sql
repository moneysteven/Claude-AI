-- Test 16 (V11 Academics): SBA stages, What to study, merit points and
-- early warning. Who can write, who can read, and that a parent sees
-- their children in every school but nobody else's.
begin;
\ir _fixture.sql
select * from no_plan();

-- Set-up: parent_a1 also has a child at the primary school (two schools,
-- one account). pupil_b1 is in 4B at school B.
insert into public.memberships (id, user_id, school_id, role)
values (tests.uid('m:parent_a1_b'), tests.uid('parent_a1'), tests.uid('school_b'), 'parent');
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary)
values (tests.uid('school_b'), tests.uid('pupil_b1'), tests.uid('parent_a1'), 'mother', true);
-- A form-less teacher who teaches 8B only (for early warning scope).
insert into auth.users (id, email, aud, role) values (tests.uid('teacher_a3'), 'teacher_a3@demo.invalid', 'authenticated', 'authenticated');
insert into public.profiles (id, first_name, last_name, is_demo) values (tests.uid('teacher_a3'), 'Tessa', 'Noform', true);
insert into public.memberships (id, user_id, school_id, role) values (tests.uid('m:teacher_a3'), tests.uid('teacher_a3'), tests.uid('school_a'), 'teacher');
insert into public.subjects (id, school_id, name, code) values (tests.uid('subj_eng_a'), tests.uid('school_a'), 'English Language', 'ENG');
insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id) values
  (tests.uid('cs_8b_eng'), tests.uid('school_a'), tests.uid('class_8b'), tests.uid('subj_eng_a'), tests.uid('m:teacher_a3'));

create temp table d as select (now() at time zone 'America/Jamaica')::date as today;
grant select on d to authenticated, anon;

-- =====================================================================
-- 1. SBA stages
-- =====================================================================
:login('teacher_a1');
select lives_ok($$
  select public.create_sba(tests.uid('cs_7a_math'), 'Statistics SBA',
    jsonb_build_array(
      jsonb_build_object('title', 'Plan and topic', 'due_on', (select today + 7 from d)),
      jsonb_build_object('title', 'Collect information', 'due_on', (select today + 28 from d)),
      jsonb_build_object('title', 'First draft', 'due_on', (select today + 49 from d)),
      jsonb_build_object('title', 'Final copy', 'due_on', (select today + 70 from d))))$$,
  'sba: the 7A maths teacher creates an SBA with 4 stages');
select is((select count(*)::int from public.sba_stages g join public.assessments a on a.id = g.assessment_id where a.title = 'Statistics SBA'), 4,
  'sba: 4 stages were saved, in order');
select is((select kind::text from public.assessments where title = 'Statistics SBA'), 'sba', 'sba: it is an assessment of kind sba');
select throws_ok($$select public.create_sba(tests.uid('cs_8b_math'), 'Not mine',
  jsonb_build_array(jsonb_build_object('title', 'Plan', 'due_on', (select today + 7 from d))))$$,
  'PT403', 'not_allowed', 'sba: cannot create for a class they do not teach');
select throws_ok($$select public.create_sba(tests.uid('cs_7a_math'), 'Bad order',
  jsonb_build_array(jsonb_build_object('title', 'A', 'due_on', (select today + 9 from d)), jsonb_build_object('title', 'B', 'due_on', (select today + 2 from d))))$$,
  'PT400', null, 'sba: stages must be in date order');
select throws_ok($$select public.create_sba(tests.uid('cs_7a_math'), 'No stages', '[]'::jsonb)$$,
  'PT400', null, 'sba: at least one stage is needed');
select throws_ok($$select public.create_sba(tests.uid('cs_7a_math'), 'Past',
  jsonb_build_array(jsonb_build_object('title', 'A', 'due_on', (select today - 1 from d))))$$,
  'PT400', null, 'sba: a stage cannot be due in the past');

:postgres
create temp table sba as
  select a.id as aid,
         (select id from public.sba_stages where assessment_id = a.id and seq = 1) as s1,
         (select id from public.sba_stages where assessment_id = a.id and seq = 2) as s2
    from public.assessments a where a.title = 'Statistics SBA';
grant select on sba to authenticated, anon;

:login('teacher_a1');
select lives_ok($$select public.set_sba_stage_done((select s1 from sba), tests.uid('student_a1'), true)$$,
  'sba: the teacher ticks stage 1 for a student');
select lives_ok($$select public.set_sba_stage_done((select s1 from sba), tests.uid('student_a1'), true)$$,
  'sba: ticking twice is harmless');
select throws_ok($$select public.set_sba_stage_done((select s1 from sba), tests.uid('student_a2'), true)$$,
  'PT403', null, 'sba: cannot tick a student from another class');
select is((select (public.sba_grid((select aid from sba)) -> 'students' -> 0 ->> 'id') is not null), true,
  'sba: the teacher sees the class grid');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'sba_stage_done'), 1,
  'sba: the parent was told once when stage 1 was ticked');

:login('teacher_a2');
select throws_ok($$select public.set_sba_stage_done((select s2 from sba), tests.uid('student_a1'), true)$$,
  'PT403', 'not_allowed', 'sba: a teacher who does not teach the subject cannot tick');
select throws_ok($$select public.sba_grid((select aid from sba))$$, 'PT403', 'not_allowed', 'sba: nor see the grid');
select is_empty($$select 1 from public.sba_stage_done$$, 'sba: an 8B teacher sees no 7A ticks');
:login('student_a1', 'aal1');
select throws_ok($$select public.set_sba_stage_done((select s2 from sba), tests.uid('student_a1'), true)$$,
  'PT403', 'not_allowed', 'sba: a student cannot tick their own stage');
select is((public.sba_family() -> 0 -> 'sbas' -> 0 -> 'stages' -> 0 ->> 'done')::boolean, true,
  'sba: the student sees stage 1 done');
select is(jsonb_array_length(public.sba_family()), 1, 'sba: a student sees only themselves');
select is((select count(*)::int from public.sba_stage_done), 1, 'sba: the student reads only their own ticks');
:login('student_a2', 'aal1');
select is(jsonb_array_length(public.sba_family() -> 0 -> 'sbas'), 0, 'sba: an 8B student sees no 7A SBA');
select is_empty($$select 1 from public.sba_stages$$, 'sba: an 8B student cannot read 7A stages');
:login('parent_a1');
select is(jsonb_array_length(public.sba_family()), 2, 'sba: the parent sees both children (two schools)');
select is((select count(*)::int from public.sba_stages), 4, 'sba: the parent reads the stages of the child''s SBA');
:login('parent_a2');
select is(jsonb_array_length(public.sba_family() -> 0 -> 'sbas'), 0, 'sba: another parent sees no 7A SBA');
select is_empty($$select 1 from public.sba_stage_done$$, 'sba: another parent sees no ticks');
:login('admin_b');
select is_empty($$select 1 from public.sba_stages$$, 'sba: another school''s admin sees nothing');
select throws_ok($$select public.sba_teacher(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'sba: nor the teacher list of another school');
:login('admin_a');
select is(jsonb_array_length(public.sba_teacher(tests.uid('school_a')) -> 'sbas'), 1, 'sba: the school admin sees the SBA');
:login('teacher_a1');
select is((public.sba_teacher(tests.uid('school_a')) -> 'sbas' -> 0 -> 'stages' -> 0 ->> 'done')::int, 1,
  'sba: the teacher sees 1 student done with stage 1');
select lives_ok($$select public.set_sba_stage_done((select s1 from sba), tests.uid('student_a1'), false)$$, 'sba: the teacher can untick');
select is((select count(*)::int from public.sba_stage_done), 0, 'sba: untick removes it');

-- =====================================================================
-- 2. What to study
-- =====================================================================
:login('teacher_a1');
select lives_ok($$select public.post_study_list(tests.uid('cs_7a_math'), (select today + 5 from d),
  array['Fractions', 'Decimals', '  ', 'Percentages'], 'Bring a calculator')$$,
  'study: the 7A maths teacher posts 3 topics (blank lines ignored)');
select is((select count(*)::int from public.study_topics), 3, 'study: 3 topics saved');
select throws_ok($$select public.post_study_list(tests.uid('cs_8b_math'), (select today + 5 from d), array['x'])$$,
  'PT403', 'not_allowed', 'study: cannot post for a class they do not teach');
select throws_ok($$select public.post_study_list(tests.uid('cs_7a_math'), (select today + 5 from d), array[]::text[])$$,
  'PT400', null, 'study: at least 1 topic');
select throws_ok($$select public.post_study_list(tests.uid('cs_7a_math'), (select today + 5 from d),
  array['1','2','3','4','5','6','7','8','9','10','11','12','13'])$$,
  'PT400', null, 'study: at most 12 topics');
select throws_ok($$select public.post_study_list(tests.uid('cs_7a_math'), (select today - 1 from d), array['x'])$$,
  'PT400', null, 'study: the test date cannot be in the past');
:postgres
select is((select count(*)::int from public.notifications where kind = 'study_list'), 1,
  'study: one notification, for the one 7A parent who has an account (student_a1''s parent)');
select is((select count(*)::int from public.notifications where kind = 'study_list' and user_id = tests.uid('parent_a1')), 1,
  'study: it went to the 7A parent');
select is((select count(*)::int from public.notifications where kind = 'study_list' and user_id = tests.uid('parent_a2')), 0,
  'study: the 8B parent was not told');
create temp table topics as select id, seq from public.study_topics;
grant select on topics to authenticated, anon;

:login('student_a1', 'aal1');
select lives_ok($$select public.tick_study_topic((select id from topics where seq = 1), true)$$, 'study: the student ticks topic 1');
select lives_ok($$select public.tick_study_topic((select id from topics where seq = 2), true)$$, 'study: and topic 2');
select is((public.study_family() -> 0 -> 'lists' -> 0 -> 'topics' -> 1 ->> 'done')::boolean, true, 'study: the student sees their ticks');
:login('student_a2', 'aal1');
select throws_ok($$select public.tick_study_topic((select id from topics where seq = 3), true)$$,
  'PT403', 'not_allowed', 'study: an 8B student cannot tick a 7A topic');
select is_empty($$select 1 from public.study_lists$$, 'study: an 8B student cannot see the 7A list');
:login('parent_a1');
select throws_ok($$select public.tick_study_topic((select id from topics where seq = 3), true)$$,
  'PT403', 'not_allowed', 'study: a parent cannot tick for the child');
select is((select count(*)::int from jsonb_array_elements(public.study_family()) k, jsonb_array_elements(k -> 'lists' -> 0 -> 'topics') t
            where k ->> 'student_id' = tests.uid('student_a1')::text and (t ->> 'done')::boolean), 2,
  'study: the parent sees 2 of 3 topics ticked');
:login('parent_a2');
select is_empty($$select 1 from public.study_ticks$$, 'study: another parent sees no ticks');
select is(jsonb_array_length(public.study_family() -> 0 -> 'lists'), 0, 'study: another parent sees no 7A list');
:login('teacher_a1');
select is((public.study_teacher(tests.uid('school_a')) -> 'lists' -> 0 ->> 'revised_all')::int, 0, 'study: nobody has revised all topics yet');
:login('student_a1', 'aal1');
select lives_ok($$select public.tick_study_topic((select id from topics where seq = 3), true)$$, 'study: the student ticks the last topic');
:login('teacher_a1');
select is((public.study_teacher(tests.uid('school_a')) -> 'lists' -> 0 ->> 'revised_all')::int, 1, 'study: the teacher sees 1 student revised all');
select is((public.study_teacher(tests.uid('school_a')) -> 'lists' -> 0 ->> 'students')::int, 13, 'study: out of 13 in 7A');
:login('teacher_a2');
select is(jsonb_array_length(public.study_teacher(tests.uid('school_a')) -> 'lists'), 0, 'study: the 8B teacher does not see the 7A list');
:login('admin_b');
select throws_ok($$select public.study_teacher(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'study: another school''s admin is refused');
-- Two schools: teacher_b posts for 4B; parent_a1 sees it too.
:login('teacher_b');
select lives_ok($$select public.post_study_list(tests.uid('cs_4b_math'), (select today + 3 from d), array['Times tables'])$$,
  'study: the primary teacher posts for 4B');
:login('parent_a1');
select is((select count(*)::int from jsonb_array_elements(public.study_family()) k where jsonb_array_length(k -> 'lists') = 1), 2,
  'study: the parent with children in two schools sees both lists');
:login('parent_b');
select is((select count(*)::int from public.study_lists), 1, 'study: the 4B parent sees only the 4B list');

-- =====================================================================
-- 3. Merit points
-- =====================================================================
:login('teacher_a1');
select lives_ok($$select public.give_merit(tests.uid('student_a1'), 2, 'helping_others')$$, 'merits: the 7A teacher gives 2 points');
select lives_ok($$select public.give_merit(tests.uid('student_a1'), 3, 'excellent_work')$$, 'merits: and 3 more');
select throws_ok($$select public.give_merit(tests.uid('student_a1'), 4, 'excellent_work')$$, 'PT400', null, 'merits: at most 3 points at a time');
select throws_ok($$select public.give_merit(tests.uid('student_a1'), 0, 'excellent_work')$$, 'PT400', null, 'merits: at least 1 point');
select throws_ok($$select public.give_merit(tests.uid('student_a2'), 1, 'big_effort')$$, 'PT403', null, 'merits: not to a student they do not teach');
:login('teacher_b');
select throws_ok($$select public.give_merit(tests.uid('student_a1'), 1, 'big_effort')$$, 'PT403', null, 'merits: not from another school');
:login('admin_a');
select throws_ok($$select public.give_merit(tests.uid('student_a1'), 1, 'big_effort')$$, 'PT403', null, 'merits: the admin does not give points (teachers do)');
:login('parent_a1');
select throws_ok($$select public.give_merit(tests.uid('student_a1'), 1, 'big_effort')$$, 'PT403', null, 'merits: a parent cannot give points');
select is((select (k ->> 'total')::int from jsonb_array_elements(public.merits_family()) k where k ->> 'student_id' = tests.uid('student_a1')::text), 5,
  'merits: the parent sees a total of 5 this term');
select is((select jsonb_array_length(k -> 'items') from jsonb_array_elements(public.merits_family()) k where k ->> 'student_id' = tests.uid('student_a1')::text), 2,
  'merits: and the list of 2');
:login('student_a1', 'aal1');
select is((public.merits_family() -> 0 ->> 'total')::int, 5, 'merits: the student sees their total');
select is((select count(*)::int from public.merit_points), 2, 'merits: the student reads only their own');
:login('student_a2', 'aal1');
select is_empty($$select 1 from public.merit_points$$, 'merits: another student sees none');
:login('parent_a2');
select is_empty($$select 1 from public.merit_points$$, 'merits: another parent sees none');
:login('admin_a');
select is((select (c ->> 'points')::int from jsonb_array_elements(public.merit_totals_by_class(tests.uid('school_a')) -> 'classes') c where c ->> 'class' = '7A'), 5,
  'merits: the admin sees 5 points for 7A');
:login('admin_a', 'aal1');
select throws_ok($$select public.merit_totals_by_class(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'merits: the admin needs the authenticator code');
:login('admin_b');
select throws_ok($$select public.merit_totals_by_class(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'merits: another school''s admin is refused');
select is_empty($$select 1 from public.merit_points$$, 'merits: another school''s admin reads none');
:login('teacher_a1');
select throws_ok($$select public.merit_totals_by_class(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'merits: a teacher does not see the class totals');
select is((select (s ->> 'total')::int from jsonb_array_elements(public.merits_teacher(tests.uid('school_a')) -> 'students') s where s ->> 'id' = tests.uid('student_a1')::text), 5,
  'merits: the teacher sees the student''s total');
:postgres
select is((select count(*)::int from public.notifications where kind = 'merit_points' and user_id = tests.uid('parent_a1')), 2, 'merits: the parent was told each time');
select is((select count(*)::int from public.notifications where kind = 'merit_points' and user_id = tests.uid('student_a1')), 2, 'merits: so was the student');

-- =====================================================================
-- 4. Early warning
-- Fixture: student_a1 was absent on the only register (0%). Set up
-- pupil_a3 with two released marks per subject, down in 2 subjects.
-- =====================================================================
:postgres
insert into public.subjects (id, school_id, name, code) values (tests.uid('subj_sci_a'), tests.uid('school_a'), 'Science', 'SCI');
insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id) values
  (tests.uid('cs_7a_sci'), tests.uid('school_a'), tests.uid('class_7a'), tests.uid('subj_sci_a'), tests.uid('m:teacher_a1'));
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by, created_at, released_at, released_by) values
  (tests.uid('ew_m1'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'EW maths 1', 'test', 100, tests.uid('teacher_a1'), now() - interval '20 days', now() - interval '20 days', tests.uid('teacher_a1')),
  (tests.uid('ew_m2'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'EW maths 2', 'test', 100, tests.uid('teacher_a1'), now() - interval '5 days', now() - interval '5 days', tests.uid('teacher_a1')),
  (tests.uid('ew_s1'), tests.uid('school_a'), tests.uid('cs_7a_sci'), tests.uid('term_a'), 'EW sci 1', 'test', 100, tests.uid('teacher_a1'), now() - interval '20 days', now() - interval '20 days', tests.uid('teacher_a1')),
  (tests.uid('ew_s2'), tests.uid('school_a'), tests.uid('cs_7a_sci'), tests.uid('term_a'), 'EW sci 2', 'test', 100, tests.uid('teacher_a1'), now() - interval '5 days', now() - interval '5 days', tests.uid('teacher_a1')),
  (tests.uid('ew_s3'), tests.uid('school_a'), tests.uid('cs_7a_sci'), tests.uid('term_a'), 'EW sci 3 (not released)', 'test', 100, tests.uid('teacher_a1'), now() - interval '1 day', null, null);
insert into public.marks (school_id, assessment_id, student_id, score, updated_by) values
  (tests.uid('school_a'), tests.uid('ew_m1'), tests.uid('pupil_a3'), 80, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_m2'), tests.uid('pupil_a3'), 60, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s1'), tests.uid('pupil_a3'), 75, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s2'), tests.uid('pupil_a3'), 70, tests.uid('teacher_a1')),
  -- pupil_a4: down in one subject only (not listed for marks).
  (tests.uid('school_a'), tests.uid('ew_m1'), tests.uid('pupil_a4'), 80, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_m2'), tests.uid('pupil_a4'), 50, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s1'), tests.uid('pupil_a4'), 60, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s2'), tests.uid('pupil_a4'), 90, tests.uid('teacher_a1')),
  -- pupil_a5: a drop only on marks that are NOT released (not listed).
  (tests.uid('school_a'), tests.uid('ew_s2'), tests.uid('pupil_a5'), 90, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s3'), tests.uid('pupil_a5'), 10, tests.uid('teacher_a1')),
  -- V12 rule: only a drop of 5 percentage points or more counts.
  -- pupil_a6: down 4 points in both subjects (normal variation, not listed).
  (tests.uid('school_a'), tests.uid('ew_m1'), tests.uid('pupil_a6'), 80, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_m2'), tests.uid('pupil_a6'), 76, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s1'), tests.uid('pupil_a6'), 75, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s2'), tests.uid('pupil_a6'), 71, tests.uid('teacher_a1')),
  -- pupil_a7: down exactly 5 points in Maths (counts) but 4.5 in Science (does not).
  (tests.uid('school_a'), tests.uid('ew_m1'), tests.uid('pupil_a7'), 70, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_m2'), tests.uid('pupil_a7'), 65, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s1'), tests.uid('pupil_a7'), 60, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s2'), tests.uid('pupil_a7'), 55.5, tests.uid('teacher_a1')),
  -- pupil_a8: down exactly 5 points in both subjects (listed).
  (tests.uid('school_a'), tests.uid('ew_m1'), tests.uid('pupil_a8'), 70, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_m2'), tests.uid('pupil_a8'), 65, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s1'), tests.uid('pupil_a8'), 60, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('ew_s2'), tests.uid('pupil_a8'), 55, tests.uid('teacher_a1'));
-- pupil_a3 was present on the register, so only marks put them on the list.

:login('teacher_a1');
create temp table ew1 as select public.early_warning(tests.uid('school_a')) as j;
select is((select j ->> 'scope' from ew1), 'form', 'early warning: the form teacher sees their form class');
select is((select count(*)::int from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('student_a1')::text), 1,
  'early warning: the student with 0% attendance is listed');
select ok((select s -> 'reasons' ->> 0 from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('student_a1')::text) like 'Attendance this term is 0.0% (under 90%).',
  'early warning: the reason says the attendance');
select ok((select s -> 'reasons' ->> 0 from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('pupil_a3')::text)
          = 'Marks down in 2 subjects: Mathematics 80% to 60%, Science 75% to 70%.',
  'early warning: marks down in 2 subjects, with the numbers');
select is((select count(*)::int from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('pupil_a4')::text), 0,
  'early warning: down in only 1 subject is not listed');
select is((select count(*)::int from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('pupil_a5')::text), 0,
  'early warning: unreleased marks are not used');
select is((select count(*)::int from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('pupil_a6')::text), 0,
  'early warning: a drop of under 5 points in each subject is not listed');
select is((select count(*)::int from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('pupil_a7')::text), 0,
  'early warning: 5 points down in one subject and 4.5 in another is only 1 subject down');
select is((select s -> 'reasons' ->> 0 from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'student_id' = tests.uid('pupil_a8')::text),
  'Marks down in 2 subjects: Mathematics 70% to 65%, Science 60% to 55%.',
  'early warning: exactly 5 points down in 2 subjects is listed');
select is((select count(*)::int from ew1, jsonb_array_elements(j -> 'students') s where s ->> 'class' <> '7A'), 0,
  'early warning: only the form class');

:login('teacher_a3');
select is((public.early_warning(tests.uid('school_a')) ->> 'scope'), 'taught', 'early warning: a teacher with no form class sees the classes they teach');
select is((select count(*)::int from jsonb_array_elements(public.early_warning(tests.uid('school_a')) -> 'students') s where s ->> 'class' <> '8B'), 0,
  'early warning: only 8B for them');
:login('counsellor_a');
select is((public.early_warning(tests.uid('school_a')) ->> 'scope'), 'school', 'early warning: guidance sees the whole school');
:login('behaviour_a');
select is((public.early_warning(tests.uid('school_a')) ->> 'scope'), 'school', 'early warning: the dean sees the whole school');
:login('counsellor_a', 'aal1');
select throws_ok($$select public.early_warning(tests.uid('school_a'))$$, 'PT403', 'not_allowed',
  'early warning: guidance without the authenticator code is refused (staff need it)');
:login('admin_a');
select is((public.early_warning(tests.uid('school_a')) ->> 'scope'), 'school', 'early warning: the school admin sees the whole school');
:login('admin_b');
select throws_ok($$select public.early_warning(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'early warning: another school''s admin is refused');
:login('teacher_b');
select throws_ok($$select public.early_warning(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'early warning: another school''s teacher is refused');
:login('parent_a1');
select throws_ok($$select public.early_warning(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'early warning: a parent is refused');
:login('student_a1', 'aal1');
select throws_ok($$select public.early_warning(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'early warning: a student is refused');

-- =====================================================================
-- Nobody writes the new tables directly; signed-out visitors get nothing.
-- =====================================================================
:login('teacher_a1');
select throws_ok($$insert into public.merit_points (school_id, student_id, term_id, points, reason, given_by)
  values (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('term_a'), 3, 'leadership', tests.uid('teacher_a1'))$$,
  '42501', null, 'tables: no direct insert into merit points');
select throws_ok($$delete from public.study_ticks$$, '42501', null, 'tables: no direct delete from study ticks');
select throws_ok($$update public.sba_stages set title = 'x'$$, '42501', null, 'tables: no direct update of SBA stages');
:anon
select throws_ok($$select 1 from public.merit_points$$, '42501', null, 'signed-out: cannot read merit points');
select throws_ok($$select public.study_family()$$, '42501', null, 'signed-out: cannot call study_family');
select throws_ok($$select public.early_warning(tests.uid('school_a'))$$, '42501', null, 'signed-out: cannot call early_warning');

-- Every change is in the audit log.
:postgres
select ok((select count(*) from public.audit_log where table_name in ('sba_stages', 'sba_stage_done', 'study_lists', 'study_topics', 'study_ticks', 'merit_points')) > 0,
  'audit: changes to the new tables are logged');

select * from finish();
rollback;
