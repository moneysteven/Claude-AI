-- Test 31: sign in with Google, Apple or email for every role (owner,
-- 27 December 2026: "everyone should have an option that says sign in with
-- Gmail or email ... And please remove to sign up with student ID and all
-- of that"). Students are added with an email (optional) instead of a
-- student-number login; the old student-number route is gone; Google and
-- Apple only work for an account the school set up.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- The old student-number sign-in is gone
-- =====================================================================
:postgres
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                       where n.nspname = 'private' and p.proname = 'student_login'),
  'student id › the hidden student-number address builder is removed');
insert into auth.users (id, email, aud, role) values
  (tests.uid('old_student_login'), 'dhs-0777@dhs.students.scholarhelm.invalid', 'authenticated', 'authenticated');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('old_student_login'), 'authentication_method', 'password', 'claims', '{"sub":"s"}'::jsonb)) -> 'error' ->> 'http_code',
  '403', 'student id › an old student-number account gets no token with a password');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('old_student_login'), 'authentication_method', 'otp', 'claims', '{"sub":"s"}'::jsonb)) -> 'error' ->> 'http_code',
  '403', 'student id › nor by any other route');
select ok(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('old_student_login'), 'authentication_method', 'password', 'claims', '{"sub":"s"}'::jsonb)) -> 'error' ->> 'message'
            like 'Students now sign in with an email%', 'student id › the refusal says to use an email');

-- =====================================================================
-- Google and Apple: only for an account the school set up
-- =====================================================================
insert into auth.users (id, email, aud, role) values
  (tests.uid('stranger_google'), 'stranger@gmail.example', 'authenticated', 'authenticated');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('stranger_google'), 'authentication_method', 'oauth', 'claims', '{"sub":"g"}'::jsonb)) -> 'error' ->> 'http_code',
  '403', 'google › an account with no school profile gets no token (an unknown Google account never gets in)');
select ok(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('stranger_google'), 'authentication_method', 'oauth', 'claims', '{"sub":"g"}'::jsonb)) -> 'error' ->> 'message'
            like '%not linked to a school account yet%', 'google › the refusal says to ask the school');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('student_a1'), 'authentication_method', 'oauth', 'claims', '{"sub":"st"}'::jsonb)),
  '{"claims": {"sub": "st"}}'::jsonb, 'google › a student the school set up signs in with Google, claims unchanged');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('parent_a1'), 'authentication_method', 'oauth', 'claims', '{"sub":"p"}'::jsonb)),
  '{"claims": {"sub": "p"}}'::jsonb, 'google › so does a parent');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('student_a1'), 'authentication_method', 'password', 'claims', '{"sub":"st"}'::jsonb)),
  '{"claims": {"sub": "st"}}'::jsonb, 'email › a student signs in with an email and password');
select ok(has_function_privilege('supabase_auth_admin', 'private.hook_custom_access_token(jsonb)', 'execute')
      and not has_function_privilege('authenticated', 'private.hook_custom_access_token(jsonb)', 'execute')
      and not has_function_privilege('anon', 'private.hook_custom_access_token(jsonb)', 'execute'),
  'google: only Supabase Auth runs the hook');

-- =====================================================================
-- Adding a student: an email, or none yet
-- =====================================================================
select tests.login('admin_a');
create temp table no_email on commit drop as select public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"student","first_name":"Nia","last_name":"Noemail","student_number":"DHS-0901","class":"7A"},
    {"kind":"student","first_name":"Eli","last_name":"Withemail","student_number":"DHS-0902","class":"7A","email":"Eli.Parentgmail@gmail.example"}]') as r;
grant select on no_email to public;
select is((select r ->> 'ok' from no_email), 'true', 'add student › the email is optional');
select is((select x ->> 'no_email' from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0901'), 'true',
  'add student › a student with no email is marked "no sign-in email yet"');
select ok((select x -> 'login' = 'null'::jsonb and x -> 'code' = 'null'::jsonb from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0901'),
  'add student › with no email there is no login and no set-up code');
select is((select x ->> 'login' from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0902'), 'eli.parentgmail@gmail.example',
  'add student › a student with an email (a parent''s Gmail is fine) signs in with it');
select ok((select x ->> 'code' ~ '^[A-Z0-9]{5}-[A-Z0-9]{5}$' from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0902'),
  'add student › and gets a set-up code');
select is(public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"student","first_name":"Ana","last_name":"Bad","student_number":"DHS-0903","class":"7A","email":"x@sch.students.scholarhelm.invalid"}]') -> 'errors' -> 0 ->> 'field',
  'email', 'add student › a hidden .invalid address is refused');
select is(public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"student","first_name":"Ana","last_name":"Twice","student_number":"DHS-0904","class":"7A"},
    {"kind":"student","first_name":"Ana","last_name":"Twice","student_number":"DHS-0904","class":"7A"}]') -> 'errors' -> 0 ->> 'message',
  'This student is in the list twice.', 'add student › the same student number twice in one list is refused');
select is(public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"teacher","first_name":"Tom","last_name":"Noemail","email":""}]') -> 'errors' -> 0 ->> 'field',
  'email', 'add student: staff still need an email');
select is(public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"parent","first_name":"Pat","last_name":"Noemail","children":"DHS-0001"}]') -> 'errors' -> 0 ->> 'field',
  'email', 'add student: parents still need an email');
reset role;

-- The Edge Function makes the school record only (no account) for the row with no email.
set local role service_role;
select is(public.accounts_finish((select (x ->> 'setup_id')::uuid from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0901'), null) ->> 'user_id',
  null, 'add student › with no email only the school record is made');
select throws_ok(format('select public.accounts_finish(%L, null)', (select x ->> 'setup_id' from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0902')),
  'PT400', null, 'add student: a row with an email cannot be finished without its account');
reset role;
select is((select count(*)::int from public.students where student_number = 'DHS-0901' and school_id = tests.uid('school_a') and user_id is null), 1,
  'add student › the record is on the school list, with no account');
select ok(not exists (select 1 from auth.users where email like '%dhs-0901%'), 'add student › no hidden student-number account is made');
select throws_ok($$insert into private.account_setups (school_id, kind, login_email, first_name, last_name, code_hash, source, expires_at, created_by)
                   values ('$$ || tests.uid('school_a') || $$', 'parent', null, 'No', 'Email', null, 'invite', now(), '$$ || tests.uid('admin_a') || $$')$$,
  '23514', null, 'add student: only a student can be added with no email (database rule)');

-- People says "No sign-in email yet", and a new code is refused with a plain answer.
select tests.login('admin_a');
select is((select has_login from public.people_directory(tests.uid('school_a'), 'students', 'DHS-0901')), false,
  'people › a student with no email shows "No sign-in email yet"');
select is((select has_login from public.people_directory(tests.uid('school_a'), 'students', 'DHS-0001')), true,
  'people › a student with a sign-in account does not');
select throws_ok(format('select public.people_new_setup_code(%L, %L)', tests.uid('school_a'),
                        (select id from public.students where student_number = 'DHS-0901' and school_id = tests.uid('school_a'))),
  'PT404', null, 'people › no set-up code for a student with no email yet');
select is(public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"student","first_name":"Nia","last_name":"Noemail","student_number":"DHS-0901","class":"7A"}]') -> 'errors' -> 0 ->> 'field',
  'email', 'add student › adding the same student again with no email is refused (add their email instead)');
-- Adding the email later links the account to the same school record.
create temp table add_later on commit drop as select public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"student","first_name":"Nia","last_name":"Noemail","student_number":"DHS-0901","class":"7A","email":"nia.noemail@demo.example"}]') as r;
grant select on add_later to public;
select is((select r -> 'accounts' -> 0 ->> 'login' from add_later), 'nia.noemail@demo.example', 'add student › the email can be added later');
reset role;
insert into auth.users (id, email, aud, role) values (tests.uid('nia_login'), 'nia.noemail@demo.example', 'authenticated', 'authenticated');
set local role service_role;
select lives_ok(format('select public.accounts_finish(%L, %L)', (select r -> 'accounts' -> 0 ->> 'setup_id' from add_later), tests.uid('nia_login')),
  'add student: the account is made');
reset role;
select is((select count(*)::int from public.students where student_number = 'DHS-0901' and school_id = tests.uid('school_a')), 1,
  'add student › still one school record');
select is((select user_id from public.students where student_number = 'DHS-0901' and school_id = tests.uid('school_a')), tests.uid('nia_login'),
  'add student › now linked to the sign-in account');
select is((select email from public.profiles where id = tests.uid('nia_login')), 'nia.noemail@demo.example',
  'add student › the student''s profile keeps their sign-in email');

-- All or nothing: undoing an import removes a record-only student too.
set local role service_role;
select lives_ok(format('select public.accounts_undo(%L)', (select r -> 'accounts' -> 0 ->> 'setup_id' from add_later)), 'add student: undo the account');
select lives_ok(format('select public.accounts_undo(%L)', (select x ->> 'setup_id' from no_email, jsonb_array_elements(r -> 'accounts') x where x ->> 'student_number' = 'DHS-0901')),
  'add student: undo the record-only row');
reset role;
select is((select count(*)::int from public.students where student_number = 'DHS-0901' and school_id = tests.uid('school_a')), 0,
  'add student › undo removes the record it made');

-- =====================================================================
-- A student's set-up code can go to their own email
-- =====================================================================
insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, user_id, code_hash, source, expires_at, created_by)
values ('5e7c0de0-0000-4000-8000-000000000031', tests.uid('school_a'), 'student', 'sasha.student@example.test', 'Sasha', 'Parentone',
        tests.uid('student_a1'), private.setup_code_hash('5e7c0de0-0000-4000-8000-000000000031', 'ABCDE23456'), 'new_code', now() + interval '7 days', tests.uid('admin_a'));
select tests.login('admin_a');
select is(public.setup_code_for_email('5e7c0de0-0000-4000-8000-000000000031', 'ABCDE-23456') ->> 'email', 'sasha.student@example.test',
  'codes › a student''s set-up code can be emailed to their own sign-in email');
reset role;

select * from finish();
rollback;
