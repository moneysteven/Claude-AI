-- Test 25: step 4c (owner, Wednesday 16 December 2026). Permission slip
-- signatures: an answer counts only once signed (typed full name, the
-- "parent or guardian" line, and a drawn signature or the typed name
-- alone); the drawing is checked on the server; only the family and the
-- class's staff read it; a change before the answer-by date needs a new
-- signature; every version is in the audit log.
begin;
\ir _fixture.sql
select * from no_plan();

select tests.login('teacher_a1');
create temp table slip on commit drop as
  select public.send_permission_slip(tests.uid('class_7a'), 'Trip to the museum', null, (now() at time zone 'America/Jamaica')::date + 10, (now() at time zone 'America/Jamaica')::date + 5) as id;
grant select on slip to public;

-- =====================================================================
-- slips › answer needs a signature
-- =====================================================================
select tests.login('parent_a1');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, null, null, true)', (select id from slip), tests.uid('student_a1')),
  'PT400', null, 'slips › answer needs a signature');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, false)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone'),
  'PT400', null, 'slips: the parent or guardian line must be ticked');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, null)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone'),
  'PT400', null, 'slips: a missing tick is refused');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, true)', (select id from slip), tests.uid('student_a1'), '=HYPERLINK("x")'),
  'PT400', null, 'slips: the typed name must be a name (letters, spaces, hyphens, apostrophes)');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, true)', (select id from slip), tests.uid('student_a1'), 'P'),
  'PT400', null, 'slips: a one-letter name is refused');
select is((select count(*)::int from public.permission_slip_replies where slip_id = (select id from slip)), 0,
  'slips: nothing is answered until it is signed');

-- =====================================================================
-- slips › drawn signature checked on the server
-- =====================================================================
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '{"a": 1}'),
  'PT400', null, 'slips › drawn signature checked on the server');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[[10, 10, 400, 20]]'),
  'PT400', null, 'slips: a point outside the box is refused');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[[10, 10, 20, -1]]'),
  'PT400', null, 'slips: a negative point is refused');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[[10.5, 10, 20, 20]]'),
  'PT400', null, 'slips: only whole numbers');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[[10, 10, 20]]'),
  'PT400', null, 'slips: a stroke must have pairs of numbers');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[["10", 10, 20, 20]]'),
  'PT400', null, 'slips: text in place of a number is refused');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone', '[[10, 10]]'),
  'PT400', null, 'slips: a single dot is not a signature');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone',
  (select jsonb_agg('[1, 1, 2, 2]'::jsonb) from generate_series(1, 41))),
  'PT400', null, 'slips: more than 40 strokes is refused');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone',
  (select jsonb_build_array(jsonb_agg(g % 100)) from generate_series(1, 1202) g)),
  'PT400', null, 'slips: a stroke of more than 600 points is refused');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone',
  (select jsonb_agg(x) from (select jsonb_agg(g % 100) as x from generate_series(1, 6 * 1200) g group by g / 1200) q)),
  'PT400', null, 'slips: a signature over 16 KB or 1,200 points is refused');
select lives_ok(format('select public.answer_permission_slip(%L, %L, true, %L, %L, true, %L)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone',
  '[[12, 80, 40, 30, 70, 90, 110, 40], [130, 60, 300, 62]]', 'Packed lunch.'),
  'slips: a drawn signature is kept');
reset role;
select is((select signature_kind || '|' || signed_name || '|' || declaration from public.permission_slip_replies where slip_id = (select id from slip)),
  'drawn|Pam Parentone|I am the parent or guardian of Sasha Parentone.', 'slips: the name, the parent or guardian line and the kind are stored');
select is((select answered_by from public.permission_slip_replies where slip_id = (select id from slip)), tests.uid('parent_a1'),
  'slips: the signer''s account is stored');
select ok((select answered_at > now() - interval '1 minute' from public.permission_slip_replies where slip_id = (select id from slip)),
  'slips: the time is stored by the server');

-- =====================================================================
-- slips › typed name alone counts as the signature
-- =====================================================================
-- A second child in the same class, for the same parent.
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact)
values (tests.uid('school_a'), tests.uid('pupil_a1'), tests.uid('parent_a1'), 'mother', false, true);
select tests.login('parent_a1');
select is(public.answer_permission_slip((select id from slip), tests.uid('pupil_a1'), false, 'Pam Parentone', null, true) ->> 'signature_kind', 'typed',
  'slips › typed name alone counts as the signature');
reset role;
select ok((select signature is null and signature_kind = 'typed' from public.permission_slip_replies where student_id = tests.uid('pupil_a1')),
  'slips: a typed-only signature keeps no drawing');

-- =====================================================================
-- slips › signatures seen only by the family and the class's staff
-- =====================================================================
select tests.login('teacher_a1');
select is((select x ->> 'signed_name' from jsonb_array_elements(public.permission_slip_status((select id from slip))) x where x ->> 'student_id' = tests.uid('student_a1')::text),
  'Pam Parentone', 'slips › signatures seen only by the family and the class''s staff');
select ok((select x -> 'signature' -> 0 ->> 0 = '12' and x ->> 'account' = 'Pam Parentone' and x ->> 'answered_at' is not null
             from jsonb_array_elements(public.permission_slip_status((select id from slip))) x where x ->> 'student_id' = tests.uid('student_a1')::text),
  'slips: the teacher sees the drawing, the account and the time');
select is((select count(*)::int from public.permission_slip_replies where signature is not null), 1, 'slips: the class teacher reads the signed row');
select tests.login('admin_a');
select is((select count(*)::int from public.permission_slip_replies where slip_id = (select id from slip)), 2, 'slips: the school admin reads the signatures');
select tests.login('teacher_a2');
select is((select count(*)::int from public.permission_slip_replies), 0, 'slips: another class''s teacher reads no signatures');
select tests.login('parent_a2');
select is((select count(*)::int from public.permission_slip_replies), 0, 'slips: another family reads no signatures');
select tests.login('student_a1');
select is((select count(*)::int from public.permission_slip_replies), 0, 'slips: a student reads no signatures, not even their own slip');
select tests.login('admin_b');
select is((select count(*)::int from public.permission_slip_replies), 0, 'slips: another school''s admin reads no signatures');
select tests.login('parent_b');
select is((select count(*)::int from public.permission_slip_replies), 0, 'slips: another school''s parent reads no signatures');
select tests.login('parent_a1');
select is((select count(*)::int from public.permission_slip_replies), 2, 'slips: the family reads its own signed answers');
select ok((select bool_and(x ->> 'signed_name' = 'Pam Parentone') from jsonb_array_elements(public.family_permission_slips()) x where x ->> 'slip_id' = (select id from slip)::text),
  'slips: the family list shows who signed');

-- =====================================================================
-- slips › change before the deadline only by signing again
-- =====================================================================
select throws_ok(format('select public.answer_permission_slip(%L, %L, false, null, null, true)', (select id from slip), tests.uid('student_a1')),
  'PT400', null, 'slips: a change without a new signature is refused');
select is((select answer from public.permission_slip_replies where student_id = tests.uid('student_a1') and slip_id = (select id from slip)), true,
  'slips: the refused change left the signed answer as it was');
select is(public.answer_permission_slip((select id from slip), tests.uid('student_a1'), false, 'Pamela Parentone', '[[5, 5, 50, 50, 90, 10]]', true) ->> 'answer', 'false',
  'slips › change before the deadline only by signing again');
reset role;
select is((select signed_name from public.permission_slip_replies where student_id = tests.uid('student_a1') and slip_id = (select id from slip)), 'Pamela Parentone',
  'slips: the new signature replaces the old one');
-- The answer-by date passes; the trip is still ahead.
update public.permission_slips set reply_by = (now() at time zone 'America/Jamaica')::date - 1 where id = (select id from slip);
select tests.login('parent_a1');
select throws_ok(format('select public.answer_permission_slip(%L, %L, true, %L, null, true)', (select id from slip), tests.uid('student_a1'), 'Pam Parentone'),
  'PT400', null, 'slips: after the answer-by date the answer cannot be changed');
select ok((select bool_and(not (x ->> 'can_answer')::boolean) from jsonb_array_elements(public.family_permission_slips()) x where x ->> 'slip_id' = (select id from slip)::text),
  'slips: the family list says it can no longer be changed');

-- =====================================================================
-- slips › signing is in the audit log
-- =====================================================================
reset role;
select ok((select count(*) >= 3 from public.audit_log where table_name = 'permission_slip_replies' and actor_user_id = tests.uid('parent_a1')),
  'slips › signing is in the audit log');
select ok(exists (select 1 from public.audit_log where table_name = 'permission_slip_replies' and action = 'update'
                   and old_data ->> 'signed_name' = 'Pam Parentone' and new_data ->> 'signed_name' = 'Pamela Parentone'),
  'slips: the audit log keeps the signature that was replaced');
select throws_ok('update public.permission_slip_replies set signature_kind = ''drawn'', signature = null', '23514', null,
  'slips: a drawn answer must have a drawing (database rule)');

-- =====================================================================
-- import › parents and their children in one file
-- =====================================================================
select tests.login('admin_a');
create temp table one_file on commit drop as
  select public.people_import_prepare(tests.uid('school_a'), '[
    {"kind": "parent", "first_name": "Opal", "last_name": "Onefile", "email": "opal.onefile@demo.example", "children": "DHS-0600; DHS-0001", "relationship": "mother"},
    {"kind": "student", "first_name": "Omar", "last_name": "Onefile", "student_number": "DHS-0600", "class": "7A", "email": "omar.onefile@demo.example"}]'::jsonb) as r;
-- Owner, 27 December 2026: the student row carries the student's sign-in email
-- (before, the student signed in with the school code and student number).
grant select on one_file to public;
select is((select r ->> 'ok' from one_file), 'true', 'import › parent row names a child in the same file');
select is((select r -> 'accounts' -> 0 ->> 'kind' || ',' || (r -> 'accounts' -> 1 ->> 'kind') from one_file), 'student,parent',
  'import: students are made first, then parents');
select is(public.people_import_prepare(tests.uid('school_a'), '[
    {"kind": "parent", "first_name": "Ola", "last_name": "Nofile", "email": "ola.nofile@demo.example", "children": "DHS-0699"}]'::jsonb) -> 'errors' -> 0 ->> 'field',
  'children', 'import: a child in neither the school nor the file is refused');
select is(public.people_import_prepare(tests.uid('school_a'), '[
    {"kind": "parent", "first_name": "Ola", "last_name": "Nofile", "email": "ola.nofile2@demo.example", "children": "DHS-0698"},
    {"kind": "student", "first_name": "Bad", "last_name": "Row", "student_number": "DHS-0698", "class": "No such class"}]'::jsonb) ->> 'ok',
  'false', 'import: a bad student row refuses the whole file, parent included');
reset role;
insert into auth.users (id, email, aud, role) values
  (tests.uid('one_student'), (select r -> 'accounts' -> 0 ->> 'login' from one_file), 'authenticated', 'authenticated'),
  (tests.uid('one_parent'), 'opal.onefile@demo.example', 'authenticated', 'authenticated');
set local role service_role;
select throws_ok(format('select public.accounts_finish(%L, %L)', (select r -> 'accounts' -> 1 ->> 'setup_id' from one_file), tests.uid('one_parent')),
  'PT404', null, 'import: a parent cannot be finished before the child from the same file exists');
select lives_ok(format('select public.accounts_finish(%L, %L)', (select r -> 'accounts' -> 0 ->> 'setup_id' from one_file), tests.uid('one_student')),
  'import: the student from the file is made');
select lives_ok(format('select public.accounts_finish(%L, %L)', (select r -> 'accounts' -> 1 ->> 'setup_id' from one_file), tests.uid('one_parent')),
  'import: then the parent');
reset role;
select is((select count(*)::int from public.guardian_links g join public.students s on s.id = g.student_id
            where g.guardian_user_id = tests.uid('one_parent') and s.student_number in ('DHS-0600', 'DHS-0001')), 2,
  'import › parent linked to the child from the same file and the child already at the school');
-- All or nothing: the Edge Function undoes every account of a failed import.
set local role authenticated;
select throws_ok(format('select public.accounts_undo(%L)', (select r -> 'accounts' -> 1 ->> 'setup_id' from one_file)), '42501', null,
  'import: accounts_undo is not for the browser');
reset role;
set local role service_role;
select lives_ok(format('select public.accounts_undo(%L)', (select r -> 'accounts' -> 1 ->> 'setup_id' from one_file)), 'import: the parent is undone');
select lives_ok(format('select public.accounts_undo(%L)', (select r -> 'accounts' -> 0 ->> 'setup_id' from one_file)), 'import: the student is undone');
reset role;
select is((select count(*)::int from public.guardian_links where guardian_user_id = tests.uid('one_parent')), 0, 'import › undo removes the links');
select is((select count(*)::int from public.students where student_number = 'DHS-0600'), 0, 'import: undo removes the student record it made');
select is((select count(*)::int from public.memberships where user_id in (tests.uid('one_parent'), tests.uid('one_student'))), 0, 'import: undo removes the memberships');
select is((select count(*)::int from private.account_setups where id in (select (x ->> 'setup_id')::uuid from one_file, jsonb_array_elements(r -> 'accounts') x)
            and voided_at is not null and user_id is null), 2, 'import: undone codes never work');
select ok(exists (select 1 from public.audit_log where table_name = 'students' and action = 'delete' and old_data ->> 'student_number' = 'DHS-0600'),
  'import: the undo is in the audit log');

-- =====================================================================
-- report › download as a PDF
-- =====================================================================
select tests.login('teacher_a1');
select lives_ok(format('select public.save_report_card(%L, %L, %L)', tests.uid('student_a1'), tests.uid('term_a'), 'A steady term.'), 'report: the form teacher saves a draft');
select throws_ok(format('select public.term_report_download(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT404', null,
  'report › only released reports download (not a draft, not even for staff)');
select lives_ok(format('select public.save_report_card(%L, %L, %L, true)', tests.uid('student_a1'), tests.uid('term_a'), 'A steady term.'), 'report: the form teacher releases it');
select tests.login('parent_a1', 'aal1', '10 minutes');
select throws_ok(format('select public.term_report_download(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT403', 'reauth_required',
  'report › download needs a fresh sign-in');
select tests.login('parent_a1', 'aal1');
select is(public.term_report_download(tests.uid('student_a1'), tests.uid('term_a')) ->> 'comment', 'A steady term.',
  'report › parent downloads the released report');
select ok(public.term_report_download(tests.uid('student_a1'), tests.uid('term_a')) ?& array['subjects', 'attendance', 'downloaded_by', 'downloaded_at', 'demo'],
  'report: the download has the report, who downloaded it and when');
select tests.login('teacher_a1');
select ok(public.term_report_download(tests.uid('student_a1'), tests.uid('term_a')) ->> 'student' is not null, 'report: a teacher of the child downloads it');
select tests.login('admin_a');
select ok(public.term_report_download(tests.uid('student_a1'), tests.uid('term_a')) ->> 'student' is not null, 'report: the school admin downloads it');
select tests.login('student_a1', 'aal1');
select throws_ok(format('select public.term_report_download(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT403', null,
  'report: a student reads and prints but does not download');
select tests.login('parent_a2', 'aal1');
select throws_ok(format('select public.term_report_download(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT403', null,
  'report › another family cannot download it');
select tests.login('teacher_a2');
select throws_ok(format('select public.term_report_download(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT403', null,
  'report: a teacher who does not teach the child cannot download it');
select tests.login('admin_b');
select throws_ok(format('select public.term_report_download(%L, %L)', tests.uid('student_a1'), tests.uid('term_a')), 'PT403', null,
  'report: another school''s admin cannot download it');
reset role;
select is((select count(*)::int from public.audit_log where action = 'export' and table_name = 'report_cards' and actor_user_id = tests.uid('parent_a1')), 2,
  'report › each download is in the audit log');

-- ---------------------------------------------------------------
-- Set-up codes by email: only to the account's own address
-- ---------------------------------------------------------------
reset role;
insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, user_id, code_hash, source, expires_at, created_by)
values ('5e7c0de0-0000-4000-8000-000000000001', tests.uid('school_a'), 'parent', 'codes.parent@example.test', 'Coral', 'Testfamily',
        tests.uid('parent_a2'), private.setup_code_hash('5e7c0de0-0000-4000-8000-000000000001', 'ABCDE23456'), 'new_code', now() + interval '7 days', tests.uid('admin_a')),
       ('5e7c0de0-0000-4000-8000-000000000002', tests.uid('school_a'), 'student', 'x1@sa.students.scholarhelm.invalid', 'Sol', 'Testfamily',
        tests.uid('student_a1'), private.setup_code_hash('5e7c0de0-0000-4000-8000-000000000002', 'ABCDE23456'), 'new_code', now() + interval '7 days', tests.uid('admin_a'));
select tests.login('admin_a');
select is(public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000001', 'abcde-23456') ->> 'email', 'codes.parent@example.test',
  'codes › the email can go only to the address the account signs in with');
select throws_ok($$select public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000001', 'ABCDE-23457')$$, 'PT403', null,
  'codes › a wrong code cannot be emailed');
-- 27 December 2026: students now have a real sign-in email; only an old
-- hidden student-number address is refused (see 31_signin_email for a
-- student's code going to their own email).
select throws_ok($$select public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000002', 'ABCDE-23456')$$, 'PT400', null,
  'codes › an old hidden student-number address has no email: refused');
select tests.login('admin_a', 'aal2', '10 minutes');
select throws_ok($$select public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000001', 'ABCDE-23456')$$, 'PT403', 'reauth_required',
  'codes: emailing a code needs a fresh sign-in');
select tests.login('admin_b');
select throws_ok($$select public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000001', 'ABCDE-23456')$$, 'PT403', null,
  'codes › another school''s admin cannot email the code');
select tests.login('teacher_a1');
select throws_ok($$select public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000001', 'ABCDE-23456')$$, 'PT403', null,
  'codes: a teacher cannot email a code');
reset role;
update private.account_setups set used_at = now() where id = '5e7c0de0-0000-4000-8000-000000000001';
select tests.login('admin_a');
select throws_ok($$select public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000001', 'ABCDE-23456')$$, 'PT403', null,
  'codes: a used code cannot be emailed');
reset role;
select is((select count(*)::int from public.audit_log where row_id = '5e7c0de0-0000-4000-8000-000000000001' and note = 'Set-up code sent by email'), 1,
  'codes: the email check is audit-logged');
-- The code itself, with or without its dash (not any "abcde": random ids in the log can hold those letters by chance).
select is((select count(*)::int from public.audit_log where coalesce(old_data::text, '') || coalesce(new_data::text, '') || coalesce(note, '') ilike any (array['%ABCDE-23456%', '%ABCDE23456%'])), 0,
  'codes › the code is never written to the audit log');

-- ---------------------------------------------------------------
-- Phone numbers: 658 alongside 876
-- ---------------------------------------------------------------
create function tests.phone_row(p_email text, p_phone text)
returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('kind', 'parent', 'first_name', 'Phoebe', 'last_name', 'Newparent',
                                              'email', p_email, 'phone', p_phone, 'children', 'DHS-0002', 'relationship', 'mother'))
$$;
grant execute on function tests.phone_row(text, text) to authenticated;
select tests.login('admin_a');
select is(public.people_import_prepare(tests.uid('school_a'), tests.phone_row('p658a@demo.example', '+1 658 555 0199')) ->> 'ok', 'true',
  'phone › import accepts +1 658 numbers');
select is(public.people_import_prepare(tests.uid('school_a'), tests.phone_row('p658b@demo.example', '(658) 555-0198')) ->> 'ok', 'true',
  'phone › a 658 number without +1 is accepted');
select is(public.people_import_prepare(tests.uid('school_a'), tests.phone_row('p876@demo.example', '1-876-555-0197')) ->> 'ok', 'true',
  'phone: 876 numbers are still accepted');
select is(public.people_import_prepare(tests.uid('school_a'), tests.phone_row('p659@demo.example', '+1 659 555 0196')) -> 'errors' -> 0 ->> 'field', 'phone',
  'phone › other area codes are still refused');
select is(public.people_import_prepare(tests.uid('school_a'), tests.phone_row('p658c@demo.example', '+1 658 555 019')) -> 'errors' -> 0 ->> 'field', 'phone',
  'phone: a 658 number with too few digits is refused');
reset role;
select is((select phone from private.account_setups where login_email = 'p658b@demo.example'), '+16585550198',
  'phone › 658 numbers are stored as +1658 and seven digits');
select throws_ok($$insert into private.account_setups (school_id, kind, login_email, first_name, last_name, phone, code_hash, source, expires_at, created_by)
                  values (tests.uid('school_a'), 'parent', 'p1@demo.example', 'A', 'B', '+16595550100', 'x', 'import', now(), tests.uid('admin_a'))$$, '23514', null,
  'phone: the table refuses a number that is not +1 876 or +1 658');

-- ---------------------------------------------------------------
-- Removing the phone PIN and Face ID or fingerprint unlock
-- (pin_remove and unlock_remove had no test before step 4c)
-- ---------------------------------------------------------------
reset role;
insert into private.trusted_phones (id, user_id, kind, token_hash, expires_at, public_key, session_id, wrapping_key, credential_id, key_alg) values
  (tests.uid('pin:here'), tests.uid('parent_a1'), 'pin', extensions.digest('pin-here', 'sha256'), now() + interval '30 days',
   repeat('A', 88), tests.uid('session:parent_a1'), extensions.gen_random_bytes(32), null, null),
  (tests.uid('pin:other'), tests.uid('parent_a1'), 'pin', extensions.digest('pin-other', 'sha256'), now() + interval '30 days',
   repeat('B', 88), tests.uid('session:elsewhere'), extensions.gen_random_bytes(32), null, null),
  (tests.uid('pin:family2'), tests.uid('parent_a2'), 'pin', extensions.digest('pin-family2', 'sha256'), now() + interval '30 days',
   repeat('C', 88), tests.uid('session:parent_a2'), extensions.gen_random_bytes(32), null, null),
  (tests.uid('unlock:here'), tests.uid('parent_a1'), 'unlock', extensions.digest('unlock-here', 'sha256'), now() + interval '30 days',
   repeat('D', 88), tests.uid('session:parent_a1'), extensions.gen_random_bytes(32), repeat('c', 20), -7),
  (tests.uid('unlock:other'), tests.uid('parent_a1'), 'unlock', extensions.digest('unlock-other', 'sha256'), now() + interval '30 days',
   repeat('E', 88), tests.uid('session:elsewhere'), extensions.gen_random_bytes(32), repeat('d', 20), -7),
  (tests.uid('unlock:family2'), tests.uid('parent_a2'), 'unlock', extensions.digest('unlock-family2', 'sha256'), now() + interval '30 days',
   repeat('F', 88), tests.uid('session:parent_a2'), extensions.gen_random_bytes(32), repeat('e', 20), -7);

set local role anon;
select throws_ok('select public.pin_remove()', '42501', null, 'pin_remove: not open to signed-out visitors');
select throws_ok('select public.unlock_remove()', '42501', null, 'unlock_remove: not open to signed-out visitors');
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok('select public.pin_remove()', 'PT401', 'not_signed_in', 'pin_remove: a token without a person is refused');
select throws_ok('select public.unlock_remove()', 'PT401', 'not_signed_in', 'unlock_remove: a token without a person is refused');
reset role;

select tests.login('parent_a1', 'aal1');
select is(public.pin_remove(), 1, 'pin_remove › removes the PIN of this sign-in only');
reset role;
select ok((select revoked_at is not null and wrapping_key is null and pin_hash is null from private.trusted_phones where id = tests.uid('pin:here')),
  'pin_remove › the removed PIN keeps no key');
select ok((select revoked_at is null from private.trusted_phones where id = tests.uid('pin:other')), 'pin_remove: the PIN on another phone stays');
select tests.login('parent_a1', 'aal1');
select is(public.pin_remove(true), 1, 'pin_remove › all phones removes the rest');
select is(public.pin_remove(true), 0, 'pin_remove: nothing left, nothing removed');
reset role;
select ok((select revoked_at is null from private.trusted_phones where id = tests.uid('pin:family2')), 'pin_remove › another person''s PIN is untouched');
select ok((select revoked_at is null from private.trusted_phones where id = tests.uid('unlock:here')), 'pin_remove: Face ID unlock is not touched');
select is((select count(*)::int from public.audit_log where actor_user_id = tests.uid('parent_a1') and note = 'Phone PIN removed'), 2,
  'pin_remove › each removal is in the audit log (none when nothing was removed)');

select tests.login('parent_a1', 'aal1');
select is(public.unlock_remove(), 1, 'unlock_remove › turns off Face ID unlock for this sign-in only');
reset role;
select ok((select revoked_at is not null and wrapping_key is null and challenge is null from private.trusted_phones where id = tests.uid('unlock:here')),
  'unlock_remove › the removed unlock keeps no key');
select ok((select revoked_at is null from private.trusted_phones where id = tests.uid('unlock:other')), 'unlock_remove: unlock on another phone stays');
select tests.login('parent_a1', 'aal1');
select is(public.unlock_remove(true), 1, 'unlock_remove › all phones turns off the rest');
select is(public.unlock_remove(true), 0, 'unlock_remove: nothing left, nothing removed');
reset role;
select ok((select revoked_at is null from private.trusted_phones where id = tests.uid('unlock:family2')), 'unlock_remove › another person''s unlock is untouched');
select is((select count(*)::int from public.audit_log where actor_user_id = tests.uid('parent_a1') and note = 'Face ID or fingerprint unlock turned off'), 2,
  'unlock_remove › each removal is in the audit log');

select * from finish();
rollback;
