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
select lives_ok(format('select public.answer_permission_slip(%L, %L, true, %L)', (select id from slip), tests.uid('student_a1'), 'She has her inhaler.'),
  'consent › parent answers for own child only');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true)', (select id from slip), tests.uid('student_a2')), 'PT403', null,
  'consent: a parent cannot answer for another family''s child');
select is(jsonb_array_length(public.family_permission_slips()), 1, 'consent: the parent sees the slip for their child');
select throws_ok(format('select public.permission_slip_status(%L)', (select id from slip)), 'PT403', null, 'consent: a parent cannot see the whole class''s answers');
select is((select count(*)::int from public.permission_slip_replies), 1, 'consent: a parent reads only their own child''s answer');
select throws_ok(format('insert into public.permission_slip_replies (slip_id, student_id, school_id, answer, answered_by) values (%L, %L, %L, true, %L)',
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

select * from finish();
rollback;
