-- Test 02: a parent sees only their own linked children.
begin;
\ir _fixture.sql
select * from no_plan();

:login('parent_a1');

-- Students
select results_eq('select id from public.students', $$values (tests.uid('student_a1'))$$,
                  'parent: sees exactly one student, their own child');
select is_empty($$select 1 from public.students where id = tests.uid('student_a2')$$,
                'parent: cannot read another parent''s child in the same school');
select is_empty($$select 1 from public.students where school_id = tests.uid('school_b')$$,
                'parent: cannot read any student of another school');

-- Attendance and marks
:reader
select is((select count(*)::int from public.attendance_marks), 1, 'parent: sees only their child''s attendance (1 mark)');
:unreader
:reader
select is((select count(*)::int from public.attendance_marks where student_id <> tests.uid('student_a1')), 0,
          'parent: no attendance of other children');
:unreader
:reader
select results_eq('select score from public.marks', $$values (40.00::numeric)$$, 'parent: sees only their child''s mark');
:unreader
select is((public.attendance_summary(tests.uid('student_a1'), '2026-09-01', '2026-12-31') ->> 'absent')::int, 1,
          'parent: attendance summary works for own child');
select throws_ok($$select public.attendance_summary(tests.uid('student_a2'), '2026-09-01', '2026-12-31')$$,
                 'PT403', 'not_allowed', 'parent: attendance summary refused for another child');

-- Other people's data
select is((select count(*)::int from public.guardian_links), 1, 'parent: sees only their own guardian link');
select is_empty($$select 1 from public.profiles where id = tests.uid('parent_a2')$$,
                'parent: cannot read another parent''s profile');
:reader
select is_empty('select 1 from public.incidents', 'parent: cannot read incident reports directly');
:unreader
select results_eq($$select summary from public.parent_incident_summaries(tests.uid('student_a1'))$$,
                  $$values ('Late three times this week.'::text)$$,
                  'parent: sees only the shared incident summary, not the full report or the private one');
select throws_ok($$select * from public.parent_incident_summaries(tests.uid('student_a2'))$$,
                 'PT403', 'not_allowed', 'parent: cannot read incident summaries of another child');
select throws_ok('select * from public.counsellor_notes', '42501', null, 'parent: cannot read counsellor notes');
select throws_ok($$select * from public.read_counsellor_notes(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
                 'parent: read_counsellor_notes refused');
select throws_ok('select * from public.audit_log', '42501', null, 'parent: cannot read the audit log');

-- Notices: parents' notices and their child's class notice, not staff notices.
select set_eq('select id from public.notices', $$values (tests.uid('notice_parents_a')), (tests.uid('notice_7a'))$$,
              'parent: sees the parents notice and their child''s class notice only (not staff, not other school)');

-- Bus: their child's route only.
select results_eq('select id from public.bus_routes', $$values (tests.uid('route_a1'))$$,
                  'parent: sees only their child''s bus route');
select is((select count(*)::int from public.route_riders), 1, 'parent: sees only their own child on the rider list');

-- Writes are refused unless through a function, and only for their child.
select throws_ok($$update public.students set first_name = 'Hacked' where id = tests.uid('student_a1')$$,
                 '42501', null, 'parent: cannot edit a student record directly');
select throws_ok($$insert into public.absence_notes (school_id, student_id, submitted_by, from_date, to_date, reason)
                   values (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), current_date, current_date, 'sick')$$,
                 '42501', null, 'parent: cannot insert an absence note directly');
select lives_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date, current_date, 'Doctor visit')$$,
                'parent: can send an absence note for own child through the function');
select throws_ok($$select public.submit_absence_note(tests.uid('student_a2'), current_date, current_date, 'Doctor visit')$$,
                 'PT403', 'not_allowed', 'parent: absence note for another child is refused (tampered id)');
select throws_ok($$select public.submit_absence_note(tests.uid('student_a1'), current_date, current_date, 'Doctor', 'not-a-valid-path.exe')$$,
                 'PT403', 'feature_off', 'parent: absence note photos are refused while photos are switched off');

-- Consent
select lives_ok($$select public.give_consent(tests.uid('student_a1'), tests.uid('notice_privacy_v1'), '{school_records,bus_tracking}')$$,
                'parent: can give consent for own child');
select throws_ok($$select public.give_consent(tests.uid('student_a2'), tests.uid('notice_privacy_v1'), '{school_records}')$$,
                 'PT403', 'not_allowed', 'parent: cannot give consent for another child');
select lives_ok($$select public.withdraw_consent((select id from public.consents limit 1), 'Changed my mind')$$,
                'parent: can withdraw consent');
select isnt((select withdrawn_at from public.consents limit 1), null, 'parent: withdrawal is recorded with a date');

-- Data request
select lives_ok($$select public.submit_data_request(tests.uid('student_a1'), 'access', 'Please send me my child''s records.')$$,
                'parent: can ask to see their child''s data');
select throws_ok($$select public.submit_data_request(tests.uid('student_a2'), 'deletion', 'Delete it.')$$,
                 'PT403', 'not_allowed', 'parent: cannot make a data request about another child');

-- Teacher-only and admin-only functions
select throws_ok($$select public.submit_register(tests.uid('class_7a'), current_date, '[]')$$, 'PT403', 'not_allowed',
                 'parent: cannot take a register');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), '[{"student_id":"00000000-0000-0000-0000-000000000000","score":50}]')$$,
                 'PT403', 'not_allowed', 'parent: cannot enter marks');
select throws_ok($$select public.send_emergency_broadcast(tests.uid('school_a'), 'closure', 'Closed', 'School closed')$$,
                 'PT403', 'not_allowed', 'parent: cannot send an emergency broadcast');

-- A parent of school B sees nothing of school A.
:login('parent_b');
select tests.count_visible('parent_b', tests.uid('school_a'));
:postgres
select is((select count(*)::int from tests.findings where who = 'parent_b' and rows_seen > 0 and table_name <> 'privacy_notices'), 0,
          'parent of school B: sees no rows of school A in any table');

select * from finish();
rollback;
