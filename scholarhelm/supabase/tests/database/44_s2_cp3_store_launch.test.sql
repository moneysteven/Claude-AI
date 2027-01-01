-- Test 44: Stage 2, Checkpoint 3 store-launch features (Friday 1 January 2027). Each feature is open to the
-- right people and no one else: a family never sees another family's choices, ticks or revision, and a
-- school never sees another school's lists, comments or notices.
--   alert choices and quiet hours, uniform and booklist, the revision checklist, scheduled and urgent
--   notices with read counts, the report comment bank.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------- 1. alert choices and quiet hours
select is(public.alert_category('attendance_absent'), 'attendance', 'alerts › an attendance alert is in Attendance');
select is(public.alert_category('marks_released'), 'grades', 'alerts › released marks are in Grades');
select is(public.alert_category('homework_graded'), 'homework', 'alerts › a homework alert is in Homework');
select is(public.alert_category('emergency'), 'urgent', 'alerts › an emergency is Urgent');
select is(public.alert_category('message'), 'other', 'alerts › anything else is Other');
select ok(public.in_quiet_hours('22:30', '21:00', '06:00'), 'quiet hours › 10:30 pm is inside 9 pm to 6 am');
select ok(public.in_quiet_hours('05:59', '21:00', '06:00'), 'quiet hours › 5:59 am is inside 9 pm to 6 am');
select ok(not public.in_quiet_hours('12:00', '21:00', '06:00'), 'quiet hours › noon is outside 9 pm to 6 am');
select ok(public.in_quiet_hours('13:00', '12:00', '14:00'), 'quiet hours › a daytime window works too');

:postgres
insert into public.notifications (school_id, user_id, kind, title) values
  (tests.uid('school_a'), tests.uid('parent_a1'), 'attendance_absent', 'Sasha was marked absent'),
  (tests.uid('school_a'), tests.uid('parent_a1'), 'marks_released', 'New marks'),
  (tests.uid('school_a'), tests.uid('parent_a1'), 'emergency', 'School closing early');

select tests.login('parent_a1', 'aal1');
select is(public.my_alert_count(), 3, 'alerts › with no choices saved, every unread alert counts');
select lives_ok($$ insert into public.notification_prefs (user_id, attendance) values (tests.uid('parent_a1'), false) $$,
  'alerts › a parent saves their own choices');
select is(public.my_alert_count(), 2, 'alerts › attendance alerts turned off no longer count');
select lives_ok($$ update public.notification_prefs set quiet_hours = true, quiet_start = '00:00', quiet_end = '23:59' where user_id = tests.uid('parent_a1') $$,
  'alerts › the parent turns quiet hours on');
select is(public.my_alert_count(), 1, 'alerts › in quiet hours only the urgent alert counts');
select throws_ok($$ insert into public.notification_prefs (user_id) values (tests.uid('parent_a2')) $$, '42501', null,
  'alerts › a parent cannot save choices for someone else');
select throws_ok($$ update public.notification_prefs set quiet_start = '10:00', quiet_end = '10:00' where user_id = tests.uid('parent_a1') $$,
  '23514', null, 'alerts › quiet hours must start and end at different times');

select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.notification_prefs), 0, 'alerts › another parent cannot see the choices');
select is(public.my_alert_count(), 0, 'alerts › another parent''s bell does not count the first parent''s alerts');
select lives_ok($$ update public.notification_prefs set attendance = true $$, 'alerts › an update by someone else runs ...');
:postgres
select is((select attendance from public.notification_prefs where user_id = tests.uid('parent_a1')), false,
  'alerts › ... but changes nothing');
select tests.login('admin_a');
select is((select count(*)::int from public.notification_prefs), 0, 'alerts › even the school admin cannot read a parent''s choices');

-- ---------------------------------------------------------------- 3. uniform and booklist
select tests.login('admin_a');
select lives_ok($$ insert into public.supply_items (id, school_id, grade_level, kind, item, created_by)
  values (tests.uid('supply_a'), tests.uid('school_a'), 7, 'uniform', 'School shirt (TEST)', tests.uid('admin_a')) $$,
  'supplies › the school admin adds an item to the Grade 7 list');
select tests.login('teacher_a1');
select throws_ok($$ insert into public.supply_items (school_id, grade_level, kind, item, created_by)
  values (tests.uid('school_a'), 7, 'book', 'Not allowed', tests.uid('teacher_a1')) $$, '42501', null,
  'supplies › a teacher cannot change the list');
select is((select count(*)::int from public.supply_items), 1, 'supplies › a teacher at the school can read the list');
select tests.login('admin_b');
select throws_ok($$ insert into public.supply_items (school_id, grade_level, kind, item, created_by)
  values (tests.uid('school_a'), 7, 'book', 'Other school', tests.uid('admin_b')) $$, '42501', null,
  'supplies › another school''s admin cannot add to this school''s list');
select is((select count(*)::int from public.supply_items), 0, 'supplies › another school''s admin sees none of it');
select lives_ok($$ update public.supply_items set item = 'Changed' $$, 'supplies › an update from another school runs ...');
select tests.login('parent_a1', 'aal1');
select is((select item from public.supply_items where id = tests.uid('supply_a')), 'School shirt (TEST)', 'supplies › ... but changes nothing');
select is((select count(*)::int from public.supply_items), 1, 'supplies › a parent at the school sees the list');
select lives_ok($$ insert into public.supply_ticks (item_id, student_id, school_id, ticked_by)
  values (tests.uid('supply_a'), tests.uid('student_a1'), tests.uid('school_a'), tests.uid('parent_a1')) $$,
  'supplies › a parent ticks an item for their own child');
select throws_ok($$ insert into public.supply_ticks (item_id, student_id, school_id, ticked_by)
  values (tests.uid('supply_a'), tests.uid('student_a2'), tests.uid('school_a'), tests.uid('parent_a1')) $$, '42501', null,
  'supplies › a parent cannot tick for another family''s child');
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.supply_ticks), 1, 'supplies › the student sees their family''s tick');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.supply_ticks), 0, 'supplies › another family sees no ticks');
select lives_ok($$ delete from public.supply_ticks $$, 'supplies › another family''s delete runs ...');
select tests.login('parent_b', 'aal1');
select is((select count(*)::int from public.supply_items), 0, 'supplies › a parent at another school sees no list');
select tests.login('teacher_a1');
select is((select count(*)::int from public.supply_ticks), 0, 'supplies › teachers do not see a family''s ticks');
:postgres
select is((select count(*)::int from public.supply_ticks), 1, 'supplies › ... and the tick is still there');

-- ---------------------------------------------------------------- 4. revision checklist
select tests.login('student_a1', 'aal1');
select lives_ok($$ insert into public.revision_checks (student_id, school_id, topic_key, checked_by)
  values (tests.uid('student_a1'), tests.uid('school_a'), 'csec-maths-algebra', tests.uid('student_a1')) $$,
  'revision › a student ticks a topic');
select throws_ok($$ insert into public.revision_checks (student_id, school_id, topic_key, checked_by)
  values (tests.uid('student_a1'), tests.uid('school_a'), 'Not a key!', tests.uid('student_a1')) $$, '23514', null,
  'revision › topic keys are short lower-case words');
select throws_ok($$ insert into public.revision_checks (student_id, school_id, topic_key, checked_by)
  values (tests.uid('student_a2'), tests.uid('school_a'), 'csec-maths-algebra', tests.uid('student_a1')) $$, '42501', null,
  'revision › a student cannot tick for another student');
select tests.login('parent_a1', 'aal1');
select is((select count(*)::int from public.revision_checks), 1, 'revision › the parent sees their child''s ticks');
select tests.login('parent_a2', 'aal1');
select is((select count(*)::int from public.revision_checks), 0, 'revision › another family sees none');
select tests.login('teacher_b');
select is((select count(*)::int from public.revision_checks), 0, 'revision › another school''s teacher sees none');

-- ---------------------------------------------------------------- 5a. scheduled and urgent notices
select tests.login('teacher_a1');
select lives_ok($$ select public.post_notice(tests.uid('school_a'), 'Quiz next week', 'Revise fractions.', 'class', tests.uid('class_7a'),
  null, now() + interval '2 days', false) $$, 'notices › a teacher schedules a notice for their class');
select throws_ok($$ select public.post_notice(tests.uid('school_a'), 'Too far', 'x', 'class', tests.uid('class_7a'), null, now() + interval '90 days') $$,
  'PT400', 'invalid_input', 'notices › no more than 60 days ahead');
select throws_ok($$ select public.post_notice(tests.uid('school_a'), 'Other class', 'x', 'class', tests.uid('class_8b'), null, now() + interval '1 day') $$,
  'PT403', 'not_allowed', 'notices › a teacher cannot schedule for a class they do not teach');
select lives_ok($$ select public.post_notice(tests.uid('school_a'), 'Early pick-up today', 'School closes at noon.', 'class', tests.uid('class_7a'),
  null, null, true) $$, 'notices › a teacher posts an urgent notice now');
select is((select count(*)::int from public.notices where title = 'Quiz next week'), 1, 'notices › the author sees the scheduled notice');
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.notices where title = 'Quiz next week'), 0, 'notices › the class does not see it before its time');
select is((select urgent from public.notices where title = 'Early pick-up today'), true, 'notices › the class sees the urgent notice, marked urgent');
select lives_ok($$ select public.mark_notice_read((select id from public.notices where title = 'Early pick-up today')) $$,
  'notices › the student opens it');
select tests.login('teacher_a1');
select is((select read_count from public.notice_receipts(tests.uid('school_a')) r join public.notices n on n.id = r.notice_id where n.title = 'Early pick-up today'),
  1, 'notices › the author sees one read');
select is((select audience_count from public.notice_receipts(tests.uid('school_a')) r join public.notices n on n.id = r.notice_id where n.title = 'Early pick-up today'),
  null, 'notices › a class notice has no "out of" (the row rules do not show a teacher every family account)');
select tests.login('admin_a');
select is((select count(*)::int from public.notice_receipts(tests.uid('school_a'))), 1, 'notices › the office sees the school''s urgent notices');
select lives_ok($$ select public.post_notice(tests.uid('school_a'), 'Water off today', 'Bring a bottle.', 'parents', null, null, null, true) $$,
  'notices › the office posts an urgent notice to all parents');
select ok((select audience_count from public.notice_receipts(tests.uid('school_a')) r join public.notices n on n.id = r.notice_id where n.title = 'Water off today') >= 2,
  'notices › the office sees it is out of every parent account at the school');
select tests.login('teacher_a2');
select is((select count(*)::int from public.notice_receipts(tests.uid('school_a'))), 0, 'notices › another teacher does not see read counts for notices that are not theirs');
select tests.login('admin_b');
select is((select count(*)::int from public.notice_receipts(tests.uid('school_a'))), 0, 'notices › another school''s admin sees nothing');
select tests.login('parent_a1', 'aal1');
select is((select count(*)::int from public.notice_receipts(tests.uid('school_a'))), 0, 'notices › a parent sees no read counts');

-- ---------------------------------------------------------------- 5b. report comment bank
select tests.login('teacher_a1');
select lives_ok($$ insert into public.comment_bank (id, school_id, category, body, created_by)
  values (tests.uid('comment_a'), tests.uid('school_a'), 'strength', '{name} works carefully.', tests.uid('teacher_a1')) $$,
  'comments › a teacher adds a comment to the school''s bank');
select throws_ok($$ insert into public.comment_bank (school_id, category, body, created_by)
  values (tests.uid('school_a'), 'strength', 'Pretending to be someone else', tests.uid('teacher_a2')) $$, '42501', null,
  'comments › a teacher cannot add a comment in another teacher''s name');
select tests.login('teacher_a2');
select is((select count(*)::int from public.comment_bank), 1, 'comments › another teacher at the school can use it');
select lives_ok($$ delete from public.comment_bank where id = tests.uid('comment_a') $$, 'comments › another teacher''s delete runs ...');
select is((select count(*)::int from public.comment_bank), 1, 'comments › ... but removes nothing');
select tests.login('teacher_b');
select is((select count(*)::int from public.comment_bank), 0, 'comments › a teacher at another school sees none');
select throws_ok($$ insert into public.comment_bank (school_id, category, body, created_by)
  values (tests.uid('school_a'), 'general', 'Other school', tests.uid('teacher_b')) $$, '42501', null,
  'comments › a teacher at another school cannot add to it');
select tests.login('parent_a1', 'aal1');
select is((select count(*)::int from public.comment_bank), 0, 'comments › parents never see the comment bank');
select tests.login('student_a1', 'aal1');
select is((select count(*)::int from public.comment_bank), 0, 'comments › students never see the comment bank');
select tests.login('admin_a');
select lives_ok($$ delete from public.comment_bank where id = tests.uid('comment_a') $$, 'comments › the office can delete a comment');
:postgres
select is((select count(*)::int from public.comment_bank where id = tests.uid('comment_a')), 0, 'comments › it is gone');

-- ---------------------------------------------------------------- signed out
:anon
select throws_ok($$ select count(*) from public.notification_prefs $$, '42501', null, 'signed out › cannot read alert choices');
select throws_ok($$ select count(*) from public.supply_items $$, '42501', null, 'signed out › cannot read the lists');
select throws_ok($$ select count(*) from public.comment_bank $$, '42501', null, 'signed out › cannot read the comment bank');
select throws_ok($$ select public.my_alert_count() $$, '42501', null, 'signed out › cannot count alerts');

select * from finish();
rollback;
