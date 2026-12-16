-- Test 23: step 4 (16 December 2026). Hidden roles off on the server,
-- undoing mistakes, adding an SBA stage, creating accounts with set-up
-- codes, the people import and its spreadsheet rules.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- roles › hidden roles switched off on the server
-- =====================================================================
:postgres
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');
select is(rls.role_enabled('driver'), false, 'roles: the driver switch is off');
select is(rls.role_enabled('parent'), true, 'roles: a visible role has no switch and stays on');

select tests.login('driver_a');
select throws_ok(format('select public.start_trip(%L)', tests.uid('route_a1')), 'PT403', 'feature_off', 'roles: start_trip refused while hidden');
select throws_ok(format('select public.home_driver(%L)', tests.uid('school_a')), 'PT403', 'feature_off', 'roles: home_driver refused while hidden');
select throws_ok(format('select public.push_bus_position(%L, 18.0, -76.8, 10, 0)', tests.uid('route_a1')), 'PT403', 'feature_off', 'roles: push_bus_position refused while hidden');
select throws_ok(format('select public.raise_sos(%L, 18.0, -76.8, %L, %L)', tests.uid('route_a1'), 'help', gen_random_uuid()), 'PT403', 'feature_off', 'roles: raise_sos refused while hidden');
select throws_ok('select public.remember_this_phone()', 'PT403', 'feature_off', 'roles: remember_this_phone refused while hidden');
select is(public.driver_on_route(), false, 'roles: driver_on_route says no while hidden');
select is((select count(*)::int from public.bus_routes), 0, 'roles: the driver sees no routes while hidden');
select is(jsonb_array_length(public.my_context() -> 'memberships'), 0, 'roles: my_context offers no driver membership while hidden');
select ok(
 
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname in ('start_trip', 'end_trip', 'mark_stop_reached', 'record_rider_event',
                     'raise_sos', 'push_bus_position', 'home_driver', 'driver_roster')
                 and p.prosrc !~ 'require_role_enabled\(''driver''\)'),
  'roles › driver functions refused while hidden');

select tests.login('ministry_nat');
select throws_ok('select public.ministry_schools()', 'PT403', 'feature_off', 'roles: ministry_schools refused while hidden');
select throws_ok($$select public.ministry_enrolment('parish')$$, 'PT403', 'feature_off', 'roles: ministry_enrolment refused while hidden');
select throws_ok($$select public.ministry_attendance('2026-09-01', '2026-12-01', 'parish')$$, 'PT403', 'feature_off', 'roles: ministry_attendance refused while hidden');
select is(rls.ministry_sees_school(tests.uid('school_a')), false, 'roles: the Ministry sees no school while hidden');
select is(jsonb_array_length(public.my_context() -> 'memberships'), 0, 'roles: my_context offers no Ministry membership while hidden');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname in ('ministry_schools', 'ministry_enrolment', 'ministry_attendance')
                 and p.prosrc !~ 'require_role_enabled\(''ministry_viewer''\)'),
  'roles › ministry functions refused while hidden');

-- Switched on again (only on the owner's word), they work as before.
:postgres
update private.role_switches set enabled = true where role in ('driver', 'ministry_viewer');
select tests.login('ministry_nat');
select lives_ok('select public.ministry_schools()', 'roles: the Ministry works again once switched on');
reset role;
:postgres
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');
reset role;

-- =====================================================================
-- undo › teachers take back a mistake; every undo is logged
-- =====================================================================
:postgres
insert into public.merit_points (id, school_id, student_id, term_id, points, reason, given_by) values
  (tests.uid('merit_1'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('term_a'), 2, 'big_effort', tests.uid('teacher_a1')),
  (tests.uid('merit_2'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('term_a'), 1, 'leadership', tests.uid('teacher_a1'));
insert into public.study_lists (id, school_id, class_subject_id, test_on, posted_by) values
  (tests.uid('study_1'), tests.uid('school_a'), tests.uid('cs_7a_math'), current_date + 7, tests.uid('teacher_a1'));
insert into public.study_topics (school_id, list_id, seq, topic) values (tests.uid('school_a'), tests.uid('study_1'), 1, 'Fractions');
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by) values
  (tests.uid('sba_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Maths SBA', 'sba', 100, current_date + 10, tests.uid('teacher_a1'));
insert into public.sba_stages (id, school_id, assessment_id, seq, title, due_on) values
  (tests.uid('sba_7a_s1'), tests.uid('school_a'), tests.uid('sba_7a'), 1, 'Plan', current_date + 5),
  (tests.uid('sba_7a_s2'), tests.uid('school_a'), tests.uid('sba_7a'), 2, 'Collect data', current_date + 10);
insert into public.sba_stage_done (stage_id, student_id, school_id, ticked_by) values
  (tests.uid('sba_7a_s1'), tests.uid('student_a1'), tests.uid('school_a'), tests.uid('teacher_a1'));

-- Merit points
select tests.login('teacher_a2');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT403', null, 'undo: another teacher cannot take back the points');
select tests.login('parent_a1');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT403', null, 'undo: a parent cannot take back points');
select tests.login('admin_b');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT403', null, 'undo: another school''s admin cannot either');
select tests.login('teacher_a1');
select lives_ok(format('select public.remove_merit(%L, %L)', tests.uid('merit_1'), 'Wrong student'), 'merits › teacher removes own mistake');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT404', null, 'undo: points taken back once only');
select tests.login('parent_a1');
select is((select count(*)::int from public.merit_points where student_id = tests.uid('student_a1')), 1, 'undo: the family no longer sees the removed points');
select tests.login('admin_a');
select lives_ok(format('select public.remove_merit(%L)', tests.uid('merit_2')), 'undo: the school admin can take back points too');

-- Study list
select tests.login('teacher_a2');
select throws_ok(format('select public.delete_study_list(%L)', tests.uid('study_1')), 'PT403', null, 'undo: a teacher of another class cannot delete the list');
select tests.login('student_a1');
select throws_ok(format('select public.delete_study_list(%L)', tests.uid('study_1')), 'PT403', null, 'undo: a student cannot delete the list');
select tests.login('teacher_a1');
select lives_ok(format('select public.delete_study_list(%L)', tests.uid('study_1')), 'study › teacher deletes list');
select tests.login('student_a1');
select is((select count(*)::int from public.study_lists where id = tests.uid('study_1')), 0, 'undo: the deleted list is gone for the student');

-- SBA stage
select tests.login('teacher_a2');
select throws_ok(format('select public.set_sba_stage_done(%L, %L, false)', tests.uid('sba_7a_s1'), tests.uid('student_a1')), 'PT403', null, 'undo: another teacher cannot untick');
select tests.login('teacher_a1');
select lives_ok(format('select public.set_sba_stage_done(%L, %L, false)', tests.uid('sba_7a_s1'), tests.uid('student_a1')), 'sba › teacher unticks stage');
select is((select count(*)::int from public.sba_stage_done where stage_id = tests.uid('sba_7a_s1')), 0, 'undo: the stage is no longer ticked');
select lives_ok(format('select public.set_sba_stage_done(%L, %L, true)', tests.uid('sba_7a_s1'), tests.uid('student_a1')), 'undo: ticking again still works');

:postgres
select is((select count(*)::int from public.audit_log
            where note like 'Undo:%' and actor_user_id in (tests.uid('teacher_a1'), tests.uid('admin_a'))
              and table_name in ('merit_points', 'study_lists', 'sba_stage_done')), 4,
  'undo › each undo written to the audit log');
select ok(exists (select 1 from public.audit_log where note = 'Undo: merit points taken back (Wrong student)' and table_name = 'merit_points'),
  'undo: the reason is kept in the log');

-- =====================================================================
-- sba › add a stage to an existing SBA (at most 8)
-- =====================================================================
select tests.login('teacher_a2');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Write up', current_date + 20), 'PT403', null, 'sba: another teacher cannot add a stage');
select tests.login('teacher_a1');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Write up', current_date + 2), 'PT400', null, 'sba: a new stage cannot be due before the last one');
select lives_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Write up', current_date + 20), 'sba › teacher adds stage to existing sba');
select is((select seq::int from public.sba_stages where assessment_id = tests.uid('sba_7a') and title = 'Write up'), 3, 'sba: the new stage comes last');
select lives_ok(format('select public.add_sba_stage(%L, %L, %L) from generate_series(1, 5)', tests.uid('sba_7a'), 'More', current_date + 30), 'sba: up to 8 stages');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Ninth', current_date + 40), 'PT400', 'invalid_input', 'sba: a ninth stage is refused');
select tests.login('student_a1');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'X', current_date + 40), 'PT403', null, 'sba: a student cannot add a stage');
reset role;

-- =====================================================================
-- invite › accounts with one-time set-up codes
-- =====================================================================
create function tests.parent_row(p_email text, p_child text default 'DHS-0001', p_first text default 'Nadia', p_phone text default null)
returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('kind', 'parent', 'first_name', p_first, 'last_name', 'Newparent',
                                              'email', p_email, 'phone', p_phone, 'children', p_child, 'relationship', 'mother'))
$$;
grant execute on function tests.parent_row(text, text, text, text) to authenticated;

-- Who may make accounts
select tests.login('admin_a', 'aal2', '10 minutes');
select throws_ok(format('select public.people_import_prepare(%L, tests.parent_row(%L))', tests.uid('school_a'), 'new.parent@demo.invalid.example'),
  'PT403', 'reauth_required', 'invite › create accounts needs fresh code');
select tests.login('admin_a', 'aal1');
select throws_ok(format('select public.people_import_prepare(%L, tests.parent_row(%L))', tests.uid('school_a'), 'x@demo.example'),
  'PT403', null, 'invite: an admin without the authenticator code cannot make accounts');
select tests.login('teacher_a1');
select throws_ok(format('select public.people_import_prepare(%L, tests.parent_row(%L))', tests.uid('school_a'), 'x@demo.example'),
  'PT403', null, 'invite: a teacher cannot make accounts');
select tests.login('parent_a1');
select throws_ok(format('select public.people_import_prepare(%L, tests.parent_row(%L))', tests.uid('school_a'), 'x@demo.example'),
  'PT403', null, 'invite: a parent cannot make accounts');
select tests.login('admin_b');
select throws_ok(format('select public.people_import_prepare(%L, tests.parent_row(%L))', tests.uid('school_a'), 'x@demo.example'),
  'PT403', null, 'invite: another school''s admin cannot make accounts here');
select is(public.people_import_prepare(tests.uid('school_b'), tests.parent_row('x@demo.example', 'DHS-0001')) ->> 'ok', 'false',
  'invite: a parent cannot be linked to another school''s child');

-- The admin invites a parent: one code, shown once.
select tests.login('admin_a');
create temp table invite_result on commit drop as
  select public.people_import_prepare(tests.uid('school_a'), tests.parent_row('nadia.newparent@demo.example'), 'invite') as r;
grant select on invite_result to public;
select is((select r ->> 'ok' from invite_result), 'true', 'admin › invite parent shows one-time code to admin');
select matches((select r -> 'accounts' -> 0 ->> 'code' from invite_result), '^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$', 'invite: the code is shown as XXXXX-XXXXX');
:postgres
select ok(char_length(replace((select r -> 'accounts' -> 0 ->> 'code' from invite_result), '-', '')) >= 8
          and (select expires_at from private.account_setups where login_email = 'nadia.newparent@demo.example')
              between now() + interval '7 days' - interval '1 minute' and now() + interval '7 days',
  'invite › code is at least 8 characters and expires in 7 days');
select is((select count(*)::int from private.account_setups s, invite_result
            where s.login_email = 'nadia.newparent@demo.example'
              and s.code_hash <> replace(r -> 'accounts' -> 0 ->> 'code', '-', '')
              and s.code_hash = private.setup_code_hash(s.id, r -> 'accounts' -> 0 ->> 'code')), 1,
  'invite: only a hash of the code is stored');
select ok(exists (select 1 from public.audit_log where table_name = 'account_setups' and note like 'Set-up codes made for 1 person'),
  'invite: making codes is written to the audit log');
select throws_ok('select count(*) from private.account_setups', '42501', null, 'invite: the codes table cannot be read from the browser') from (select set_config('role', 'authenticated', true)) x;
reset role;

-- The Edge Function makes the Auth account, then finishes (service key only).
:postgres
insert into auth.users (id, email, aud, role) values (tests.uid('new_parent'), 'nadia.newparent@demo.example', 'authenticated', 'authenticated');
select tests.login('admin_a');
select throws_ok(format('select public.accounts_finish(%L, %L)', (select (r -> 'accounts' -> 0 ->> 'setup_id') from invite_result), tests.uid('new_parent')),
  '42501', null, 'invite: accounts_finish is not for the browser');
reset role;
set local role service_role;
select lives_ok(format('select public.accounts_finish(%L, %L)', (select (r -> 'accounts' -> 0 ->> 'setup_id') from invite_result), tests.uid('new_parent')),
  'invite: the account is linked to the school and the child');
reset role;
select is((select count(*)::int from public.guardian_links where guardian_user_id = tests.uid('new_parent') and student_id = tests.uid('student_a1')), 1,
  'invite: the new parent is linked to their child');

-- invite › wrong code five times needs a new code
set local role service_role;
select is(public.setup_code_check('nadia.newparent@demo.example', 'AAAAA-AAAAA') ->> 'ok', 'false', 'invite: a wrong code is refused');
select is(public.setup_code_check('nadia.newparent@demo.example', (select r -> 'accounts' -> 0 ->> 'code' from invite_result)) ->> 'wait_seconds', '1',
  'invite: after a wrong code, even the right one waits');
reset role;
select tests.wait_passes();
set local role service_role;
select is(public.setup_code_check('nobody.here@demo.example', 'AAAAA-AAAAA') - 'wait_seconds' - 'new_code_needed', '{"ok": false}'::jsonb,
  'invite: an unknown address gets the same answer');
reset role;
select tests.wait_passes();
set local role service_role;
select is(public.setup_code_check('nadia.newparent@demo.example', 'AAAAA-AAAAB') ->> 'ok', 'false', 'invite: wrong code 2 of 5');
reset role; select tests.wait_passes(); set local role service_role;
select is(public.setup_code_check('nadia.newparent@demo.example', 'AAAAA-AAAAC') ->> 'ok', 'false', 'invite: wrong code 3 of 5');
reset role; select tests.wait_passes(); set local role service_role;
select is(public.setup_code_check('nadia.newparent@demo.example', 'AAAAA-AAAAD') ->> 'ok', 'false', 'invite: wrong code 4 of 5');
reset role; select tests.wait_passes(); set local role service_role;
select is(public.setup_code_check('nadia.newparent@demo.example', 'AAAAA-AAAAE') ->> 'new_code_needed', 'true', 'invite: the fifth wrong code says a new code is needed');
reset role; select tests.wait_passes(); set local role service_role;
select is(public.setup_code_check('nadia.newparent@demo.example', (select r -> 'accounts' -> 0 ->> 'code' from invite_result)) ->> 'ok', 'false',
  'invite › wrong code five times needs a new code');
reset role;

-- A new code from the admin works, once.
select tests.login('admin_a');
create temp table new_code on commit drop as select public.people_new_setup_code(tests.uid('school_a'), tests.uid('new_parent')) as r;
grant select on new_code to public;
reset role;
delete from private.code_tries where kind = 'setup';
set local role service_role;
create temp table good_check on commit drop as select public.setup_code_check('nadia.newparent@demo.example', (select r ->> 'code' from new_code)) as r;
grant select on good_check to public;
select is((select r ->> 'ok' from good_check), 'true', 'invite: the new code works');
select lives_ok(format('select public.setup_code_used(%L)', (select r ->> 'setup_id' from good_check)), 'invite: the code is marked used');
select is(public.setup_code_check('nadia.newparent@demo.example', (select r ->> 'code' from new_code)) ->> 'ok', 'false', 'invite: a used code never works again');
reset role;
select tests.login('admin_b');
select throws_ok(format('select public.people_new_setup_code(%L, %L)', tests.uid('school_a'), tests.uid('new_parent')), 'PT403', null,
  'invite: another school''s admin cannot make a new code');
reset role;
create or replace function tests.email_of(p_name text) returns text language sql security definer set search_path = ''
  as $f$ select lower(email) from auth.users where id = tests.uid(p_name) $f$;
grant execute on function tests.email_of(text) to authenticated;
select tests.login('admin_a');
select is(public.people_new_setup_code(tests.uid('school_a'),
            (select m.id from public.memberships m where m.user_id = tests.uid('teacher_a1') and m.school_id = tests.uid('school_a') limit 1)) ->> 'login',
          tests.email_of('teacher_a1'),
  'invite: a new code from the staff list (membership id) goes to that person''s account');
select throws_ok(format('select public.people_new_setup_code(%L, %L)', tests.uid('school_a'),
            (select m.id from public.memberships m where m.user_id = tests.uid('teacher_b') limit 1)), 'PT404', null,
  'invite: another school''s staff member is not found');
reset role;

-- =====================================================================
-- admin › the people import and its spreadsheet rules
-- =====================================================================
select tests.login('admin_a');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('phone.ok@demo.example', 'DHS-0002', 'Phone', '+1876 555 0199')) ->> 'ok', 'true',
  'admin › import accepts +1876 phone numbers');
reset role;
update public.profiles set phone = '+18765550188' where id = tests.uid('parent_a1');
select tests.login('admin_a');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('phone.taken@demo.example', 'DHS-0002', 'Phone', '876-555-0188')) -> 'errors' -> 0 ->> 'field', 'phone',
  'import: a mobile number another account already uses is refused before any account is made');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('phone.bad@demo.example', 'DHS-0002', 'Phone', '+1 212 555 0199')) -> 'errors' -> 0 ->> 'field', 'phone',
  'import: a phone number that is not +1876 is refused');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('f1@demo.example', 'DHS-0002', '=HYPERLINK("http://x","y")')) -> 'errors' -> 0 ->> 'field', 'name',
  'admin › import refuses formula cells in free-text columns');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('f2@demo.example', 'DHS-0002', '@SUM(A1)')) -> 'errors' -> 0 ->> 'field', 'name', 'import: @ in a name is refused');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('f3@demo.example', 'DHS-0002', E'\tTab')) -> 'errors' -> 0 ->> 'field', 'name', 'import: a tab in a name is refused');
select is(public.people_import_prepare(tests.uid('school_a'), tests.parent_row('f4@demo.example', 'DHS-0002', '-1+2')) -> 'errors' -> 0 ->> 'field', 'name', 'import: - in a name is refused');
select is(public.people_import_prepare(tests.uid('school_a'), '[{"kind":"student","first_name":"Ana","last_name":"New","student_number":"DHS-0500","class":"Nine Z"}]') -> 'errors' -> 0 ->> 'field', 'class',
  'import: a class that does not exist is refused');
select is(public.people_import_prepare(tests.uid('school_a'), '[{"kind":"student","first_name":"Ana","last_name":"New","student_number":"DHS-0001","class":"7A"}]') -> 'errors' -> 0 ->> 'field', 'student_number',
  'import: a student who already has an account is refused');
-- A mixed list: nothing is written when one row is wrong.
select is(public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"teacher","first_name":"Tia","last_name":"New","email":"tia.new@demo.example"},
    {"kind":"student","first_name":"+Bad","last_name":"Row","student_number":"DHS-0501","class":"7A"}]') -> 'errors' -> 0 ->> 'row', '2',
  'import: the wrong row is named');
:postgres
select is((select count(*)::int from private.account_setups where login_email = 'tia.new@demo.example'), 0, 'import: nothing is written when a row is wrong');
select tests.login('admin_a');
create temp table import_ok on commit drop as select public.people_import_prepare(tests.uid('school_a'),
  '[{"kind":"teacher","first_name":"Tia","last_name":"New","email":"Tia.New@demo.example"},
    {"kind":"student","first_name":"Ana","last_name":"New","student_number":"dhs-0501","class":"7a"},
    {"kind":"school admin","first_name":"Abe","last_name":"New","email":"abe.new@demo.example","phone":"876-555-0123"}]') as r;
grant select on import_ok to public;
select is((select jsonb_array_length(r -> 'accounts') from import_ok), 3, 'admin › import people from csv (server: three accounts ready)');
-- Step 4c: students are made first, so each account is found by its kind, not its place in the list.
select is((select x ->> 'login' from import_ok, jsonb_array_elements(r -> 'accounts') x where x ->> 'kind' = 'student'), 'dhs-0501@dhs.students.scholarhelm.invalid', 'import: a student signs in with the school code and number');
select is((select x ->> 'login' from import_ok, jsonb_array_elements(r -> 'accounts') x where x ->> 'kind' = 'teacher'), 'tia.new@demo.example', 'import: emails are kept in lower case');
reset role;
select is(private.refuse_formula_cell('Shanice'), 'Shanice', 'import: the formula guard still lets plain names through');

select * from finish();
rollback;
