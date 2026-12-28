-- Test 32: the owner's "Student Unique QR Code & Instant Parent Linking"
-- (Monday 28 December 2026). Every student has one permanent parent code; a
-- parent adds a child with the code and the child's date of birth, with no
-- school approval; 5 wrong tries lock adding for 15 minutes, per parent and per
-- code; a wrong code and a wrong date of birth give the same answer; only the
-- parent removes a child; the student can only ask; the school admin has an
-- emergency unlink; a new link tells the student, the other parents and the
-- school's admins. QR links are rows of guardian_links, so every existing
-- parent rule honours them.
begin;
\ir _fixture.sql
select * from no_plan();

-- The fixture's children have no date of birth; give two of them one.
:postgres
update public.students set date_of_birth = '2013-05-01' where id = tests.uid('student_a1');
update public.students set date_of_birth = '2018-02-02' where id = tests.uid('student_b1');
create temp table c (who text primary key, code text) on commit drop;
grant all on c to authenticated;
insert into c select 'sasha', code from public.student_link_codes where student_id = tests.uid('student_a1');
insert into c select 'bree', code from public.student_link_codes where student_id = tests.uid('student_b1');
insert into c select 'sam', code from public.student_link_codes where student_id = tests.uid('student_a2');
create function pg_temp.code(p text) returns text language sql stable as $$ select code from c where who = p $$;
grant execute on function pg_temp.code(text) to authenticated;
create function pg_temp.link(p_code text, p_dob date) returns jsonb language sql volatile as $$ select public.link_child_by_code(p_code, p_dob) $$;
grant execute on function pg_temp.link(text, date) to authenticated;

-- =====================================================================
-- qr › who can call what
-- =====================================================================
select is(has_function_privilege('anon', 'public.link_child_by_code(text, date)', 'execute'), false, 'qr › who: a signed-out visitor cannot add a child');
select is(has_function_privilege('anon', 'public.student_parent_code()', 'execute'), false, 'qr: a signed-out visitor cannot read a code');
select is(has_function_privilege('authenticated', 'private.issue_link_code(uuid, text)', 'execute'), false, 'qr: the browser cannot make codes (the test-only first try stays private)');
select is(has_function_privilege('authenticated', 'private.link_try_failed(text)', 'execute'), false, 'qr: the browser cannot touch the wrong-try counter');
select is(has_table_privilege('authenticated', 'public.student_link_codes', 'insert'), false, 'qr: the browser cannot write a code');
select is(has_table_privilege('authenticated', 'public.guardian_links', 'update'), false, 'qr: the browser cannot change a link directly');
select is(has_table_privilege('authenticated', 'public.parent_unlink_requests', 'insert'), false, 'qr: the browser cannot write an unlink request directly');
select is((select relrowsecurity from pg_class where oid = 'public.student_link_codes'::regclass), true, 'qr: row rules are on for codes');
select is((select relrowsecurity from pg_class where oid = 'public.parent_unlink_requests'::regclass), true, 'qr: row rules are on for unlink requests');
select ok((select reloptions @> '{security_invoker=true}' from pg_class where oid = 'public.parent_student_links'::regclass), 'qr: parent_student_links reads guardian_links with the caller''s own rules');
select is((select count(*)::int from pg_proc where proname in ('link_child_by_code', 'request_unlink', 'resolve_unlink_request', 'remove_child', 'admin_unlink_guardian')
            and pronamespace = 'public'::regnamespace and prosecdef), 5, 'qr: every linking function checks the caller itself (security definer)');

-- =====================================================================
-- qr › codes: one per student, the format, the alphabet, unique, permanent
-- =====================================================================
select is((select count(*)::int from public.students s where not exists (select 1 from public.student_link_codes c where c.student_id = s.id)), 0,
  'qr › codes: every student has a code (made when the student was added)');
select is((select count(*)::int from public.student_link_codes where code !~ '^SH-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$'), 0,
  'qr: every code looks like SH-8K4M-92QX-7P');
select is((select count(*)::int from public.student_link_codes where substr(code, 4) ~ '[ILOU]'), 0, 'qr: no I, L, O or U (they look like 1 and 0)');
select is((select count(distinct code)::int = count(*)::int from public.student_link_codes), true, 'qr: no two students share a code');
select ok(exists (select 1 from pg_indexes where tablename = 'student_link_codes' and indexname = 'student_link_codes_code' and indexdef ilike '%unique%'),
  'qr: the database itself refuses a second student with the same code (unique index)');

create temp table many on commit drop as select private.random_link_code() as code from generate_series(1, 20000);
select is((select count(distinct code)::int from many), 20000, 'qr: 20,000 new codes in a row are all different');
select is((select count(*)::int from many where code !~ '^SH-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$'), 0, 'qr: and all 20,000 have the right format');
select is((select count(distinct ch)::int from many, regexp_split_to_table(replace(substr(code, 4), '-', ''), '') ch), 32,
  'qr: all 32 symbols of the alphabet are used (randomness reaches every symbol)');

insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
values (tests.uid('new_kid'), tests.uid('school_a'), 'DHS-0999', 'Nia', 'Newkid', tests.uid('class_7a'));
select ok((select code from public.student_link_codes where student_id = tests.uid('new_kid')) is not null, 'qr: a new student gets a code at once');
select is(private.issue_link_code(tests.uid('new_kid')), (select code from public.student_link_codes where student_id = tests.uid('new_kid')),
  'qr: asking again gives the same code (it never changes or expires)');

-- A clash is retried with a new random code.
delete from public.student_link_codes where student_id = tests.uid('pupil_a1');
select isnt(private.issue_link_code(tests.uid('pupil_a1'), pg_temp.code('sam')), pg_temp.code('sam'), 'qr: a clash with another student''s code is retried, never shared');
select matches((select code from public.student_link_codes where student_id = tests.uid('pupil_a1')), '^SH-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$',
  'qr: and the retried code is a proper code');
select is((select count(*)::int from public.student_link_codes where code = pg_temp.code('sam')), 1, 'qr: Sam still has his code alone');

-- What people type.
select is(private.normalise_link_code('sh 8k4m 92qx 7p'), 'SH-8K4M-92QX-7P', 'qr › typing: small letters and spaces are fine');
select is(private.normalise_link_code('8K4M92QX7P'), 'SH-8K4M-92QX-7P', 'qr: the SH at the front can be left out');
select is(private.normalise_link_code('SH-8K4M-92QX-7P'), 'SH-8K4M-92QX-7P', 'qr: the code as printed');
select is(private.normalise_link_code('SH-8K4M-92QX-IO'), 'SH-8K4M-92QX-10', 'qr: I is read as 1 and O as 0');
select is(private.normalise_link_code('SH-8K4M-92QX-7U'), null, 'qr: U is not in the alphabet');
select is(private.normalise_link_code('hello'), null, 'qr: something that is not a code');
select is(private.normalise_link_code('SH-8K4M-92QX'), null, 'qr: a code with its last two symbols missing is not read as another code (SH- is the prefix)');

-- =====================================================================
-- qr › nobody reads another student's code
-- =====================================================================
:login('student_a1');
select is((select count(*)::int from public.student_link_codes), 1, 'qr › reading: a student reads exactly one code');
select is((select code from public.student_link_codes), pg_temp.code('sasha'), 'qr: their own');
select is(public.student_parent_code() ->> 'code', pg_temp.code('sasha'), 'qr: the Me card shows the student''s own code');
select is(jsonb_array_length(public.student_parent_code() -> 'guardians'), 1, 'qr: and the parent already linked (read-only)');
select is(public.student_parent_code() -> 'guardians' -> 0 ->> 'name', 'Pam Parentone', 'qr: by name');
:login('parent_a1');
select is((select count(*)::int from public.student_link_codes), 0, 'qr: a parent cannot read their own child''s code through the API');
select throws_ok('select public.student_parent_code()', 'PT403', 'not_allowed', 'qr: a parent has no student code card');
:login('teacher_a1');
select is((select count(*)::int from public.student_link_codes), 0, 'qr: a teacher cannot read codes');
:login('admin_a');
select is((select count(*)::int from public.student_link_codes), 0, 'qr: the school admin cannot read codes');
:login('outsider');
select is((select count(*)::int from public.student_link_codes), 0, 'qr: someone with no school cannot read codes');

-- =====================================================================
-- qr › adding a child: the same answer for a wrong code and a wrong date
-- =====================================================================
:login('parent_b');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 0, 'qr › link: before linking, a parent at another school sees nothing of Sasha');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a1')), 0, 'qr: and none of her marks');
:unreader
select is(pg_temp.link(pg_temp.code('sasha'), '2013-05-02') - 'tries_left', pg_temp.link('SH-0000-0000-00', '2013-05-01') - 'tries_left',
  'qr: a wrong date of birth and a wrong code give exactly the same answer');
select is(pg_temp.link(pg_temp.code('sasha'), '2013-05-02') ->> 'message', 'That code and date of birth don''t match. Check both and try again.', 'qr: in plain words');
select is(pg_temp.link('hello', '2013-05-01') ->> 'reason', 'no_match', 'qr: something that is not a code gives the same answer too');
:postgres
delete from private.link_tries;
:login('student_a1');
select throws_ok(format('select public.link_child_by_code(%L, %L)', pg_temp.code('sam'), '2013-05-01'), 'PT403', 'not_allowed', 'qr: a student account cannot add a child');
:login('teacher_a1');
select throws_ok(format('select public.link_child_by_code(%L, %L)', pg_temp.code('sasha'), '2013-05-01'), 'PT403', 'not_allowed', 'qr: a teacher account cannot add a child');

-- The right code and date of birth: linked at once, no school approval.
:login('parent_b');
select is(pg_temp.link(lower(pg_temp.code('sasha')), '2013-05-01') ->> 'linked', 'true', 'qr › link: the right code and date of birth link the child at once');
:postgres
select is((select source from public.guardian_links where student_id = tests.uid('student_a1') and guardian_user_id = tests.uid('parent_b') and deleted_at is null), 'qr_code',
  'qr: the link is a guardian_links row (the one table every parent rule reads), marked as made with the code');
select ok(exists (select 1 from public.memberships where user_id = tests.uid('parent_b') and school_id = tests.uid('school_a') and role = 'parent' and active),
  'qr: the parent gets a parent membership at the child''s school (children at two schools)');
:login('parent_b');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 1, 'qr › visible: the parent now sees Sasha');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a1')), 1, 'qr: her released marks');
:unreader
:reader
select is((select count(*)::int from public.attendance_marks where student_id = tests.uid('student_a1')), 1, 'qr: her attendance');
:unreader
select lives_ok(format('select public.family_progress(%L)', tests.uid('student_a1')), 'qr: her Progress screen');
select is((select count(*)::int from public.students where id = tests.uid('student_b1')), 1, 'qr: and still their own child at their own school');
select is((select status from public.parent_student_links where student_id = tests.uid('student_a1')), 'active', 'qr: parent_student_links shows the link as active');
select is(jsonb_array_length(public.my_children_links()), 2, 'qr: My Children lists both children, across two schools');
select is(pg_temp.link(pg_temp.code('sasha'), '2013-05-01') ->> 'already', 'true', 'qr: adding the same child again says they are already linked');
:login('parent_a2');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 0, 'qr › isolation: another parent at Sasha''s school still sees nothing of her');
:login('parent_b');
select is((select count(*)::int from public.students where id = tests.uid('student_a2')), 0, 'qr: the new parent sees no other child at that school');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a2')), 0, 'qr: nor their marks');
:unreader

-- The safety notice.
:postgres
select is((select count(*)::int from public.notifications where kind = 'parent_linked' and user_id = tests.uid('student_a1') and title = 'A new parent account linked to Sasha.'), 1,
  'qr › notice: the student is told "A new parent account linked to Sasha."');
select is((select count(*)::int from public.notifications where kind = 'parent_linked' and user_id = tests.uid('parent_a1')), 1, 'qr: so is the parent already linked');
select is((select count(*)::int from public.notifications where kind = 'parent_linked' and user_id = tests.uid('admin_a')), 1, 'qr: and the school''s admin');
select ok((select body from public.notifications where kind = 'parent_linked' and user_id = tests.uid('admin_a')) like 'Pat Parentb added Sasha%', 'qr: the notice says who linked');
select is((select count(*)::int from public.notifications where kind = 'parent_linked' and user_id in (tests.uid('parent_b'), tests.uid('admin_b'), tests.uid('parent_a2'))), 0,
  'qr: nobody else (not the new parent, not another school, not other parents)');
select is((select count(*)::int from public.audit_log where table_name = 'guardian_links' and note like 'Linked by the parent with the child''s code%'), 1, 'qr: the link is in the audit log');
select is((select count(*)::int from public.audit_log where new_data::text like '%' || pg_temp.code('sasha') || '%' or old_data::text like '%' || pg_temp.code('sasha') || '%'), 0,
  'qr: no code is ever copied into the audit log');

-- =====================================================================
-- qr › 5 wrong tries lock adding for 15 minutes
-- =====================================================================
:login('parent_a2');
select is((pg_temp.link(pg_temp.code('bree'), '2000-01-01') ->> 'tries_left')::int, 4, 'qr › lock: 4 tries left after one wrong try');
select is((pg_temp.link('SH-0000-0000-01', '2018-02-02') ->> 'tries_left')::int, 3, 'qr: a wrong code counts the same as a wrong date');
select is((pg_temp.link(pg_temp.code('bree'), '2000-01-02') ->> 'tries_left')::int, 2, 'qr: 2 left');
select is((pg_temp.link(pg_temp.code('bree'), '2000-01-03') ->> 'tries_left')::int, 1, 'qr: 1 left');
select is(pg_temp.link(pg_temp.code('bree'), '2000-01-04') ->> 'reason', 'locked', 'qr: the 5th wrong try locks adding');
select is(pg_temp.link(pg_temp.code('bree'), '2018-02-02') ->> 'reason', 'locked', 'qr: while locked even the right code and date are not checked');
select is((pg_temp.link(pg_temp.code('bree'), '2018-02-02') ->> 'wait_seconds')::int, 900, 'qr: for 15 minutes');
:postgres
select ok((select locked_until from private.link_tries where subject = 'parent:' || tests.uid('parent_a2')) = now() + interval '15 minutes', 'qr: the lock is kept on the server, per account');
-- 15 minutes pass.
update private.link_tries set locked_until = now() - interval '1 second';
:login('parent_a2');
select is(pg_temp.link(pg_temp.code('bree'), '2018-02-02') ->> 'linked', 'true', 'qr: after 15 minutes the right code and date work again');

-- Per code: wrong tries from different accounts add up on the same code.
:postgres
delete from private.link_tries;
select private.link_try_failed('code:' || encode(extensions.digest(pg_temp.code('sam'), 'sha256'), 'hex')) from generate_series(1, 4);
:login('parent_a1');
select is(pg_temp.link(pg_temp.code('sam'), '2000-01-01') ->> 'reason', 'locked', 'qr › per code: a 5th wrong try on one child''s code, from any account, locks that code');
:login('parent_b');
select is(pg_temp.link(pg_temp.code('sam'), '2000-01-01') ->> 'reason', 'locked', 'qr: so another account cannot keep guessing the same child''s date of birth');
select isnt(pg_temp.link(pg_temp.code('bree'), '2018-02-02') ->> 'reason', 'locked', 'qr: other codes are not locked for that account');
-- A code that does not exist locks the same way, so a lock never says a code is real.
:postgres
select private.link_try_failed('code:' || encode(extensions.digest('SH-ZZZZ-ZZZZ-ZZ', 'sha256'), 'hex')) from generate_series(1, 4);
:login('parent_a1');
select is(pg_temp.link('SH-ZZZZ-ZZZZ-ZZ', '2000-01-01') ->> 'reason', 'locked', 'qr: a made-up code locks just like a real one');
:postgres
delete from private.link_tries;

-- =====================================================================
-- qr › only the parent removes a child; the student can only ask
-- =====================================================================
:login('student_a1');
select throws_ok(format('select public.remove_child(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'qr › remove: a student cannot remove a parent');
select throws_ok(format('select public.admin_unlink_guardian(%L, %L)',
  (select id from public.guardian_links where guardian_user_id = tests.uid('parent_b') and student_id = tests.uid('student_a1')), 'No reason'), 'PT403', 'not_allowed',
  'qr: nor use the school''s emergency unlink');
select throws_ok(format('update public.guardian_links set deleted_at = now() where student_id = %L', tests.uid('student_a1')), '42501', null,
  'qr: nor change the link directly');
:login('parent_a2');
select throws_ok(format('select public.remove_child(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'qr: a parent cannot remove someone else''s child');

-- The student asks parent_b to unlink.
:postgres
create temp table l (link uuid) on commit drop;
grant all on l to authenticated;
insert into l select id from public.guardian_links where guardian_user_id = tests.uid('parent_b') and student_id = tests.uid('student_a1') and deleted_at is null;
:login('student_a2');
select throws_ok(format('select public.request_unlink(%L)', (select link from l)), 'PT403', 'not_allowed', 'qr › request: another student cannot ask for Sasha');
:login('student_a1');
select is(public.request_unlink((select link from l)) ->> 'status', 'pending', 'qr › request: the student asks; the request is pending');
select is(public.request_unlink((select link from l)) ->> 'already', 'true', 'qr: asking twice keeps one request');
select is((select g -> 'request' ->> 'status' from jsonb_array_elements(public.student_parent_code() -> 'guardians') g where (g ->> 'link_id')::uuid = (select link from l)), 'pending', 'qr: the student sees it waiting');
:postgres
select is((select title from public.notifications where kind = 'unlink_request' and user_id = tests.uid('parent_b')), 'Sasha Parentone requested to unlink your account.',
  'qr: the parent is told "Sasha Parentone requested to unlink your account."');
select ok((select deleted_at is null from public.guardian_links where id = (select link from l)), 'qr: nothing changes until the parent answers');
:login('parent_b');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 1, 'qr: the parent still sees the child while the request waits');
select ok((select r -> 'request' ->> 'id' from jsonb_array_elements(public.my_children_links()) r where r ->> 'student_id' = tests.uid('student_a1')::text) is not null,
  'qr: My Children shows the request (the banner)');
:login('parent_a1');
select throws_ok(format('select public.resolve_unlink_request(%L, true)', (select id from public.parent_unlink_requests where link_id = (select link from l))), 'PT403', 'not_allowed',
  'qr: only the parent asked can answer');

-- Decline: the link stays and the student is told.
:login('parent_b');
select is(public.resolve_unlink_request((select id from public.parent_unlink_requests where link_id = (select link from l) and status = 'pending'), false) ->> 'status', 'declined',
  'qr › decline: the parent declines');
:postgres
select ok((select deleted_at is null from public.guardian_links where id = (select link from l)), 'qr: the link stays');
select is((select title from public.notifications where kind = 'unlink_answer' and user_id = tests.uid('student_a1')), 'Pat Parentb declined your unlink request.', 'qr: the student is told');
:login('student_a1');
select throws_ok(format('select public.request_unlink(%L)', (select link from l)), 'PT429', 'wait', 'qr: the student can ask again the next day, not at once');
-- A day passes.
:postgres
update public.parent_unlink_requests set resolved_at = now() - interval '2 days' where link_id = (select link from l);
:login('student_a1');
select is(public.request_unlink((select link from l)) ->> 'status', 'pending', 'qr: the next day the student asks again');

-- Accept: the link is removed.
:login('parent_b');
select is(public.resolve_unlink_request((select id from public.parent_unlink_requests where link_id = (select link from l) and status = 'pending'), true) ->> 'status', 'accepted',
  'qr › accept: the parent accepts');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 0, 'qr: and no longer sees the child');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a1')), 0, 'qr: nor her marks');
:unreader
:postgres
select is((select removed_how from public.guardian_links where id = (select link from l)), 'student_request', 'qr: the link is kept for the record as removed at the student''s request');
select is((select count(*)::int from public.notifications where kind = 'unlink_answer' and user_id = tests.uid('student_a1') and title = 'Pat Parentb accepted your unlink request.'), 1,
  'qr: the student is told');

-- The parent removes a child.
:login('parent_a1');
select is(public.remove_child(tests.uid('student_a1')) ->> 'removed', 'true', 'qr › remove: the parent removes their child');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 0, 'qr: and sees nothing of her after');
:postgres
select is((select removed_how from public.guardian_links where student_id = tests.uid('student_a1') and guardian_user_id = tests.uid('parent_a1')), 'parent', 'qr: recorded as removed by the parent');
:login('parent_a1');
select is(pg_temp.link(pg_temp.code('sasha'), '2013-05-01') ->> 'linked', 'true', 'qr: the parent can add her again with the code');

-- =====================================================================
-- qr › the school admin's emergency unlink
-- =====================================================================
:postgres
delete from l;
insert into l select id from public.guardian_links where guardian_user_id = tests.uid('parent_a1') and student_id = tests.uid('student_a1') and deleted_at is null;
:login('admin_b');
select throws_ok(format('select public.admin_unlink_guardian(%L, %L)', (select link from l), 'Court order'), 'PT403', 'not_allowed', 'qr › admin: another school''s admin cannot unlink');
:login('admin_a', 'aal1');
select throws_ok(format('select public.admin_unlink_guardian(%L, %L)', (select link from l), 'Court order'), 'PT403', 'not_allowed', 'qr: the admin needs the authenticator sign-in');
:login('teacher_a1');
select throws_ok(format('select public.admin_unlink_guardian(%L, %L)', (select link from l), 'Court order'), 'PT403', 'not_allowed', 'qr: a teacher cannot unlink');
:login('admin_a');
select is(jsonb_array_length(public.admin_student_guardians(tests.uid('student_a1'))), 1, 'qr › admin: the admin sees the child''s parents and guardians');
select throws_ok(format('select public.admin_unlink_guardian(%L, %L)', (select link from l), 'x'), 'PT400', 'invalid_input', 'qr: a reason is needed');
select is(public.admin_unlink_guardian((select link from l), 'Court order (custody), seen by the principal') ->> 'removed', 'true', 'qr: the admin unlinks in an emergency');
select is(jsonb_array_length(public.admin_student_guardians(tests.uid('student_a1'))), 0, 'qr: the parent is gone from the list');
:postgres
select is((select removed_how from public.guardian_links where id = (select link from l)), 'admin_emergency', 'qr: recorded as an emergency unlink');
select is((select count(*)::int from public.audit_log where table_name = 'guardian_links' and row_id = (select link from l)::text
            and note = 'Emergency unlink by the school: Court order (custody), seen by the principal'), 1, 'qr: logged with the reason');
select is((select count(*)::int from public.notifications where kind = 'guardian_unlinked' and user_id = tests.uid('parent_a1')), 1, 'qr: the parent is told the school removed the link');
:login('parent_a1');
select is((select count(*)::int from public.students where id = tests.uid('student_a1')), 0, 'qr: and sees nothing of the child');
reset role;

select * from finish();
rollback;
