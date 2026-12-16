-- Step 4b (docs/PHASES.md): calendar, permission slips, meetings, weekly
-- summary, term report, homework hand-in, staff search, primary schools.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- calendar › admin adds event and families see it
-- =====================================================================
select tests.login('admin_a');
create temp table cal_ev on commit drop as
  select public.add_calendar_event(tests.uid('school_a'), 'Sports day', '2026-12-17', null, 'sports', 'Wear house colours.') as id;
grant select on cal_ev to public;
select throws_ok(format('select public.add_calendar_event(%L, %L, %L)', tests.uid('school_b'), 'Not mine', '2026-12-17'), 'PT403', null,
  'calendar: an admin cannot add to another school''s calendar');
select throws_ok(format('select public.add_calendar_event(%L, %L, %L, %L)', tests.uid('school_a'), 'Backwards', '2026-12-17', '2026-12-10'), 'PT400', null,
  'calendar: the last day cannot be before the first');
select tests.login('parent_a1');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> jsonb_build_array(jsonb_build_object('title', 'Sports day', 'kind', 'sports', 'from', '2026-12-17')),
  'calendar › admin adds event and families see it');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Christmas Day", "kind": "holiday"}]',
  'calendar: national holidays are on it');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Term 1 ends", "kind": "term", "from": "2026-12-18"}]',
  'calendar: term dates are on it');
select throws_ok(format('select public.add_calendar_event(%L, %L, %L)', tests.uid('school_a'), 'Parent event', '2026-12-17'), 'PT403', null,
  'calendar: a parent cannot add events');
select throws_ok(format('select public.remove_calendar_event(%L)', (select id from cal_ev)), 'PT403', null, 'calendar: a parent cannot remove events');
select tests.login('student_a1');
select ok(public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Sports day"}]', 'calendar: students see it');
select tests.login('parent_b');
select throws_ok(format('select public.school_calendar(%L, %L, %L)', tests.uid('school_a'), '2026-12-01', '2026-12-31'), 'PT403', null,
  'calendar: another school''s family cannot read it');
select throws_ok(format('select public.school_calendar(%L, %L, %L)', tests.uid('school_b'), '2026-01-01', '2026-12-31'), 'PT400', null,
  'calendar: one month at a time');
select tests.login('admin_a');
select lives_ok(format('select public.remove_calendar_event(%L)', (select id from cal_ev)), 'calendar: the admin removes an event');
select ok(not (public.school_calendar(tests.uid('school_a'), '2026-12-01', '2026-12-31') @> '[{"title": "Sports day"}]'), 'calendar: a removed event is gone');
reset role;
select ok(exists (select 1 from public.audit_log where table_name = 'calendar_events' and note = 'Calendar event removed'), 'calendar: changes are in the audit log');

-- =====================================================================
-- consent › parent answers for own child only
-- =====================================================================
select tests.login('teacher_a1');
create temp table slip on commit drop as
  select public.send_permission_slip(tests.uid('class_7a'), 'Trip to Hope Gardens', 'Bring lunch.', (now() at time zone 'America/Jamaica')::date + 10, (now() at time zone 'America/Jamaica')::date + 5) as id;
grant select on slip to public;
select throws_ok(format('select public.send_permission_slip(%L, %L, null, %L, %L)', tests.uid('class_8b'), 'Not my class', (now() at time zone 'America/Jamaica')::date + 10, (now() at time zone 'America/Jamaica')::date + 5),
  'PT403', null, 'consent: a teacher cannot send a slip to a class they do not teach');
reset role;
select ok(exists (select 1 from public.notifications where user_id = tests.uid('parent_a1') and kind = 'permission_slip'), 'consent: the class''s parents are told');
select ok(not exists (select 1 from public.notifications where user_id = tests.uid('parent_a2') and kind = 'permission_slip'), 'consent: other classes'' parents are not told');
select tests.login('parent_a1');
select lives_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true, %L)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[[10,10,40,30,80,20]]', 'She has her inhaler.'),
  'consent › parent answers for own child only');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, true)', (select id from slip), tests.uid('student_a2'), 'Pam Parentone'), 'PT403', null,
  'consent: a parent cannot answer for another family''s child');
select is(jsonb_array_length(public.family_permission_slips()), 1, 'consent: the parent sees the slip for their child');
select throws_ok(format('select public.permission_slip_status(%L)', (select id from slip)), 'PT403', null, 'consent: a parent cannot see the whole class''s answers');
select is((select count(*)::int from public.permission_slip_replies), 1, 'consent: a parent reads only their own child''s answer');
select throws_ok(format('insert into public.permission_slip_replies (slip_id, student_id, school_id, answer, answered_by, signed_name, declaration, signature_kind) values (%L, %L, %L, true, %L, ''Pam Parentone'', ''I am the parent or guardian of Sasha.'', ''typed'')',
  (select id from slip), tests.uid('student_a2'), tests.uid('school_a'), tests.uid('parent_a1')), '42501', null, 'consent: no direct writes');
select tests.login('parent_a2');
select is(jsonb_array_length(public.family_permission_slips()), 0, 'consent: another class''s parent does not see it');
select is((select count(*)::int from public.permission_slip_replies), 0, 'consent: another family reads no answers');
select tests.login('student_a1');
select is((select count(*)::int from public.permission_slip_replies), 0, 'consent: students do not read the answers');
-- consent › teacher sees who has not answered
reset role;
create temp table class_size on commit drop as
  select count(*)::int as n from public.students where class_id = tests.uid('class_7a') and deleted_at is null and status = 'enrolled';
grant select on class_size to public;
select tests.login('teacher_a1');
select is((select count(*)::int from jsonb_array_elements(public.permission_slip_status((select id from slip))) x where x -> 'answer' = 'null'::jsonb),
  (select n - 1 from class_size),
  'consent › teacher sees who has not answered');
select ok((public.staff_permission_slips(tests.uid('school_a')) -> 'slips' -> 0 ->> 'yes')::int = 1, 'consent: the teacher''s list counts the answers');
select ok(public.remind_permission_slip((select id from slip)) > 0, 'consent: one reminder goes to the families still waiting');
select throws_ok(format('select public.remind_permission_slip(%L)', (select id from slip)), 'PT400', null, 'consent: only one reminder');
select tests.login('teacher_a2');
select throws_ok(format('select public.permission_slip_status(%L)', (select id from slip)), 'PT403', null, 'consent: another class''s teacher cannot see the answers');
select tests.login('admin_b');
select throws_ok(format('select public.permission_slip_status(%L)', (select id from slip)), 'PT403', null, 'consent: another school''s admin cannot see the answers');
reset role;
select ok(exists (select 1 from public.audit_log where action = 'list_open' and note like '%permission_slip_status%' or (action = 'list_open' and new_data ->> 'fn' = 'permission_slip_status')),
  'consent: opening the answers is logged');

-- =====================================================================
-- meetings › slot booked only once
-- =====================================================================
select tests.login('teacher_a1');
select is(public.open_meeting_slots(tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date + 7, '15:00', 3, 15, 'Room 7A'), 3, 'meetings: a teacher opens three times');
select throws_ok(format('select public.open_meeting_slots(%L, %L, %L, 1, 15)', tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date + 7, '15:10'),
  'PT409', null, 'meetings: a teacher cannot open overlapping times');
reset role;
create temp table slot1 on commit drop as select id from public.meeting_slots where teacher_id = tests.uid('teacher_a1') order by starts_at limit 1;
grant select on slot1 to public;
-- parent_a2's child is in 8B: add them to 7A's family for this test by a second child would be needed;
-- instead, a second guardian of student_a1 competes for the same slot.
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, receives_alerts)
values (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a2'), 'father', now(), true);
select tests.login('parent_a1');
create temp table booking1 on commit drop as select public.book_meeting((select id from slot1), tests.uid('student_a1'), 'About maths.') as id;
grant select on booking1 to public;
select ok((select id from booking1) is not null, 'meetings: a parent books a time with their child''s teacher');
select tests.login('parent_a2');
select throws_ok(format('select public.book_meeting(%L, %L)', (select id from slot1), tests.uid('student_a1')), 'PT409', null,
  'meetings › slot booked only once');
reset role;
select throws_ok(format('insert into public.meeting_bookings (slot_id, school_id, student_id, parent_id) values (%L, %L, %L, %L)',
  (select id from slot1), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a2')), '23505', null,
  'meetings: the database itself refuses a second booking of one slot');
select tests.login('parent_a2');
select throws_ok(format('select public.book_meeting(%L, %L)', (select id from slot1), tests.uid('student_a2')), 'PT403', null,
  'meetings: a parent cannot book a teacher who does not teach their child');
select is((select count(*)::int from public.meeting_bookings), 0, 'meetings: a parent does not read another family''s booking');
select tests.login('parent_b');
select throws_ok(format('select public.book_meeting(%L, %L)', (select id from slot1), tests.uid('student_b1')), 'PT403', null,
  'meetings: another school''s parent cannot book');
select is((select count(*)::int from public.meeting_slots), 0, 'meetings: another school''s parent does not see the times');
select tests.login('teacher_a1');
select is((select count(*)::int from jsonb_array_elements(public.teacher_meetings()) x where x ->> 'booking_id' is not null), 1, 'meetings: the teacher sees the booking');
select tests.login('teacher_a2');
select is((select count(*)::int from public.meeting_bookings), 0, 'meetings: another teacher does not see it');
select throws_ok(format('select public.cancel_meeting_booking(%L)', (select id from booking1)), 'PT403', null, 'meetings: another teacher cannot cancel it');
select tests.login('student_a1');
select throws_ok(format('select public.open_meeting_slots(%L, %L, %L, 1, 15)', tests.uid('school_a'), (now() at time zone 'America/Jamaica')::date + 8, '15:00'),
  'PT403', null, 'meetings: students cannot open times');
select tests.login('parent_a1');
select lives_ok(format('select public.cancel_meeting_booking(%L)', (select id from booking1)), 'meetings: the parent cancels');
select tests.login('parent_a2');
select ok(public.book_meeting((select id from slot1), tests.uid('student_a1')) is not null, 'meetings: a cancelled time can be booked again');
-- Removing a time: only its own teacher (or the admin); the booking on it goes too.
select tests.login('teacher_a2');
select throws_ok(format('select public.cancel_meeting_slot(%L)', (select id from slot1)), 'PT403', null, 'meetings: another teacher cannot remove a time');
select tests.login('parent_a2');
select throws_ok(format('select public.cancel_meeting_slot(%L)', (select id from slot1)), 'PT403', null, 'meetings: a parent cannot remove a time');
select tests.login('teacher_a1');
select lives_ok(format('select public.cancel_meeting_slot(%L)', (select id from slot1)), 'meetings: the teacher removes a booked time');
reset role;
select is((select count(*)::int from public.meeting_bookings where slot_id = (select id from slot1) and cancelled_at is null), 0,
  'meetings: removing a time cancels the booking on it');
select tests.login('parent_a2');
select throws_ok(format('select public.book_meeting(%L, %L)', (select id from slot1), tests.uid('student_a1')), 'PT403', null,
  'meetings: a removed time cannot be booked');
reset role;

-- =====================================================================
-- summary › weekly card per child
-- =====================================================================
select tests.login('parent_a1');
select is(jsonb_array_length(public.weekly_summary() -> 'children'), 1, 'summary › weekly card per child');
select is(public.weekly_summary() -> 'children' -> 0 ->> 'student_id', tests.uid('student_a1')::text, 'summary: the card is for the parent''s own child');
select ok(public.weekly_summary() -> 'children' -> 0 ? 'attendance' and public.weekly_summary() -> 'children' -> 0 ? 'homework'
          and public.weekly_summary() -> 'children' -> 0 ? 'marks' and public.weekly_summary() -> 'children' -> 0 ? 'merits'
          and public.weekly_summary() -> 'children' -> 0 ? 'attention', 'summary: attendance, homework, marks, merits and needs-attention');
select ok(not (public.weekly_summary() -> 'children' -> 0 -> 'attention' ? 'slip'), 'summary: a permission slip already answered does not need the parent');
reset role;
delete from public.permission_slip_replies where student_id = tests.uid('student_a1');
select tests.login('parent_a1');
select ok(public.weekly_summary() -> 'children' -> 0 -> 'attention' ? 'slip', 'summary: an unanswered permission slip needs the parent');
select tests.login('parent_b');
select ok(not (public.weekly_summary()::text like '%' || tests.uid('student_a1')::text || '%'), 'summary: another family''s child is never in it');
select tests.login('teacher_a1');
select is(jsonb_array_length(public.weekly_summary() -> 'children'), 0, 'summary: staff get no family cards');

-- =====================================================================
-- report › parent sees released term report only
-- =====================================================================
select tests.login('parent_a1');
select is((select array_agg(k order by k) from jsonb_object_keys(public.term_report(tests.uid('student_a1'), tests.uid('term_a'))) k),
  array['ready', 'term', 'term_id'], 'report: a draft report is not shown to the family');
select is(public.term_report(tests.uid('student_a1'), tests.uid('term_a')) -> 'ready', 'false'::jsonb, 'report: (not ready) a draft report is not shown to the family');
select throws_ok(format('select public.save_report_card(%L, %L, %L)', tests.uid('student_a1'), tests.uid('term_a'), 'Lovely.'), 'PT403', null,
  'report: a parent cannot write the report');
select tests.login('teacher_a2');
select throws_ok(format('select public.save_report_card(%L, %L, %L)', tests.uid('student_a1'), tests.uid('term_a'), 'Not my class.'), 'PT403', null,
  'report: only the form teacher or admin writes it');
select tests.login('teacher_a1');
select lives_ok(format('select public.save_report_card(%L, %L, %L)', tests.uid('student_a1'), tests.uid('term_a'), 'A steady term. Keep reading every night.'),
  'report: the form teacher saves a draft');
select is(public.term_report(tests.uid('student_a1'), tests.uid('term_a')) ->> 'status', 'draft', 'report: the teacher sees the draft');
select is(public.report_class_list(tests.uid('class_7a'), tests.uid('term_a')) -> 0 ? 'status', true, 'report: the form class list shows each report''s state');
select tests.login('parent_a1');
select is((select array_agg(k order by k) from jsonb_object_keys(public.term_report(tests.uid('student_a1'), tests.uid('term_a'))) k),
  array['ready', 'term', 'term_id'], 'report: still hidden from the family while it is a draft');
select is(public.term_report(tests.uid('student_a1'), tests.uid('term_a')) -> 'ready', 'false'::jsonb, 'report: (not ready) still hidden from the family while it is a draft');
select tests.login('teacher_a1');
select lives_ok(format('select public.save_report_card(%L, %L, %L, true)', tests.uid('student_a1'), tests.uid('term_a'), 'A steady term. Keep reading every night.'),
  'report: the form teacher releases it');
select tests.login('parent_a1');
select is(public.term_report(tests.uid('student_a1'), tests.uid('term_a')) ->> 'comment', 'A steady term. Keep reading every night.',
  'report › parent sees released term report only');
select ok(jsonb_typeof(public.term_report(tests.uid('student_a1'), tests.uid('term_a')) -> 'subjects') = 'array', 'report: subjects and marks are on it');
select throws_ok(format('select public.term_report(%L, %L)', tests.uid('student_a2'), tests.uid('term_a')), 'PT403', null,
  'report: a parent cannot read another family''s report');
select tests.login('student_a1');
select is(public.term_report(tests.uid('student_a1'), tests.uid('term_a')) ->> 'status', 'published', 'report: the student reads their own released report');
select tests.login('parent_b');
select throws_ok(format('select public.term_report(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT403', null,
  'report: another school''s family cannot read it');
reset role;
select ok(exists (select 1 from public.notifications where user_id = tests.uid('parent_a1') and kind = 'term_report'), 'report: the family is told when it is released');

-- =====================================================================
-- handin › student marks done and teacher sees it
-- =====================================================================
reset role;
insert into public.homework (id, school_id, class_subject_id, title, set_on, due_on, posted_by)
values (tests.uid('hw_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), 'Fractions page 12', (now() at time zone 'America/Jamaica')::date,
        (now() at time zone 'America/Jamaica')::date + 3, tests.uid('teacher_a1'));
select tests.login('student_a1');
select lives_ok(format('select public.mark_homework_done(%L, true)', tests.uid('hw_7a')), 'handin: the student marks it done');
select is(public.upload_check('handin', tests.uid('school_a'), tests.uid('hw_7a')) ->> 'folder', tests.uid('school_a')::text || '/handins',
  'handin › attachment goes through upload checks');
select throws_ok(format('select public.attach_handin_file(%L, %L)', tests.uid('hw_7a'), tests.uid('school_a')::text || '/handins/not-uploaded.jpeg'),
  'PT400', null, 'handin: a file that did not go through the upload checks is refused');
reset role;
insert into private.uploads (user_id, school_id, purpose, ref_id, bucket, path, bytes, kind)
values (tests.uid('student_a1'), tests.uid('school_a'), 'handin', tests.uid('hw_7a'), 'homework', tests.uid('school_a')::text || '/handins/work.jpeg', 1000, 'jpeg');
select tests.login('student_a1');
select lives_ok(format('select public.attach_handin_file(%L, %L)', tests.uid('hw_7a'), tests.uid('school_a')::text || '/handins/work.jpeg'),
  'handin: the checked file is attached to the student''s own hand-in');
select ok(rls.can_open_homework_file(tests.uid('school_a')::text || '/handins/work.jpeg'), 'handin: the student can open their own file');
select tests.login('teacher_a1');
select is((select x ->> 'file_path' from jsonb_array_elements(public.homework_handins(tests.uid('hw_7a'))) x where x ->> 'student_id' = tests.uid('student_a1')::text),
  tests.uid('school_a')::text || '/handins/work.jpeg', 'handin › student marks done and teacher sees it');
select ok(rls.can_open_homework_file(tests.uid('school_a')::text || '/handins/work.jpeg'), 'handin: the subject teacher can open the file');
select tests.login('parent_a1');
select ok(rls.can_open_homework_file(tests.uid('school_a')::text || '/handins/work.jpeg'), 'handin: the student''s parent can open the file');
select throws_ok(format('select public.upload_check(%L, %L, %L)', 'handin', tests.uid('school_a'), tests.uid('hw_7a')), 'PT403', null,
  'handin: a parent cannot hand in for the student');
select throws_ok(format('select public.homework_handins(%L)', tests.uid('hw_7a')), 'PT403', null, 'handin: a parent cannot see the class list');
-- (parent_a2 was made a second guardian of student_a1 in the meetings tests above.)
reset role;
update public.guardian_links set deleted_at = now() where guardian_user_id = tests.uid('parent_a2') and student_id = tests.uid('student_a1');
select tests.login('parent_a2');
select ok(not rls.can_open_homework_file(tests.uid('school_a')::text || '/handins/work.jpeg'), 'handin: another family cannot open the file');
select tests.login('parent_b');
select ok(not rls.can_open_homework_file(tests.uid('school_a')::text || '/handins/work.jpeg'), 'handin: another school''s family cannot open the file');
select tests.login('teacher_a2');
select ok(not rls.can_open_homework_file(tests.uid('school_a')::text || '/handins/work.jpeg'), 'handin: another class''s teacher cannot open the file');
select throws_ok(format('select public.homework_handins(%L)', tests.uid('hw_7a')), 'PT403', null, 'handin: another class''s teacher cannot see who handed in');
select tests.login('admin_b');
select throws_ok(format('select public.homework_handins(%L)', tests.uid('hw_7a')), 'PT403', null, 'handin: another school cannot see who handed in');

-- =====================================================================
-- search › staff find student by name; families cannot
-- =====================================================================
select tests.login('teacher_a1');
select ok(public.staff_search(tests.uid('school_a'), 'Parentone') -> 'students' @> jsonb_build_array(jsonb_build_object('id', tests.uid('student_a1'))),
  'search › staff find student by name; families cannot');
select throws_ok(format('select public.staff_search(%L, %L)', tests.uid('school_a'), 'a'), 'PT400', null, 'search: at least 2 letters');
select ok(not (public.staff_search(tests.uid('school_a'), 'DHS-0002') -> 'students' @> jsonb_build_array(jsonb_build_object('id', tests.uid('student_a2')))),
  'search: a teacher finds only pupils they teach');
select ok(public.staff_search(tests.uid('school_a'), '7A') -> 'classes' @> '[{"name": "7A"}]', 'search: a teacher finds their class by name');
select ok(not (public.staff_search(tests.uid('school_a'), '8B') -> 'classes' @> '[{"name": "8B"}]'), 'search: but not a class they do not teach');
select ok(public.staff_search(tests.uid('school_a'), '%%') -> 'students' = '[]'::jsonb, 'search: % is a plain character, not a wildcard');
select tests.login('admin_a');
select ok(public.staff_search(tests.uid('school_a'), 'DHS-0002') -> 'students' @> jsonb_build_array(jsonb_build_object('id', tests.uid('student_a2'))),
  'search: the admin searches the whole school');
select throws_ok(format('select public.staff_search(%L, %L)', tests.uid('school_b'), 'Bree'), 'PT403', null, 'search: not another school');
select tests.login('parent_a1');
select throws_ok(format('select public.staff_search(%L, %L)', tests.uid('school_a'), 'Parentone'), 'PT403', null, 'search: parents cannot search');
select tests.login('student_a1');
select throws_ok(format('select public.staff_search(%L, %L)', tests.uid('school_a'), 'Parentone'), 'PT403', null, 'search: students cannot search');

-- =====================================================================
-- primary › new features work for primary schools
-- (school_b is a primary school; its class gets a school-chosen name.)
-- =====================================================================
reset role;
update public.classes set name = '1 Blue' where id = tests.uid('class_4b');
select tests.login('admin_b');
select ok(public.add_calendar_event(tests.uid('school_b'), 'Harvest assembly', (now() at time zone 'America/Jamaica')::date + 3) is not null, 'primary: the admin adds to the calendar');
select tests.login('teacher_b');
create temp table slip_b on commit drop as
  select public.send_permission_slip(tests.uid('class_4b'), 'Walk to the park', null, (now() at time zone 'America/Jamaica')::date + 6, (now() at time zone 'America/Jamaica')::date + 4) as id;
grant select on slip_b to public;
select is(public.open_meeting_slots(tests.uid('school_b'), (now() at time zone 'America/Jamaica')::date + 6, '14:00', 2, 10), 2, 'primary: the teacher opens meeting times');
select ok(public.staff_search(tests.uid('school_b'), '1 Blue') -> 'classes' @> '[{"name": "1 Blue"}]', 'primary: search finds the class by its own name');
select lives_ok(format('select public.save_report_card(%L, %L, %L, true)', tests.uid('student_b1'), tests.uid('term_b'), 'A happy term.'), 'primary: the form teacher releases a report');
select tests.login('parent_b');
select ok(public.school_calendar(tests.uid('school_b'), (now() at time zone 'America/Jamaica')::date, (now() at time zone 'America/Jamaica')::date + 30)
          @> '[{"title": "Harvest assembly"}]', 'primary: the family sees the calendar');
select lives_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, true)', (select id from slip_b), tests.uid('student_b1'), 'Paula Primary'), 'primary: the parent answers the slip');
select ok(public.book_meeting((select (x ->> 'slot_id')::uuid from jsonb_array_elements(public.family_meetings() -> 'free') x limit 1), tests.uid('student_b1')) is not null,
  'primary: the parent books a meeting');
select is(public.weekly_summary() -> 'children' -> 0 ->> 'class', '1 Blue', 'primary: the weekly card shows the school''s class name');
select is(public.term_report(tests.uid('student_b1'), tests.uid('term_b')) ->> 'class', '1 Blue', 'primary › new features work for primary schools');

select * from finish();
rollback;
