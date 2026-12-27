-- Test 18: server code that no earlier test ran (found by the statement
-- coverage check, docs/CHECKS.md): the nightly clean-up, the sign-in
-- attempt counter, the live-mode guard, the one-row settings table, the
-- authenticator audit entry, the bus route problems (R2 to R7), and the
-- refusals of add_class, create_assessment and review_absence_note.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Sign-in attempt counter (auth_attempt_record, auth_attempt_check)
-- ---------------------------------------------------------------
set local role service_role;
select throws_ok($$select public.auth_attempt_record('not a hash', false)$$, 'PT400', null,
  'sign-in counter: an identifier that is not a hash is refused');
select throws_ok($$select public.auth_attempt_check('NOT A HASH')$$, 'PT400', null,
  'sign-in counter: checking with something that is not a hash is refused');
select lives_ok($$select public.auth_attempt_record(repeat('b', 64), false, 'not an address')$$,
  'sign-in counter: a bad address is stored as empty, not refused');
select is(public.auth_attempt_check(repeat('b', 64)), '{"allowed": true, "failures": 1}'::jsonb,
  'sign-in counter: one failure still allows another try');
select public.auth_attempt_record(repeat('b', 64), false, '203.0.113.9') from generate_series(1, 4);
select is(public.auth_attempt_check(repeat('b', 64)) ->> 'allowed', 'false',
  'sign-in counter: five failures in 15 minutes stop further tries');
select ok((public.auth_attempt_check(repeat('b', 64)) ->> 'retry_after_seconds')::int between 1 and 900,
  'sign-in counter: it says how many seconds to wait');
select public.auth_attempt_record(repeat('b', 64), true, '203.0.113.9');
select is(public.auth_attempt_check(repeat('b', 64)), '{"allowed": true, "failures": 0}'::jsonb,
  'sign-in counter: a good sign-in clears the failures');
reset role;
select is((select count(*)::int from public.audit_log where table_name = 'auth' and row_id = left(repeat('b', 64), 12)), 6,
  'sign-in counter: every attempt is in the audit log, by hash prefix only');
:login('admin_a');
select throws_ok($$select public.auth_attempt_check(repeat('b', 64))$$, '42501', null,
  'sign-in counter: a signed-in person cannot call it');
:postgres

-- ---------------------------------------------------------------
-- Live mode guard and the one-row settings table
-- ---------------------------------------------------------------
select throws_like($$update public.app_settings set live_mode = true, live_mode_changed_by = 'Test owner'$$,
  '%Unconfirmed BEFORE-REAL-DATA checks%', 'live mode: refused while go-live checks are unconfirmed');
update public.go_live_checks set confirmed_at = now(), confirmed_by = 'Test owner';
select throws_like($$update public.app_settings set live_mode = true, live_mode_changed_by = 'Test owner'$$,
  '%Demo schools still exist%', 'live mode: refused while demo schools exist');
update public.schools set is_demo = false;
select throws_like($$update public.app_settings set live_mode = true, live_mode_changed_by = 'Test owner'$$,
  '%Demo accounts still exist%', 'live mode: refused while demo accounts exist');
update public.profiles set is_demo = false;
select throws_like($$update public.app_settings set live_mode = true, live_mode_changed_by = null$$,
  '%Record who turned it on%', 'live mode: refused without the name of who turned it on');
select lives_ok($$update public.app_settings set live_mode = true, live_mode_changed_by = 'Test owner'$$,
  'live mode: allowed once everything is confirmed and the demo is gone');
select isnt((select live_mode_changed_at from public.app_settings), null, 'live mode: the time it was turned on is kept');
select throws_ok($$insert into public.app_settings (id, live_mode, demo_banner_text) values (false, false, 'x')$$,
  '23514', null, 'settings: a second row is refused');
select throws_like($$delete from public.app_settings$$, '%exactly one row%', 'settings: the row cannot be deleted');

-- ---------------------------------------------------------------
-- Audit entry when an authenticator app is set up (private.log_mfa_factor)
-- ---------------------------------------------------------------
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values (tests.uid('factor_a'), tests.uid('teacher_a2'), 'Test phone', 'totp', 'unverified', now(), now());
select is((select count(*)::int from public.audit_log where action = 'mfa_enrolled' and row_id = tests.uid('factor_a')::text), 0,
  'authenticator: nothing is logged before the code is confirmed');
update auth.mfa_factors set status = 'verified' where id = tests.uid('factor_a');
select is((select count(*)::int from public.audit_log where action = 'mfa_enrolled' and row_id = tests.uid('factor_a')::text), 1,
  'authenticator: setting it up is written to the audit log');

-- ---------------------------------------------------------------
-- Bus route problems (private.route_problems), rules R2 to R7
-- ---------------------------------------------------------------
select is((select count(*)::int from private.route_problems(tests.uid('route_a1'))), 0,
  'route problems: a ready route has none');
select is((select count(*)::int from private.route_problems(tests.uid('no_such_route'))), 0,
  'route problems: an unknown route gives an empty list');
insert into public.bus_routes (id, school_id, bus_id, name, direction)
values (tests.uid('route_a3'), tests.uid('school_a'), tests.uid('bus_a2'), 'Empty route', 'from_school');
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R2' and message like '%has no stops%'),
  'route problems: a route with no stops says so (R2)');
update public.bus_trackers set revoked_at = now() where bus_id = tests.uid('bus_a2');
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R5'),
  'route problems: a route whose bus has no GPS tracker says so (R5; it asked for a driver until Checkpoint 4)');
update public.bus_trackers set revoked_at = null where bus_id = tests.uid('bus_a2');
insert into public.route_stops (school_id, route_id, seq, name, lat, lng) values
  (tests.uid('school_a'), tests.uid('route_a3'), 1, 'Far gate', 17.960000, -76.880000),
  (tests.uid('school_a'), tests.uid('route_a3'), 2, 'Out at sea', 17.000000, -79.000000);
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R2' and message like '%Out at sea%'),
  'route problems: a stop outside every parish is named (R2)');
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R3' and message like '%Far gate%'),
  'route problems: a stop in another parish is named (R3)');
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R7' and message like '%first stop%'),
  'route problems: a route home must start near the school (R7)');
update public.bus_routes set cross_parish = true where id = tests.uid('route_a3');
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R3' and message like '%no admin has approved%'),
  'route problems: an unapproved cross-parish route says so (R3)');
delete from public.school_locations where school_id = tests.uid('school_a');
select ok(exists (select 1 from private.route_problems(tests.uid('route_a3')) where rule = 'R6'),
  'route problems: a school with no map pin says so (R6)');

-- ---------------------------------------------------------------
-- Refusals: add_class, create_assessment, review_absence_note
-- ---------------------------------------------------------------
:login('teacher_a1');
select throws_ok($$select public.add_class(tests.uid('school_a'), '7C', 7)$$, 'PT403', null,
  'add class: a teacher cannot add a class');
:login('admin_a');
select throws_ok($$select public.add_class(tests.uid('school_a'), '', 7)$$, 'PT400', null,
  'add class: an empty name is refused');
select throws_ok($$select public.add_class(tests.uid('school_a'), '7Z', 99)$$, 'PT400', null,
  'add class: a grade outside the school''s grades is refused');
select throws_ok($$select public.add_class(tests.uid('school_a'), '7A', 7)$$, 'PT400', null,
  'add class: a name already used is refused');
select isnt(public.add_class(tests.uid('school_a'), '7C', 7), null, 'add class: the admin adds a new class');
:login('admin_b');
select throws_ok($$select public.add_class(tests.uid('school_b'), '4Z', 9)$$, 'PT400', 'invalid_input',
  'add class: a primary school only has grades 1 to 6');

:login('teacher_a2');
select throws_ok($$select public.create_assessment(tests.uid('cs_7a_math'), tests.uid('term_a'), 'Quiz', 'test', 10)$$, 'PT403', null,
  'create assessment: a teacher of another class cannot');
:login('teacher_a1');
select throws_ok($$select public.create_assessment(tests.uid('cs_7a_math'), tests.uid('term_b'), 'Quiz', 'test', 10)$$, 'PT400', null,
  'create assessment: the term must belong to the school');
select throws_ok($$select public.create_assessment(tests.uid('cs_7a_math'), tests.uid('term_a'), 'Quiz', 'test', 0)$$, 'PT400', null,
  'create assessment: the highest score must be at least 1');
select throws_ok($$select public.create_assessment(tests.uid('cs_7a_math'), tests.uid('term_a'), 'Quiz', 'test', 10, 150)$$, 'PT400', null,
  'create assessment: the weight must be 0 to 100 percent');
select isnt(public.create_assessment(tests.uid('cs_7a_math'), tests.uid('term_a'), 'Quiz', 'test', 10, 20, '2026-12-01'), null,
  'create assessment: the class teacher creates it');

:postgres
insert into public.absence_notes (id, school_id, student_id, submitted_by, from_date, to_date, reason) values
  (tests.uid('note_1'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), '2026-11-30', '2026-11-30', 'Doctor'),
  (tests.uid('note_2'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), '2026-11-29', '2026-11-29', 'Funeral');
:login('teacher_a2');
select throws_ok($$select public.review_absence_note(tests.uid('note_1'), true)$$, 'PT403', null,
  'absence note: a teacher who does not teach the pupil cannot review it');
:login('teacher_a1');
select lives_ok($$select public.review_absence_note(tests.uid('note_1'), true, 'Thank you')$$,
  'absence note: the pupil''s teacher approves it');
:reader
select is((select m.status::text from public.attendance_marks m where m.register_id = tests.uid('reg_7a_past') and m.student_id = tests.uid('student_a1')),
  'excused', 'absence note: approving turns the absence into "excused"');
:unreader
select throws_ok($$select public.review_absence_note(tests.uid('note_1'), false)$$, 'PT409', null,
  'absence note: a note cannot be reviewed twice');
select lives_ok($$select public.review_absence_note(tests.uid('note_2'), false)$$,
  'absence note: the teacher can turn a note down');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and title = 'Absence note approved'), 1,
  'absence note: the parent is told the note was approved');
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1') and title = 'Absence note not approved'), 1,
  'absence note: the parent is told when a note is turned down');

:postgres
-- ---------------------------------------------------------------
-- Nightly clean-up (private.run_retention_cleanup), last because it
-- removes rows the tests above use
-- ---------------------------------------------------------------
insert into public.retention_rules (school_id, data_kind, keep_days)
select tests.uid('school_a'), k, 7
  from unnest(enum_range(null::public.retention_data_kind)) k;
insert into public.notifications (school_id, user_id, kind, title, body, created_at) values
  (tests.uid('school_a'), tests.uid('parent_a1'), 'absence_note_reviewed', 'Old', 'Old', now() - interval '60 days'),
  (tests.uid('school_a'), tests.uid('parent_a1'), 'absence_note_reviewed', 'New', 'New', now());
insert into public.incidents (school_id, student_id, reported_by, occurred_at, category, description, created_at)
values (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('teacher_a1'), now() - interval '60 days',
        'Behaviour', 'Old incident', now() - interval '60 days');
insert into public.sign_in_attempts (identifier_hash, succeeded, at)
values (repeat('a', 64), false, now() - interval '100 days');
select lives_ok($$select private.run_retention_cleanup()$$, 'clean-up: runs with a rule for every kind of data');
select is((select count(*)::int from public.notifications where school_id = tests.uid('school_a') and title = 'Old'), 0,
  'clean-up: a notification older than the rule is removed');
select is((select count(*)::int from public.notifications where school_id = tests.uid('school_a') and title = 'New'), 1,
  'clean-up: a new notification is kept');
select is((select count(*)::int from public.incidents where description = 'Old incident'), 0,
  'clean-up: an old incident is removed');
select is((select count(*)::int from public.attendance_marks where school_id = tests.uid('school_a')), 0,
  'clean-up: attendance older than the rule is removed');
select is((select count(*)::int from public.marks where school_id = tests.uid('school_a')), 2,
  'clean-up: marks are never removed automatically');
select is((select count(*)::int from public.sign_in_attempts where identifier_hash = repeat('a', 64)), 0,
  'clean-up: sign-in attempts older than 90 days are removed');

select * from finish();
rollback;
