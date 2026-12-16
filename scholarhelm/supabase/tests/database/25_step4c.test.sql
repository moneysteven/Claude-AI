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

select * from finish();
rollback;
