-- Test 05: the Ministry sees only totals (small groups hidden); an admin
-- without MFA has no admin powers; counsellor notes are encrypted,
-- limited and every read is logged; the audit log hides them.
begin;
\ir _fixture.sql
select * from no_plan();

-- ---------------------------------------------------------------
-- Ministry (national scope)
-- ---------------------------------------------------------------
:login('ministry_nat');
select tests.count_visible('ministry_nat');
:postgres
select is((select count(*)::int from tests.findings where who = 'ministry_nat' and rows_seen > 0
            and table_name not in ('privacy_notices', 'memberships')), 0,
          'Ministry: reads no individual rows in any school table (no names, no records)');
select is((select rows_seen from tests.findings where who = 'ministry_nat' and table_name = 'memberships'), 1,
          'Ministry: sees only their own membership row');

:login('ministry_nat');
select results_eq($$select group_label, hidden from public.ministry_attendance('2026-11-01', '2026-11-30') order by group_label$$,
                  $$values ('Demo High School'::text, false), ('Demo Primary School'::text, true)$$,
                  'Ministry: attendance shown for the school with 14 pupils; the school with 4 pupils is hidden');
select is((select students from public.ministry_attendance('2026-11-01', '2026-11-30') where group_label = 'Demo High School'), 14,
          'Ministry: the large school''s totals are shown (14 pupils)');
select is((select attendance_percent from public.ministry_attendance('2026-11-01', '2026-11-30') where group_label = 'Demo High School'),
          92.9, 'Ministry: attendance rate is correct (13 of 14 present = 92.9%)');
select ok((select students is null and sessions is null and attendance_percent is null and absent_percent is null
             from public.ministry_attendance('2026-11-01', '2026-11-30') where group_label = 'Demo Primary School'),
          'Ministry: a hidden group shows no numbers at all');
select is((select hidden from public.ministry_enrolment() where group_label = 'Demo High School' and grade_level = 8), true,
          'Ministry: enrolment for a grade with under 10 pupils is hidden (grade 8 has 1)');
select is((select students from public.ministry_enrolment() where group_label = 'Demo High School' and grade_level = 7), null::int,
          'Ministry: grade 7 (13 pupils) is hidden too, so grade 8 cannot be worked out as school total minus grade 7');
select throws_ok($$select * from public.ministry_attendance('2026-01-01', '2027-12-31')$$, 'PT400', 'invalid_input',
                 'Ministry: a period longer than a school year is refused');
select throws_ok($$select * from public.ministry_attendance('2026-11-01', '2026-11-30', 'student')$$, 'PT400', 'invalid_input',
                 'Ministry: grouping by individual student is refused');

-- The exact boundary: 9 pupils hidden, 10 shown (enrolment, school B, one grade).
:postgres
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select tests.uid('extra_b' || g), tests.uid('school_b'), 'DPS-02' || lpad(g::text, 2, '0'), 'Pupil', 'Extra' || g, tests.uid('class_4b')
  from generate_series(1, 5) g;
:login('ministry_nat');
select results_eq($$select students, hidden from public.ministry_enrolment() where group_label = 'Demo Primary School'$$,
                  $$values (null::int, true)$$, 'Ministry: a group of exactly 9 pupils is hidden');
:postgres
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
values (tests.uid('extra_b6'), tests.uid('school_b'), 'DPS-0206', 'Pupil', 'Extra6', tests.uid('class_4b'));
:login('ministry_nat');
select results_eq($$select students, hidden from public.ministry_enrolment() where group_label = 'Demo Primary School'$$,
                  $$values (10, false)$$, 'Ministry: a group of 10 pupils is shown');

-- Parish scope: St Ann only (school B). School A is in St Andrew.
:login('ministry_stann');
select results_eq('select name from public.ministry_schools()', $$values ('Demo Primary School'::text)$$,
                  'Ministry (St Ann only): sees only the St Ann school');
select is_empty($$select 1 from public.ministry_attendance('2026-11-01', '2026-11-30') where group_label = 'Demo High School'$$,
                'Ministry (St Ann only): no figures for a school outside their parish');

-- Without MFA, and non-Ministry accounts.
:login('ministry_nat', 'aal1');
select throws_ok($$select * from public.ministry_schools()$$, 'PT403', 'mfa_required', 'Ministry without MFA: refused');
:login('admin_a');
select throws_ok($$select * from public.ministry_attendance('2026-11-01', '2026-11-30')$$, 'PT403', 'not_allowed',
                 'a school principal: cannot use the Ministry view');

-- ---------------------------------------------------------------
-- Admin without MFA has no admin powers
-- ---------------------------------------------------------------
:login('admin_a', 'aal1');
select is_empty('select 1 from public.students', 'admin without MFA: sees no students');
:reader
select is_empty('select 1 from public.marks', 'admin without MFA: sees no marks');
:unreader
select throws_ok($$select * from public.audit_search(tests.uid('school_a'))$$, 'PT403', null, 'admin without MFA: cannot search the audit log');
select throws_ok($$select public.send_emergency_broadcast(tests.uid('school_a'), 'closure', 'Closed', 'School closed today.')$$,
                 'PT403', null, 'admin without MFA: cannot send an emergency broadcast');
select throws_ok($$select public.admin_change_mark(tests.uid('mark_a1'), 45, 'Remark after appeal', 1)$$, 'PT403', null,
                 'admin without MFA: cannot change a mark');

:login('admin_a');
select is((select count(*)::int from public.pupil_list(tests.uid('school_a'))), 14, 'admin with MFA: sees all 14 students of their school');
select is((select count(*)::int from public.students), 0, 'lists › the admin reads no names from the students table directly');
select lives_ok($$select public.admin_change_mark(tests.uid('mark_a1'), 45, 'Remark after appeal', 1)$$,
                'admin with MFA: can change a mark with a reason');
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'marks' and action = 'update' and row_id = tests.uid('mark_a1')::text
                   and old_data ->> 'score' = '40.00' and new_data ->> 'score' = '45.00' and note = 'Remark after appeal'),
          'audit: the grade change is logged with old score, new score and reason');
select throws_ok($$update public.audit_log set note = 'tampered'$$, null, null, 'audit log: cannot be edited, even by the database owner');
select throws_ok($$delete from public.audit_log$$, null, null, 'audit log: cannot be deleted, even by the database owner');

-- ---------------------------------------------------------------
-- Counsellor notes
-- ---------------------------------------------------------------
:login('counsellor_a');
create temp table cnote on commit drop as
  select public.add_counsellor_note(tests.uid('student_a1'), 'Worried about things at home. Follow up Friday.') as id;
select isnt((select id from cnote), null, 'counsellor: can write a note');
:postgres
select is((select position(convert_to('Worried', 'UTF8') in body_ciphertext) from public.counsellor_notes where id = (select id from cnote)), 0,
          'counsellor note: stored encrypted (the words are not in the database row)');
select ok(not exists (select 1 from public.audit_log where table_name = 'counsellor_notes' and new_data::text like '%Worried%'),
          'counsellor note: the text is not copied into the audit log');

:login('counsellor_a');
select results_eq($$select note from public.read_counsellor_notes(tests.uid('student_a1'))$$,
                  $$values ('Worried about things at home. Follow up Friday.'::text)$$, 'counsellor: can read the note back');
:postgres
select ok(exists (select 1 from public.audit_log where action = 'read_confidential' and table_name = 'counsellor_notes'
                   and actor_user_id = tests.uid('counsellor_a') and row_id = tests.uid('student_a1')::text),
          'counsellor note: the read is logged (who and which student)');

:login('counsellor_a', 'aal1');
select throws_ok($$select * from public.read_counsellor_notes(tests.uid('student_a1'))$$, 'PT403', 'mfa_required',
                 'counsellor without MFA: cannot read notes');
:login('teacher_a1');
select throws_ok($$select * from public.read_counsellor_notes(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
                 'form teacher of the child: cannot read counsellor notes');
:login('admin_a');
select throws_ok($$select * from public.read_counsellor_notes(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
                 'principal: cannot read counsellor notes while the school setting is off (default)');
:postgres
update public.school_settings set counsellor_notes_principal_access = true where school_id = tests.uid('school_a');
:login('admin_a');
select is((select count(*)::int from public.read_counsellor_notes(tests.uid('student_a1'))), 1,
          'principal: can read only when the school turns the setting on');
:login('admin_b');
select throws_ok($$select * from public.read_counsellor_notes(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
                 'principal of another school: cannot read the note');

-- Audit search: admin of the school only; counsellor note details hidden.
:login('admin_a');
select ok((select count(*) from public.audit_search(tests.uid('school_a'))) > 0, 'admin with MFA: can search their school''s audit log');
select is((select count(*)::int from public.audit_search(tests.uid('school_a'), 'counsellor_notes') where new_data is not null or old_data is not null), 0,
          'audit search: counsellor note entries show no content');
:postgres
select ok(exists (select 1 from public.audit_log where actor_user_id = tests.uid('admin_a') and table_name = 'audit_log' and action = 'read_confidential'),
          'audit search: the search itself is logged');
:login('admin_b');
select throws_ok($$select * from public.audit_search(tests.uid('school_a'))$$, 'PT403', 'not_allowed',
                 'admin of another school: cannot search this school''s audit log');

select * from finish();
rollback;
