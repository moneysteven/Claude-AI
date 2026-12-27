-- ScholarHelm JA - shared test fixture (FAKE demo data only).
-- Included at the start of every *.test.sql file. Everything runs
-- inside the test's transaction and is rolled back at the end, so no
-- test data is ever left in the database.
--
-- Two fake schools:
--   A = "Demo High School" (St Andrew): classes 7A (13 pupils) and 8B (1 pupil)
--   B = "Demo Primary School" (St Ann): class 4B (4 pupils)
-- People are referred to by short names; tests.uid('parent_a1') gives
-- the same id every time.

create extension if not exists pgtap with schema extensions;

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.uid(p_name text) returns uuid language sql immutable
as $$ select md5(p_name)::uuid $$;

-- Sign in as a test person. aal2 = signed in with the authenticator app.
-- p_ago: how long ago the person signed in (the `amr` claim Supabase
-- puts in the token); a fresh sign-in by default.
create function tests.login(p_name text, p_aal text default 'aal2', p_ago interval default '0 seconds') returns void language plpgsql
as $$
declare v_at bigint := extract(epoch from now() - p_ago)::bigint;
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', tests.uid(p_name), 'role', 'authenticated', 'aal', p_aal,
    'session_id', tests.uid('session:' || p_name),
    'amr', case when p_aal = 'aal2'
                then json_build_array(json_build_object('method', 'totp', 'timestamp', v_at),
                                      json_build_object('method', 'password', 'timestamp', v_at))
                else json_build_array(json_build_object('method', 'password', 'timestamp', v_at)) end)::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create function tests.as_anon() returns void language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;
-- Time passes: any growing wait after wrong codes is over (a test runs
-- inside one transaction, where now() does not move).
create function tests.wait_passes() returns void language sql security definer
as $$ update private.code_tries set wait_until = now() - interval '1 second' $$;

grant usage on schema tests to service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Results scratch table for loops over many tables.
create table tests.findings (who text, table_name text, rows_seen int);
grant all on tests.findings to anon, authenticated;

-- ---------------------------------------------------------------
-- People (fake). Phone numbers use the 555 range.
-- ---------------------------------------------------------------
create temp table people (name text, first text, last text, phone text) on commit drop;
insert into people values
  ('admin_a', 'Paula', 'Principal', '+18765550100'),
  ('teacher_a1', 'Terry', 'Formseven', '+18765550111'),
  ('teacher_a2', 'Tanya', 'Formeight', '+18765550112'),
  ('counsellor_a', 'Carla', 'Counsellor', '+18765550113'),
  ('behaviour_a', 'Ben', 'Dean', '+18765550114'),
  ('parent_a1', 'Pam', 'Parentone', '+18765550101'),
  ('parent_a2', 'Pete', 'Parenttwo', '+18765550102'),
  ('student_a1', 'Sasha', 'Parentone', null),
  ('student_a2', 'Sam', 'Parenttwo', null),
  ('driver_a', 'Dave', 'Driver', '+18765550201'),
  ('driver_a2', 'Dana', 'Driver', '+18765550202'),
  ('admin_b', 'Brenda', 'Principal', '+18765550300'),
  ('teacher_b', 'Tom', 'Primary', '+18765550311'),
  ('parent_b', 'Pat', 'Parentb', '+18765550301'),
  ('student_b1', 'Bree', 'Parentb', null),
  ('ministry_nat', 'Mia', 'National', '+18765550401'),
  ('ministry_stann', 'Max', 'Stann', '+18765550402'),
  ('outsider', 'Olly', 'Nobody', null);

insert into auth.users (id, email, aud, role)
select tests.uid(name), name || '@demo.invalid', 'authenticated', 'authenticated' from people;
insert into public.profiles (id, first_name, last_name, phone, email, is_demo)
select tests.uid(name), first, last, phone, name || '@demo.invalid', true from people;

-- ---------------------------------------------------------------
-- Schools, years, terms, settings
-- ---------------------------------------------------------------
insert into public.schools (id, name, short_code, parish, region, school_type, is_demo) values
  (tests.uid('school_a'), 'Demo High School', 'DHS', 'st_andrew', 'Demo Region One', 'secondary', true),
  (tests.uid('school_b'), 'Demo Primary School', 'DPS', 'st_ann', 'Demo Region Three', 'primary', true);
insert into public.school_settings (school_id) values (tests.uid('school_a')), (tests.uid('school_b'));

insert into public.academic_years (id, school_id, label, starts_on, ends_on) values
  (tests.uid('year_a'), tests.uid('school_a'), '2026-2027', '2026-09-01', '2027-07-31'),
  (tests.uid('year_b'), tests.uid('school_b'), '2026-2027', '2026-09-01', '2027-07-31');
insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on) values
  (tests.uid('term_a'), tests.uid('school_a'), tests.uid('year_a'), 1, 'Term 1', '2026-09-01', '2026-12-18'),
  (tests.uid('term_b'), tests.uid('school_b'), tests.uid('year_b'), 1, 'Term 1', '2026-09-01', '2026-12-18');

-- ---------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------
insert into public.memberships (id, user_id, school_id, role, capabilities) values
  (tests.uid('m:admin_a'), tests.uid('admin_a'), tests.uid('school_a'), 'school_admin', '{principal}'),
  (tests.uid('m:teacher_a1'), tests.uid('teacher_a1'), tests.uid('school_a'), 'teacher', '{}'),
  (tests.uid('m:teacher_a2'), tests.uid('teacher_a2'), tests.uid('school_a'), 'teacher', '{}'),
  (tests.uid('m:counsellor_a'), tests.uid('counsellor_a'), tests.uid('school_a'), 'teacher', '{counsellor}'),
  (tests.uid('m:behaviour_a'), tests.uid('behaviour_a'), tests.uid('school_a'), 'teacher', '{behaviour_lead}'),
  (tests.uid('m:parent_a1'), tests.uid('parent_a1'), tests.uid('school_a'), 'parent', '{}'),
  (tests.uid('m:parent_a2'), tests.uid('parent_a2'), tests.uid('school_a'), 'parent', '{}'),
  (tests.uid('m:student_a1'), tests.uid('student_a1'), tests.uid('school_a'), 'student', '{}'),
  (tests.uid('m:student_a2'), tests.uid('student_a2'), tests.uid('school_a'), 'student', '{}'),
  (tests.uid('m:admin_b'), tests.uid('admin_b'), tests.uid('school_b'), 'school_admin', '{principal}'),
  (tests.uid('m:teacher_b'), tests.uid('teacher_b'), tests.uid('school_b'), 'teacher', '{}'),
  (tests.uid('m:parent_b'), tests.uid('parent_b'), tests.uid('school_b'), 'parent', '{}'),
  (tests.uid('m:ministry_nat'), tests.uid('ministry_nat'), null, 'ministry_viewer', '{}'),
  (tests.uid('m:ministry_stann'), tests.uid('ministry_stann'), null, 'ministry_viewer', '{}');
-- Checkpoint 4 (27 December 2026): the Bus Driver role is removed. The two
-- former drivers keep their accounts, with their driver memberships ended,
-- so the tests can check that a former driver gets nothing.
insert into public.memberships (id, user_id, school_id, role, capabilities, active, deleted_at) values
  (tests.uid('m:driver_a'), tests.uid('driver_a'), tests.uid('school_a'), 'driver', '{}', false, now()),
  (tests.uid('m:driver_a2'), tests.uid('driver_a2'), tests.uid('school_a'), 'driver', '{}', false, now());
insert into public.ministry_scopes (membership_id, scope_level, parish) values
  (tests.uid('m:ministry_nat'), 'national', null),
  (tests.uid('m:ministry_stann'), 'parish', 'st_ann');
-- The Ministry role is switched off on the server (step 4). The older
-- tests check how it works when switched on, so the fixture switches it on
-- inside each test's transaction (rolled back); test 23 switches it off
-- again and checks that it gets nothing. The driver role is removed
-- (Checkpoint 4) and stays off.
update private.role_switches set enabled = true where role = 'ministry_viewer';

-- ---------------------------------------------------------------
-- Classes, subjects, who teaches what
-- ---------------------------------------------------------------
insert into public.classes (id, school_id, academic_year_id, name, grade_level, form_teacher_id) values
  (tests.uid('class_7a'), tests.uid('school_a'), tests.uid('year_a'), '7A', 7, tests.uid('m:teacher_a1')),
  (tests.uid('class_8b'), tests.uid('school_a'), tests.uid('year_a'), '8B', 8, tests.uid('m:teacher_a2')),
  (tests.uid('class_4b'), tests.uid('school_b'), tests.uid('year_b'), '4B', 4, tests.uid('m:teacher_b'));
insert into public.subjects (id, school_id, name, code, exam_track) values
  (tests.uid('subj_math_a'), tests.uid('school_a'), 'Mathematics', 'MATH', 'school'),
  (tests.uid('subj_math_b'), tests.uid('school_b'), 'Mathematics', 'MATH', 'pep');
insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id) values
  (tests.uid('cs_7a_math'), tests.uid('school_a'), tests.uid('class_7a'), tests.uid('subj_math_a'), tests.uid('m:teacher_a1')),
  (tests.uid('cs_8b_math'), tests.uid('school_a'), tests.uid('class_8b'), tests.uid('subj_math_a'), tests.uid('m:teacher_a2')),
  (tests.uid('cs_4b_math'), tests.uid('school_b'), tests.uid('class_4b'), tests.uid('subj_math_b'), tests.uid('m:teacher_b'));

-- ---------------------------------------------------------------
-- Students and parents
-- ---------------------------------------------------------------
insert into public.students (id, school_id, student_number, first_name, last_name, class_id, user_id) values
  (tests.uid('student_a1'), tests.uid('school_a'), 'DHS-0001', 'Sasha', 'Parentone', tests.uid('class_7a'), tests.uid('student_a1')),
  (tests.uid('student_a2'), tests.uid('school_a'), 'DHS-0002', 'Sam', 'Parenttwo', tests.uid('class_8b'), tests.uid('student_a2')),
  (tests.uid('student_b1'), tests.uid('school_b'), 'DPS-0001', 'Bree', 'Parentb', tests.uid('class_4b'), null);
-- (Bree has no login: primary school children never sign in.)
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select tests.uid('pupil_a' || g), tests.uid('school_a'), 'DHS-01' || lpad(g::text, 2, '0'), 'Pupil', 'Demo' || g, tests.uid('class_7a')
  from generate_series(1, 12) g;
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select tests.uid('pupil_b' || g), tests.uid('school_b'), 'DPS-01' || lpad(g::text, 2, '0'), 'Pupil', 'Demob' || g, tests.uid('class_4b')
  from generate_series(1, 3) g;

insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact) values
  (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), 'mother', true, true),
  (tests.uid('school_a'), tests.uid('student_a2'), tests.uid('parent_a2'), 'father', true, true),
  (tests.uid('school_b'), tests.uid('student_b1'), tests.uid('parent_b'), 'guardian', true, true);

-- ---------------------------------------------------------------
-- Assessments and marks
-- ---------------------------------------------------------------
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by) values
  (tests.uid('assess_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Fractions test', 'test', 50, tests.uid('teacher_a1')),
  (tests.uid('assess_8b'), tests.uid('school_a'), tests.uid('cs_8b_math'), tests.uid('term_a'), 'Algebra test', 'test', 50, tests.uid('teacher_a2')),
  (tests.uid('assess_4b'), tests.uid('school_b'), tests.uid('cs_4b_math'), tests.uid('term_b'), 'Number test', 'test', 20, tests.uid('teacher_b'));
-- The fixture's assessments are released, so students and parents can see them
-- (test 12 covers marks before release).
update public.assessments set released_at = now(), released_by = created_by;
insert into public.marks (id, school_id, assessment_id, student_id, score, updated_by) values
  (tests.uid('mark_a1'), tests.uid('school_a'), tests.uid('assess_7a'), tests.uid('student_a1'), 40, tests.uid('teacher_a1')),
  (tests.uid('mark_a2'), tests.uid('school_a'), tests.uid('assess_8b'), tests.uid('student_a2'), 30, tests.uid('teacher_a2')),
  (tests.uid('mark_b1'), tests.uid('school_b'), tests.uid('assess_4b'), tests.uid('student_b1'), 15, tests.uid('teacher_b'));

-- ---------------------------------------------------------------
-- Past attendance (for summaries and the Ministry view)
-- 7A: 13 pupils, 8B: 1 pupil, 4B: 4 pupils, on 30 Nov 2026.
-- ---------------------------------------------------------------
insert into public.attendance_registers (id, school_id, class_id, register_date, taken_by) values
  (tests.uid('reg_7a_past'), tests.uid('school_a'), tests.uid('class_7a'), '2026-11-30', tests.uid('teacher_a1')),
  (tests.uid('reg_8b_past'), tests.uid('school_a'), tests.uid('class_8b'), '2026-11-30', tests.uid('teacher_a2')),
  (tests.uid('reg_4b_past'), tests.uid('school_b'), tests.uid('class_4b'), '2026-11-30', tests.uid('teacher_b'));
insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
select s.school_id,
       case s.class_id when tests.uid('class_7a') then tests.uid('reg_7a_past')
                       when tests.uid('class_8b') then tests.uid('reg_8b_past') else tests.uid('reg_4b_past') end,
       s.id,
       case when s.id = tests.uid('student_a1') then 'absent' else 'present' end::public.attendance_status,
       tests.uid('teacher_a1')
  from public.students s where s.school_id in (tests.uid('school_a'), tests.uid('school_b'));

-- ---------------------------------------------------------------
-- Bus: route A1 (Bus 1; riders student_a1 and pupil_a1),
--      route A2 (Bus 2; rider pupil_a2)
-- Both routes are "ready to drive" (v10 R1-R8, with R5 now asking for a
-- GPS tracker on the bus, Checkpoint 4): school A has an
-- invented pin at Half Way Tree, each route ends at the school gate, and
-- route A1 (Portmore, St. Catherine, to a St. Andrew school) is an
-- approved cross-parish route.
-- ---------------------------------------------------------------
insert into public.school_locations (school_id, lat, lng, label, is_demo_pin) values
  (tests.uid('school_a'), 18.012700, -76.796900, 'Test pin - Half Way Tree', true),
  (tests.uid('school_b'), 18.430000, -77.200000, 'Test pin - St. Ann', true);
insert into public.buses (id, school_id, name, plate_number, capacity) values
  (tests.uid('bus_a1'), tests.uid('school_a'), 'Bus 1', 'TEST A1', 30),
  (tests.uid('bus_a2'), tests.uid('school_a'), 'Bus 2', 'TEST A2', 30);
insert into public.bus_routes (id, school_id, bus_id, name, direction) values
  (tests.uid('route_a1'), tests.uid('school_a'), tests.uid('bus_a1'), 'Portmore morning', 'to_school'),
  (tests.uid('route_a2'), tests.uid('school_a'), tests.uid('bus_a2'), 'Constant Spring morning', 'to_school');
insert into public.route_stops (id, school_id, route_id, seq, name, lat, lng) values
  (tests.uid('stop_a1_1'), tests.uid('school_a'), tests.uid('route_a1'), 1, 'Demo Stop One', 17.960000, -76.880000),
  (tests.uid('stop_a1_2'), tests.uid('school_a'), tests.uid('route_a1'), 2, 'Demo Stop Two', 17.990000, -76.800000),
  (tests.uid('stop_a2_1'), tests.uid('school_a'), tests.uid('route_a2'), 1, 'Demo Stop Three', 18.050000, -76.790000),
  (tests.uid('stop_a1_gate'), tests.uid('school_a'), tests.uid('route_a1'), 3, 'School gate', 18.012700, -76.796900),
  (tests.uid('stop_a2_gate'), tests.uid('school_a'), tests.uid('route_a2'), 2, 'School gate', 18.012700, -76.796900);
update public.bus_routes set cross_parish = true, cross_parish_approved_by = tests.uid('admin_a'), cross_parish_approved_at = now()
 where id = tests.uid('route_a1');
-- One GPS tracker per bus. The secrets are throwaway test values (64 hex
-- characters); only their SHA-256 is stored, as in real use.
insert into public.bus_trackers (id, school_id, bus_id, label, secret_hash, created_by) values
  (tests.uid('tracker_a1'), tests.uid('school_a'), tests.uid('bus_a1'), 'Test tracker 1', extensions.digest(repeat('a1', 32), 'sha256'), tests.uid('admin_a')),
  (tests.uid('tracker_a2'), tests.uid('school_a'), tests.uid('bus_a2'), 'Test tracker 2', extensions.digest(repeat('a2', 32), 'sha256'), tests.uid('admin_a'));
insert into public.route_riders (school_id, route_id, student_id, stop_id) values
  (tests.uid('school_a'), tests.uid('route_a1'), tests.uid('student_a1'), tests.uid('stop_a1_1')),
  (tests.uid('school_a'), tests.uid('route_a1'), tests.uid('pupil_a1'), tests.uid('stop_a1_2')),
  (tests.uid('school_a'), tests.uid('route_a2'), tests.uid('pupil_a2'), tests.uid('stop_a2_1'));

-- ---------------------------------------------------------------
-- Notices, incidents, privacy notice
-- ---------------------------------------------------------------
insert into public.notices (id, school_id, title, body, audience, class_id, created_by) values
  (tests.uid('notice_parents_a'), tests.uid('school_a'), 'PTA meeting', 'Thursday 5 pm.', 'parents', null, tests.uid('admin_a')),
  (tests.uid('notice_staff_a'), tests.uid('school_a'), 'Staff meeting', 'Friday 2 pm.', 'staff', null, tests.uid('admin_a')),
  (tests.uid('notice_7a'), tests.uid('school_a'), '7A trip', 'Bring lunch.', 'class', tests.uid('class_7a'), tests.uid('teacher_a1')),
  (tests.uid('notice_b'), tests.uid('school_b'), 'Sports day', 'Wear house colours.', 'everyone', null, tests.uid('admin_b'));

insert into public.incidents (id, school_id, student_id, reported_by, occurred_at, category, description,
                              share_with_parent, parent_summary) values
  (tests.uid('incident_private'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('teacher_a1'), now() - interval '1 day',
   'Behaviour', 'FULL REPORT: private staff detail', false, null),
  (tests.uid('incident_shared'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('teacher_a1'), now() - interval '2 days',
   'Lateness', 'FULL REPORT: late three times', true, 'Late three times this week.');

insert into public.privacy_notices (id, school_id, version, body_md, published_at) values
  (tests.uid('notice_privacy_v1'), null, '1.0', 'DEMO privacy notice text (draft for attorney review).', now() - interval '1 day');

-- ---------------------------------------------------------------
-- Helpers for tests
-- ---------------------------------------------------------------
-- Counts the rows the CURRENT role can see in every public table that
-- has a school_id column (optionally only rows of one school).
-- -1 means "permission denied" (no access at all).
create function tests.count_visible(p_who text, p_school uuid default null) returns void language plpgsql
as $$
declare t record; n int;
begin
  for t in
    select c.relname from pg_catalog.pg_class c
      join pg_catalog.pg_namespace ns on ns.oid = c.relnamespace
     where ns.nspname = 'public' and c.relkind = 'r'
       and exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = c.oid and a.attname = 'school_id' and not a.attisdropped)
  loop
    begin
      if p_school is null then
        execute format('select count(*) from public.%I', t.relname) into n;
      else
        execute format('select count(*) from public.%I where school_id = $1', t.relname) into n using p_school;
      end if;
    exception when insufficient_privilege then
      n := -1;
    end;
    insert into tests.findings values (p_who, t.relname, n);
  end loop;
end;
$$;
grant execute on function tests.count_visible(text, uuid) to anon, authenticated;

-- psql shortcuts used by the tests:
--   :login('parent_a1');   sign in as that person (MFA level aal2)
--   :login('admin_a', 'aal1');  sign in WITHOUT MFA
--   :anon                   become a signed-out visitor
--   :postgres               back to the database owner (set-up steps)
\set login 'reset role; select tests.login'
\set anon 'reset role; select tests.as_anon();'
\set postgres 'reset role;'
-- Since step 3 the browser roles cannot read the detail tables (marks,
-- attendance_marks, incidents) directly; open_student_record and the list
-- functions read them as scholarhelm_record_reader, with the same row
-- rules and the same signed-in person. These two switch to that role and
-- back, to test the row rules themselves.
\set reader 'select set_config(''role'', ''scholarhelm_record_reader'', true);'
\set unreader 'select set_config(''role'', ''authenticated'', true);'
