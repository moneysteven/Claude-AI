-- Test 12: the owner's decisions of 7 Dec 2026. Marks released by the
-- teacher, the parents' live bus map, absence photos switched off,
-- grading scales, incident types and voiding payments.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Marks wait for release
-- ---------------------------------------------------------------
:postgres
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by) values
  (tests.uid('assess_new'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Decimals quiz', 'test', 20, tests.uid('teacher_a1'));
insert into public.marks (school_id, assessment_id, student_id, score, updated_by) values
  (tests.uid('school_a'), tests.uid('assess_new'), tests.uid('student_a1'), 17, tests.uid('teacher_a1'));

:login('student_a1', 'aal1');
:reader
select is((select count(*)::int from public.marks where assessment_id = tests.uid('assess_new')), 0,
          'release: the student cannot see a mark before it is released');
:unreader
:login('parent_a1');
:reader
select is((select count(*)::int from public.marks where assessment_id = tests.uid('assess_new')), 0,
          'release: nor can the parent');
:unreader
:login('teacher_a1');
:reader
select is((select count(*)::int from public.marks where assessment_id = tests.uid('assess_new')), 1,
          'release: the teacher sees it at once');
:unreader
:login('teacher_a2');
select throws_ok($$select public.release_marks(tests.uid('assess_new'))$$, 'PT403', 'not_allowed',
                 'release: a teacher who does not teach the subject cannot release');
:login('parent_a1');
select throws_ok($$select public.release_marks(tests.uid('assess_new'))$$, 'PT403', 'not_allowed',
                 'release: a parent cannot release');
:login('teacher_a1');
select is((public.release_marks(tests.uid('assess_new')) ->> 'released')::int, 1, 'release: the teacher releases 1 mark');
select throws_ok($$select public.release_marks(tests.uid('assess_new'))$$, 'PT409', 'conflict', 'release: only once');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'assessments' and row_id = tests.uid('assess_new')::text
                    and note = 'Released marks to students and parents' and actor_user_id = tests.uid('teacher_a1')),
          'release: recorded in the audit log, with who did it');
:login('student_a1', 'aal1');
:reader
select is((select score from public.marks where assessment_id = tests.uid('assess_new')), 17.00, 'release: the student now sees it');
:unreader
select ok(exists (select 1 from public.notifications where kind = 'marks_released'), 'release: the student is told');
:login('parent_a1');
select ok(exists (select 1 from public.notifications where kind = 'marks_released'), 'release: the parent is told');
:login('student_a2', 'aal1');
:reader
select is((select count(*)::int from public.marks where assessment_id = tests.uid('assess_new')), 0,
          'release: another student still sees nothing of it');
:unreader

-- An assessment with no marks cannot be released.
:postgres
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by) values
  (tests.uid('assess_empty'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Empty', 'test', 10, tests.uid('teacher_a1'));
:login('teacher_a1');
select throws_ok($$select public.release_marks(tests.uid('assess_empty'))$$, 'PT400', 'invalid_input',
                 'release: not before any mark is entered');

-- ---------------------------------------------------------------
-- Live bus map (Checkpoint 4: positions come from the bus's GPS tracker,
-- and a family sees every bus of their child's own school)
-- ---------------------------------------------------------------
:login('parent_a1');
select is(public.family_bus_location(tests.uid('student_a1')) -> 'bus', 'null'::jsonb, 'map: no position before the tracker reports');
select is(public.family_bus_location(tests.uid('student_a1')) ->> 'route', 'Portmore morning', 'map: the child''s route');
reset role;
set local role service_role;
select is(public.tracker_report(tests.uid('tracker_a1'), repeat('a1', 32), 17.97, -76.85, 90, 30) ->> 'ok', 'true', 'map: the bus''s tracker reports a position');
reset role;
:login('parent_a1');
select is((public.family_bus_location(tests.uid('student_a1')) -> 'bus' ->> 'lat')::numeric, 17.970000, 'map: the parent sees the bus');
select is(public.family_bus_location(tests.uid('student_a1')) -> 'stop' ->> 'name', 'Demo Stop One', 'map: and only their child''s stop');
select ok(public.family_bus_location(tests.uid('student_a1'))::text not like '%Pupil%'
          and public.family_bus_location(tests.uid('student_a1'))::text not like '%Demo Stop Two%',
          'map: no other child''s name or stop');
select throws_ok($$select public.family_bus_location(tests.uid('student_a2'))$$, 'PT403', 'not_allowed', 'map: not for another child');
:login('parent_a2');
select is((select count(*)::int from public.bus_positions), 1, 'map: a parent at the same school sees the school''s bus (owner decision: own school''s buses)');
select is(public.family_bus_location(tests.uid('student_a2')), null, 'map: nothing for a child who does not ride');
:login('parent_b');
select is((select count(*)::int from public.bus_positions), 0, 'map: a parent at another school sees no position');
:login('parent_a1');

-- ---------------------------------------------------------------
-- Absence photos: off by default
-- ---------------------------------------------------------------
select is(public.absence_photos_enabled(tests.uid('school_a')), false, 'photos: switched off by default');
select throws_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date, current_date, 'Doctor',
                    tests.uid('school_a') || '/absence-notes/' || gen_random_uuid() || '.jpg')$$,
                 'PT403', 'feature_off', 'photos: a note with a photo is refused while off');
select lives_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date, current_date, 'Fever, stayed home')$$,
                'photos: a typed reason still works');
:postgres
update public.app_settings set absence_photos_attorney_signoff_at = now(), absence_photos_attorney_signoff_by = 'test';
update public.school_settings set feature_absence_photos = true where school_id = tests.uid('school_a');
-- Since step 3 a photo must have been checked by the upload Edge Function,
-- which records it like this.
select public.upload_record(tests.uid('parent_a1'), tests.uid('school_a'), 'absence_note', tests.uid('student_a1'),
                            'absence-notes', tests.uid('school_a') || '/absence-notes/' || tests.uid('photo12') || '.jpg', 1000, 'jpeg');
:login('parent_a1');
select throws_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date - 1, current_date - 1, 'Doctor',
                    tests.uid('school_a') || '/absence-notes/' || gen_random_uuid() || '.jpg')$$,
                 'PT400', 'invalid_input', 'photos: a photo the upload check never saw is refused');
select lives_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date - 1, current_date - 1, 'Doctor',
                    tests.uid('school_a') || '/absence-notes/' || tests.uid('photo12') || '.jpg')$$,
                'photos: accepted once the owner switches them on');
select throws_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date, current_date, 'Doctor', 'not-a-valid-path.exe')$$,
                 'PT400', 'invalid_input', 'photos: a bad photo path is still refused');

-- ---------------------------------------------------------------
-- Grading scale
-- ---------------------------------------------------------------
:login('teacher_a1');
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"min_percent":0,"letter":"F"}]')$$, 'PT403', 'not_allowed',
                 'grades: a teacher cannot set the scale');
:login('admin_a');
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"min_percent":50,"letter":"P"}]')$$, 'PT400', 'invalid_input',
                 'grades: the lowest grade must start at 0%');
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"min_percent":0,"letter":"F"},{"min_percent":50,"letter":"F"}]')$$,
                 'PT400', 'invalid_input', 'grades: a letter can be used once');
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"min_percent":0,"letter":"F"},{"min_percent":120,"letter":"A"}]')$$,
                 'PT400', 'invalid_input', 'grades: percentages from 0 to 100 only');
select is(public.set_grading_scale(tests.uid('school_a'),
  '[{"min_percent":80,"letter":"a","label":"Excellent"},{"min_percent":65,"letter":"B"},{"min_percent":50,"letter":"C"},{"min_percent":0,"letter":"U"}]'),
  4, 'grades: the admin sets a 4-grade scale');
select is((select letter from public.grading_bands where school_id = tests.uid('school_a') and min_percent = 80), 'A',
          'grades: letters are stored in capitals');
:login('parent_a1');
select is((select count(*)::int from public.grading_bands), 4, 'grades: parents can read their school''s scale');
:login('parent_b');
select is((select count(*)::int from public.grading_bands), 0, 'grades: not another school''s');
:login('admin_b');
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[]')$$, 'PT403', 'not_allowed',
                 'grades: another school''s admin cannot change it');

-- ---------------------------------------------------------------
-- Incident types
-- ---------------------------------------------------------------
:login('teacher_a1');
select lives_ok($$select public.report_incident(tests.uid('student_a1'), now() - interval '1 hour', 'Anything', 'Before any list is set')$$,
                'types: with no list, any type is accepted');
select throws_ok($$select public.set_incident_categories(tests.uid('school_a'), '{Behaviour}')$$, 'PT403', 'not_allowed',
                 'types: a teacher cannot change the list');
:login('admin_a');
select is(public.set_incident_categories(tests.uid('school_a'), '{Behaviour,Lateness,Bullying}'), 3, 'types: the admin sets 3 types');
select is(public.set_incident_categories(tests.uid('school_a'), '{Behaviour,Lateness}'), 2, 'types: and can remove one');
:login('teacher_a1');
select is((select string_agg(name, ',' order by sort) from public.incident_categories where active), 'Behaviour,Lateness',
          'types: teachers read the active list in order');
select throws_ok($$select public.report_incident(tests.uid('student_a1'), now() - interval '1 hour', 'Bullying', 'Not on the list now')$$,
                 'PT400', 'invalid_input', 'types: a type not on the list is refused');
select lives_ok($$select public.report_incident(tests.uid('student_a1'), now() - interval '1 hour', 'Lateness', 'On the list')$$,
                'types: a type on the list is accepted');
:login('parent_a1');
select is((select count(*)::int from public.incident_categories), 0, 'types: parents do not read the list');

-- ---------------------------------------------------------------
-- Voiding a payment
-- ---------------------------------------------------------------
:postgres
insert into public.payments (id, school_id, student_id, amount_jmd, method, receipt_number, received_on, recorded_by) values
  (tests.uid('pay_12'), tests.uid('school_a'), tests.uid('student_a1'), 2500, 'cash', 'R-1201', current_date, tests.uid('admin_a'));
:login('admin_a');
select lives_ok($$select public.void_payment(tests.uid('pay_12'), 'Wrong pupil chosen')$$, 'void: the admin voids with a reason');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'payments' and row_id = tests.uid('pay_12')::text
                    and note = 'Payment voided: Wrong pupil chosen'), 'void: recorded in the audit log with the reason');
select ok(exists (select 1 from public.notifications where user_id = tests.uid('admin_a') and kind = 'payment_voided'
                    and body like '%Wrong pupil chosen%'), 'void: the principal is told, with the reason');
select is((select count(*)::int from public.notifications where kind = 'payment_voided' and user_id <> tests.uid('admin_a')), 0,
          'void: nobody else is told');

select * from finish();
rollback;
