-- Test 42: Stage 1, Checkpoint 3 pilot features (Friday 1 January 2027). Each feature is open to
-- the right people and no one else: above all, a parent never sees another family's data.
--   late notes, Medical & Safety, Spotlight and concern notes, homework feedback,
--   the Term Calendar, fee categories and the receipt, the PATH watchlist.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
insert into public.homework (id, school_id, class_subject_id, title, set_on, due_on, posted_by)
values (tests.uid('hw_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), 'Fractions sheet', '2026-11-20', '2026-11-27', tests.uid('teacher_a1'));

-- ---------------------------------------------------------------- 1. late notes
select tests.login('parent_a1', 'aal1');
select lives_ok($$ select public.submit_family_note(tests.uid('student_a1'), 'late', '2026-11-30', '2026-11-30', 'The bus broke down on the way.') $$,
  'late note › a parent sends a late note for their child');
select throws_ok($$ select public.submit_family_note(tests.uid('student_a1'), 'late', '2026-11-30', '2026-12-01', 'Two days late?') $$,
  'PT400', 'invalid_input', 'late note › a late note is for one day');
select throws_ok($$ select public.submit_family_note(tests.uid('student_a1'), 'sick', '2026-11-30', '2026-11-30', 'Not a kind') $$,
  'PT400', 'invalid_input', 'late note › only absent or late');
select throws_ok($$ select public.submit_family_note(tests.uid('student_a2'), 'absence', '2026-11-30', '2026-11-30', 'Not my child') $$,
  'PT403', 'not_allowed', 'late note › a parent cannot send a note for another family''s child');
select is((select kind from public.absence_notes where student_id = tests.uid('student_a1')), 'late', 'late note › it is stored as late');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.absence_notes where student_id = tests.uid('student_a1')), 0,
  'late note › another parent cannot see it');
select tests.login('teacher_a1');
select lives_ok($$ select public.review_absence_note((select id from public.absence_notes where student_id = tests.uid('student_a1')), true) $$,
  'late note › the form teacher approves it');
:postgres
select is((select m.status::text from public.attendance_marks m where m.register_id = tests.uid('reg_7a_past') and m.student_id = tests.uid('student_a1')),
  'absent', 'late note › approving a late note never turns a mark into excused');
select is((select title from public.notifications where user_id = tests.uid('parent_a1') and kind = 'absence_note_reviewed'),
  'Late note approved', 'late note › the parent is told the late note was approved');

-- ---------------------------------------------------------------- 3. Medical & Safety
select tests.login('admin_a');
select lives_ok($$ select public.set_student_safety(tests.uid('student_a1'), 'Peanuts (DEMO)', 'Asthma; inhaler in bag (DEMO)',
  'Marcia Parentone', 'Mother', '876-555-0101', 'Joan Parentone', 'Grandmother', '876-555-0190') $$,
  'safety › the school admin saves the card');
select throws_ok($$ select public.set_student_safety(tests.uid('student_a1'), null, null, 'Someone', 'Aunt', 'call me') $$,
  'PT400', 'invalid_input', 'safety › a phone number must be digits');
select throws_ok($$ select public.set_student_safety(tests.uid('student_a1'), null, null, 'Someone', 'Aunt', null) $$,
  'PT400', 'invalid_input', 'safety › a contact needs a phone number');
select tests.login('parent_a1', 'aal1');
select is((select count(*)::int from public.student_safety), 1, 'safety › the child''s parent sees the card');
select is((public.student_safety_card(tests.uid('student_a1')) -> 'contacts' -> 0 ->> 'phone'), '876-555-0101',
  'safety › the card lists the first contact''s phone');
select is((public.student_safety_card(tests.uid('student_a1')) ->> 'can_edit'), 'false', 'safety › a parent cannot edit');
select throws_ok($$ select public.set_student_safety(tests.uid('student_a1'), 'None', null, null, null, null) $$,
  'PT403', 'not_allowed', 'safety › a parent cannot change the card');
select lives_ok($$ select public.request_safety_update(tests.uid('student_a1'), 'New work number for me: 876-555-0111') $$,
  'safety › a parent asks for an update');
select is((public.student_safety_card(tests.uid('student_a1')) ->> 'open_requests'), '1', 'safety › the parent sees their open request');
select is((public.student_safety_cards(array[tests.uid('student_a1'), tests.uid('student_a1')]) -> 0 -> 'contacts' -> 0 ->> 'phone'), '876-555-0101',
  'safety › all of a parent''s cards come in one call');
select is(jsonb_array_length(public.student_safety_cards(array[tests.uid('student_a1'), tests.uid('student_a1')])), 1,
  'safety › a child asked for twice gives one card');
select is(public.student_safety_cards('{}'::uuid[]), '[]'::jsonb, 'safety › no children, no cards');
select is((public.student_safety_cards(null) -> 0 ->> 'student_id')::uuid, tests.uid('student_a1'),
  'safety › with no list, the parent gets their own children''s cards');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.student_safety), 0, 'safety › another family''s parent sees no card');
select is((select count(*)::int from public.safety_update_requests), 0, 'safety › another family''s parent sees no request');
select throws_ok($$ select public.student_safety_card(tests.uid('student_a1')) $$, 'PT403', 'not_allowed',
  'safety › another family''s parent cannot open the card');
select throws_ok($$ select public.student_safety_cards(array[tests.uid('student_a1')]) $$, 'PT403', 'not_allowed',
  'safety › another family''s parent cannot open the card in a batch either');
select ok(not (public.student_safety_cards(null) @> jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1')))),
  'safety › with no list, another family''s parent never gets this child''s card');
select throws_ok($$ select public.request_safety_update(tests.uid('student_a1'), 'Change it') $$, 'PT403', 'not_allowed',
  'safety › another family''s parent cannot ask for an update');
select tests.login('teacher_a1');
select is((select count(*)::int from public.student_safety), 0, 'safety › teachers do not see the card (parents and admin only)');
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.student_safety), 0, 'safety › the student does not see the card');
select tests.login('admin_a');
select is(jsonb_array_length(public.safety_update_requests_open(tests.uid('school_a'))), 1, 'safety › the admin sees the open request');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('admin_a') and kind = 'safety_update_request'), 1,
  'safety › the admin is told about the request');
select tests.login('admin_b');
select throws_ok($$ select public.safety_update_requests_open(tests.uid('school_a')) $$, 'PT403', 'not_allowed',
  'safety › another school''s admin cannot list the requests');
select throws_ok($$ select public.set_student_safety(tests.uid('student_a1'), null, null, null, null, null) $$, 'PT403', 'not_allowed',
  'safety › another school''s admin cannot edit the card');
select is((select count(*)::int from public.student_safety), 0, 'safety › another school''s admin sees no card');
select tests.login('admin_a');
select lives_ok($$ select public.set_student_safety(tests.uid('student_a1'), 'Peanuts (DEMO)', 'Asthma (DEMO)',
  'Marcia Parentone', 'Mother', '876-555-0111') $$, 'safety › the admin saves the change');
select is(jsonb_array_length(public.safety_update_requests_open(tests.uid('school_a'))), 0, 'safety › saving closes the request');

-- ---------------------------------------------------------------- 6. Spotlight and concern notes
select tests.login('teacher_a1');
select lives_ok($$ select public.log_student_note(tests.uid('student_a1'), 'spotlight', 'Led her group brilliantly in maths today.') $$,
  'notes › the form teacher logs a Spotlight');
select lives_ok($$ select public.log_student_note(tests.uid('student_a1'), 'concern', 'Seemed tired all week; will check in.') $$,
  'notes › the form teacher logs a concern');
select throws_ok($$ select public.log_student_note(tests.uid('student_a1'), 'praise', 'Nope') $$, 'PT400', 'invalid_input',
  'notes › only Spotlight or concern');
select tests.login('teacher_a2');
select throws_ok($$ select public.log_student_note(tests.uid('student_a1'), 'spotlight', 'Not my student') $$, 'PT403', 'not_allowed',
  'notes › a teacher who does not teach the student is refused');
select is((select count(*)::int from public.student_notes), 0, 'notes › that teacher sees none of the notes');
select tests.login('parent_a1', 'aal1');
select is((select count(*)::int from public.student_notes), 1, 'notes › the parent sees the Spotlight only');
select is((select kind from public.student_notes), 'spotlight', 'notes › concern notes are for staff only');
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.student_notes), 1, 'notes › the student sees their Spotlight');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.student_notes), 0, 'notes › another family''s parent sees nothing');
select tests.login('parent_a1', 'aal1');
select throws_ok($$ select public.log_student_note(tests.uid('student_a1'), 'spotlight', 'Parents cannot write these') $$, 'PT403', 'not_allowed',
  'notes › a parent cannot write a note');
select tests.login('admin_a');
select is((select count(*)::int from public.student_notes), 2, 'notes › the school admin sees both');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and kind = 'spotlight'), 1,
  'notes › the parent is told about the Spotlight');

-- ---------------------------------------------------------------- 5. homework feedback
select tests.login('teacher_a1');
select lives_ok($$ select public.grade_homework(tests.uid('hw_7a'), tests.uid('student_a1'), '8/10', 'Neat working; check question 7.') $$,
  'homework › the subject teacher grades with feedback');
select throws_ok($$ select public.grade_homework(tests.uid('hw_7a'), tests.uid('student_a2'), 'A', null) $$, 'PT403', 'not_allowed',
  'homework › a student outside the class cannot be graded');
select throws_ok($$ select public.grade_homework(tests.uid('hw_7a'), tests.uid('student_a1'), null, null) $$, 'PT400', 'invalid_input',
  'homework › a grade or feedback is needed');
select tests.login('teacher_a2');
select throws_ok($$ select public.grade_homework(tests.uid('hw_7a'), tests.uid('student_a1'), 'A', null) $$, 'PT403', 'not_allowed',
  'homework › another teacher cannot grade it');
select tests.login('student_a1', 'aal1');
select is((select feedback from public.homework_feedback), 'Neat working; check question 7.', 'homework › the student reads the feedback');
select tests.login('parent_a1', 'aal1');
select is((select grade from public.homework_feedback), '8/10', 'homework › the parent sees the grade');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.homework_feedback), 0, 'homework › another family''s parent sees nothing');
select tests.login('student_a2', 'aal1');
select is((select count(*)::int from public.homework_feedback), 0, 'homework › another student sees nothing');

-- ---------------------------------------------------------------- 7. Term Calendar
select tests.login('parent_a1', 'aal1');
select is(jsonb_array_length(public.term_calendar(tests.uid('school_a')) -> 'terms'), 1, 'terms › a parent at the school reads the term list');
select is((public.term_calendar(tests.uid('school_a')) ->> 'can_edit'), 'false', 'terms › a parent cannot edit');
select ok(jsonb_array_length(public.term_calendar(tests.uid('school_a')) -> 'public_holidays') > 0, 'terms › Jamaican public holidays are listed');
select throws_ok($$ select public.save_term(tests.uid('school_a'), 2, 'Term 2', '2027-01-06', '2027-04-01') $$, 'PT403', 'not_allowed',
  'terms › a parent cannot change term dates');
select tests.login('teacher_a1');
select throws_ok($$ select public.save_term(tests.uid('school_a'), 2, 'Term 2', '2027-01-06', '2027-04-01') $$, 'PT403', 'not_allowed',
  'terms › a teacher cannot change term dates');
select tests.login('admin_a');
select lives_ok($$ select public.save_term(tests.uid('school_a'), 2, 'Term 2', '2027-01-06', '2027-04-01') $$, 'terms › the admin adds Term 2');
select throws_ok($$ select public.save_term(tests.uid('school_a'), 3, 'Term 3', '2027-03-01', '2027-05-01') $$, 'PT400', 'invalid_input',
  'terms › terms cannot overlap');
select throws_ok($$ select public.save_term(tests.uid('school_a'), 3, 'Term 3', '2027-04-19', '2027-09-01') $$, 'PT400', 'invalid_input',
  'terms › a term must be inside the school year');
select is(jsonb_array_length(public.term_calendar(tests.uid('school_a')) -> 'terms'), 2, 'terms › the list shows both terms');
select is(public.school_day(tests.uid('school_a'), '2027-01-11') ->> 'school_day', 'true', 'terms › the new term drives the shared term state');
select tests.login('admin_b');
select throws_ok($$ select public.save_term(tests.uid('school_a'), 3, 'Term 3', '2027-04-19', '2027-07-01') $$, 'PT403', 'not_allowed',
  'terms › another school''s admin cannot change them');
select tests.login('parent_b', 'aal1');
select throws_ok($$ select public.term_calendar(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'terms › a parent at another school is refused');

-- ---------------------------------------------------------------- 8. fee categories and the receipt
select tests.login('admin_a');
select lives_ok($$ select public.create_fee_item(tests.uid('school_a'), 'CSEC exam fee (DEMO)', 1500, null, null, 'exam') $$,
  'fees › the admin adds an exam fee');
select throws_ok($$ select public.create_fee_item(tests.uid('school_a'), 'Odd fee', 100, null, null, 'lottery') $$, 'PT400', 'invalid_input',
  'fees › only the four kinds of fee');
select lives_ok($$ select public.record_payment(tests.uid('student_a1'), 1500, 'bank_transfer', null, (now() at time zone 'America/Jamaica')::date) $$, 'fees › a bank payment is recorded');
select tests.login('parent_a1', 'aal1');
select is((public.fee_statement(tests.uid('student_a1')) -> 'charges' -> 0 ->> 'category'), 'exam', 'fees › the parent sees the kind of fee');
select is((public.fee_statement(tests.uid('student_a1')) -> 'school' ->> 'name'), 'Demo High School', 'fees › the receipt names the school');
select ok((public.fee_statement(tests.uid('student_a1')) -> 'payments' -> 0 ->> 'receipt_number') is not null, 'fees › the payment has a receipt number');
select tests.login('parent_a2', 'aal1');
select throws_ok($$ select public.fee_statement(tests.uid('student_a1')) $$, 'PT403', 'not_allowed', 'fees › another family''s parent cannot read the statement');

-- ---------------------------------------------------------------- 9. PATH watchlist
select tests.login('admin_a');
select is((public.path_watchlist(tests.uid('school_a')) ->> 'line'), '85', 'path › the line is 85%');
select is((public.path_watchlist(tests.uid('school_a')) -> 'students' -> 0 ->> 'student_id'), tests.uid('student_a1')::text,
  'path › the student who missed the day is listed');
select is((public.path_watchlist(tests.uid('school_a')) -> 'students' -> 0 ->> 'band'), 'below', 'path › under 85% is "below"');
select is(jsonb_array_length(public.path_watchlist(tests.uid('school_a')) -> 'students'), 1, 'path › students at 100% are not listed');
select is(jsonb_array_length(public.path_watchlist(tests.uid('school_a'), tests.uid('class_8b')) -> 'students'), 0, 'path › filtered by class');
select tests.login('teacher_a1');
select throws_ok($$ select public.path_watchlist(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'path › teachers cannot open the school watchlist');
select tests.login('parent_a1', 'aal1');
select throws_ok($$ select public.path_watchlist(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'path › parents cannot open it');
select tests.login('admin_b');
select throws_ok($$ select public.path_watchlist(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'path › another school''s admin cannot open it');
select tests.login('admin_a', 'aal1');
select throws_ok($$ select public.path_watchlist(tests.uid('school_a')) $$, 'PT403', 'not_allowed', 'path › the admin needs the authenticator code');

-- ---------------------------------------------------------------- signed-out visitors
select tests.as_anon();
select throws_ok($$ select public.term_calendar(tests.uid('school_a')) $$, '42501', null, 'signed out › cannot read the term list');
select throws_ok($$ select count(*) from public.student_safety $$, '42501', null, 'signed out › cannot read the medical cards');

select * from finish();
rollback;
