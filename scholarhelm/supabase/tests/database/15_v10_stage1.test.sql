-- Test 15: v10 Stage 1 critical fixes (database side). Owner's v10 master
-- prompt Part 6: A1, A2, A5, A6, B1, R1-R8, D1-D4, D6, F1 and the
-- 10 December addendum (each person only receives their own school's pin).
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- A1. Every record has a database-made UUID; siblings sharing a first
-- initial are two different children, both visible to their parent.
-- =====================================================================
select col_type_is('public', 'students', 'id', 'uuid', 'A1: a student id is a UUID');
select col_default_is('public', 'students', 'id', 'gen_random_uuid()', 'A1: the database makes the id');
:postgres
insert into public.students (school_id, student_number, first_name, last_name, class_id)
values (tests.uid('school_a'), 'DHS-0901', 'Daniel', 'Siblingtest', tests.uid('class_7a')),
       (tests.uid('school_a'), 'DHS-0902', 'Danielle', 'Siblingtest', tests.uid('class_8b'));
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship)
select school_id, id, tests.uid('parent_a2'), 'mother' from public.students where last_name = 'Siblingtest';
select is((select count(distinct id)::int from public.students where last_name = 'Siblingtest'), 2, 'A1: Daniel and Danielle have two different ids');
:login('parent_a2');
select is((select count(*)::int from public.students where last_name = 'Siblingtest'), 2, 'A1: their parent sees both siblings');
select is((select count(*)::int from jsonb_array_elements(public.home_family() -> 'children') c where c ->> 'first_name' in ('Daniel', 'Danielle')),
          2, 'A1: both siblings appear separately on the parent''s home screen');
select is((select count(distinct c ->> 'id')::int from jsonb_array_elements(public.home_family() -> 'children') c), 3,
          'A1: every child on the home screen has its own id');

-- =====================================================================
-- A2. No shared PIN or demo password is kept in the database's own data.
-- =====================================================================
:postgres
select is((select count(*)::int from public.buses where plate_number ~ '\m(1234|2468|1357|1470|9753)\M'), 0,
          'A2: no bus plate in the test data is one of the old demo PINs');

-- =====================================================================
-- A5. School types and grade ranges; student sign-ins only for grades 7-13
-- =====================================================================
select ok(enum_range(null::public.school_type)::text[] @> '{primary,prep,infant,all_age,primary_junior_high,high}',
          'A5: school types primary, prep, infant, all-age, primary-junior-high and high exist');
select is((select grade_from::text || '-' || grade_to from public.schools where id = tests.uid('school_b')), '1-6', 'A5: a primary school teaches grades 1 to 6');
insert into public.schools (id, name, short_code, parish, school_type, is_demo)
values (tests.uid('school_c'), 'Demo Junior High', 'DJH', 'st_andrew', 'primary_junior_high', true);
insert into public.academic_years (id, school_id, label, starts_on, ends_on)
values (tests.uid('year_c'), tests.uid('school_c'), '2026-2027', '2026-09-01', '2027-07-31');
insert into public.classes (id, school_id, academic_year_id, name, grade_level) values
  (tests.uid('class_c5'), tests.uid('school_c'), tests.uid('year_c'), '5A', 5),
  (tests.uid('class_c8'), tests.uid('school_c'), tests.uid('year_c'), '8A', 8);
insert into public.students (id, school_id, student_number, first_name, last_name, class_id) values
  (tests.uid('pupil_c5'), tests.uid('school_c'), 'DJH-0005', 'Five', 'Gradeson', tests.uid('class_c5')),
  (tests.uid('pupil_c8'), tests.uid('school_c'), 'DJH-0008', 'Eight', 'Gradeson', tests.uid('class_c8'));
insert into auth.users (id, email, aud, role) values
  (tests.uid('login_c5'), 'login_c5@demo.invalid', 'authenticated', 'authenticated'),
  (tests.uid('login_c8'), 'login_c8@demo.invalid', 'authenticated', 'authenticated');
insert into public.profiles (id, first_name, last_name, is_demo) values
  (tests.uid('login_c5'), 'Five', 'Gradeson', true), (tests.uid('login_c8'), 'Eight', 'Gradeson', true);
select throws_ok($$update public.students set user_id = tests.uid('login_c5') where id = tests.uid('pupil_c5')$$,
  '23514', null, 'A5: a grade 5 child cannot get a sign-in, not even from the database owner');
select lives_ok($$update public.students set user_id = tests.uid('login_c8') where id = tests.uid('pupil_c8')$$,
  'A5: a grade 8 child at a primary and junior high school can');
select throws_ok($$update public.students set class_id = tests.uid('class_c5') where id = tests.uid('pupil_c8')$$,
  '23514', null, 'A5: a child with a sign-in cannot be moved into grade 5');
select throws_ok($$update public.classes set grade_level = 6 where id = tests.uid('class_c8')$$,
  '23514', null, 'A5: a class with signed-in children cannot become grade 6');
select throws_ok($$update public.schools set grade_to = 6 where id = tests.uid('school_c')$$,
  '23514', null, 'A5: the school''s range cannot drop below the children who sign in');
select throws_ok($$insert into public.classes (school_id, academic_year_id, name, grade_level)
                   values (tests.uid('school_a'), tests.uid('year_a'), '3X', 3)$$,
  '23514', null, 'A5: a high school cannot have a grade 3 class');
insert into public.schools (id, name, short_code, parish, school_type, is_demo)
values (tests.uid('school_d'), 'Demo Hill Primary and Junior High', 'DHPJ', 'st_andrew', 'primary', true);
select is((select count(*)::int from private.directory_problems where school_id = tests.uid('school_d') and kind = 'type'), 1,
  'A5: a school named "High" but typed primary is flagged for the admin');

-- =====================================================================
-- A6. One account per phone; single-use, expiring, rate-limited codes
-- =====================================================================
insert into auth.users (id, email, aud, role) values (tests.uid('phone_dup'), 'phone_dup@demo.invalid', 'authenticated', 'authenticated');
select throws_ok($$insert into public.profiles (id, first_name, last_name, phone) values (tests.uid('phone_dup'), 'Marcia', 'Twice', '+18765550101')$$,
  '23505', null, 'A6: a second account cannot use a phone number that is already taken');

:login('teacher_a1');
select throws_ok($$select public.create_guardian_invite(tests.uid('pupil_a5'), 'mother', '+18765550999')$$, 'PT403', 'not_allowed',
  'A6: a teacher cannot issue a link code');
:login('admin_a');
create temp table inv on commit drop as
  select public.create_guardian_invite(tests.uid('pupil_a5'), 'mother', '+18765550999') as r;
select matches((select r ->> 'code' from inv), '^[A-Z2-9]{5}-[A-Z2-9]{5}$', 'A6: the office gets a 10-character code');
:postgres
select is((select count(*)::int from public.guardian_invites where code_hash like '%' || replace((select r ->> 'code' from inv), '-', '') || '%'), 0,
  'A6: the code itself is not stored, only its fingerprint');
grant select on inv to authenticated;

:login('outsider');
create temp table wrong on commit drop as select public.accept_guardian_invite('AAAAA-AAAAA') as r;
select is((select r ->> 'linked' from wrong), 'false', 'A6: a wrong code links nothing');
select is((select r - 'message' from wrong), '{"linked": false}'::jsonb, 'A6: a wrong code reveals nothing about any child');
select is((select count(*)::int from public.students), 0, 'A6: the outsider still sees no child');
select tests.wait_passes();
select is(public.accept_guardian_invite((select r ->> 'code' from inv)) ->> 'first_name', 'Pupil', 'A6: the right code links the child');
select is((select count(*)::int from public.students), 1, 'A6: the new parent sees that one child');
select is(public.accept_guardian_invite((select r ->> 'code' from inv)), (select r from wrong), 'A6: a used code gives the same answer as a wrong one');
:login('admin_a');
create temp table inv2 on commit drop as select public.create_guardian_invite(tests.uid('pupil_a6'), 'father', '+18765550998') as r;
:postgres
grant select on inv2 to authenticated;
update public.guardian_invites set created_at = now() - interval '10 days', expires_at = now() - interval '1 day'
 where student_id = tests.uid('pupil_a6');
:login('parent_b');
select is(public.accept_guardian_invite((select r ->> 'code' from inv2)), (select r from wrong), 'A6: an expired code gives the same answer as a wrong one');
select tests.wait_passes();
select is(public.accept_guardian_invite('BBBBB-BBBBB') ->> 'linked', 'false', 'A6: try 2');
select tests.wait_passes();
select is(public.accept_guardian_invite('CCCCC-CCCCC') ->> 'linked', 'false', 'A6: try 3');
select tests.wait_passes();
select is(public.accept_guardian_invite('DDDDD-DDDDD') ->> 'linked', 'false', 'A6: try 4');
select tests.wait_passes();
select is(public.accept_guardian_invite('EEEEE-EEEEE') ->> 'linked', 'false', 'A6: try 5');
select tests.wait_passes();
select throws_ok($$select public.accept_guardian_invite('FFFFF-FFFFF')$$, 'PT429', 'rate_limited', 'A6: the sixth try in 15 minutes is refused');

:login('admin_a');
select throws_ok($$select public.unlink_guardian((select id from public.guardian_links where guardian_user_id = tests.uid('outsider')), 'x')$$,
  'PT400', 'invalid_input', 'A6: unlinking needs a reason');
select lives_ok($$select public.unlink_guardian((select id from public.guardian_links where guardian_user_id = tests.uid('outsider')), 'Code given to the wrong person')$$,
  'A6: the admin unlinks with a reason');
:login('outsider');
select is((select count(*)::int from public.students), 0, 'A6: after unlinking the parent sees nothing');
:postgres
select is((select count(*)::int from public.audit_log where note = 'Unlinked: Code given to the wrong person'), 1, 'A6: the unlinking and its reason are logged');

-- =====================================================================
-- B1. RLS on every table; another family's child and another route
-- =====================================================================
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity), 0,
          'B1: Row Level Security is on for every public table');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'v' and not coalesce(c.reloptions @> '{security_invoker=true}', false)), 0,
          'B1: every public view uses the reader''s own read rules');
:login('parent_a1');
select is((select count(*)::int from public.students where id = tests.uid('student_a2')), 0, 'B1: a parent asking for another family''s child gets nothing');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a2')), 0, 'B1: ...nor that child''s marks');
:unreader
:reader
select is((select count(*)::int from public.attendance_summary where student_id = tests.uid('student_a2')), 0, 'B1: ...nor attendance');
:unreader
select is((select count(*)::int from public.fee_balances where student_id = tests.uid('student_a2')), 0, 'B1: ...nor fees');
:login('driver_a');
select is((select count(*)::int from public.bus_routes where id = tests.uid('route_a2')), 0, 'B1: a driver asking for another route gets nothing');
select is((select count(*)::int from public.route_stops where route_id = tests.uid('route_a2')), 0, 'B1: ...nor its stops');
select is((select count(*)::int from public.route_riders where route_id = tests.uid('route_a2')), 0, 'B1: ...nor its riders');
select throws_ok($$select public.route_readiness(tests.uid('route_a2'))$$, 'PT403', 'not_allowed', 'B1: ...nor whether it is ready');

-- =====================================================================
-- R1-R8. Routes, parishes and stops
-- =====================================================================
select col_not_null('public', 'bus_routes', 'school_id', 'R1: every route belongs to a school');
:postgres
select is((select parish::text from public.route_stops where id = tests.uid('stop_a1_1')), 'st_catherine', 'R2: a Portmore stop is found to be in St. Catherine');
insert into public.route_stops (id, school_id, route_id, seq, name, lat, lng, parish)
values (tests.uid('stop_typed'), tests.uid('school_a'), tests.uid('route_a2'), 9, 'Typed parish', 18.0130, -76.7975, 'hanover');
select is((select parish::text from public.route_stops where id = tests.uid('stop_typed')), 'st_andrew', 'R2: a typed parish is replaced by the pin''s parish');
delete from public.route_stops where id = tests.uid('stop_typed');

:login('admin_a');
select is(public.route_readiness(tests.uid('route_a1')) ->> 'status', 'Ready to drive', 'R8: an approved cross-parish route is ready to drive');
select is(public.route_readiness(tests.uid('route_a1')) ->> 'parishes', 'St. Catherine → St. Andrew', 'R3: it shows every parish it serves');
select lives_ok($$select public.set_route_cross_parish(tests.uid('route_a1'), false)$$, 'R3: the admin takes away the cross-parish approval');
select is(public.route_readiness(tests.uid('route_a1')) ->> 'status',
          'Stop ''Demo Stop One'' is in St. Catherine. Mark this route as cross-parish or move the stop.',
          'R8: it now names the failing rule in plain words');
:login('driver_a');
select throws_ok($$select public.start_trip(tests.uid('route_a1'))$$, 'PT400', 'not_ready', 'R8: the driver cannot start a route that is not ready');
:login('admin_a');
select lives_ok($$select public.set_route_cross_parish(tests.uid('route_a1'), true)$$, 'R3: the admin approves it as cross-parish');
select is((select cross_parish_approved_by from public.bus_routes where id = tests.uid('route_a1')), tests.uid('admin_a'), 'R3: the approving admin is recorded');
:login('driver_a');
select is(public.route_readiness(tests.uid('route_a1')) ->> 'ready', 'true', 'R8: the driver sees it is ready again');
select lives_ok($$select public.start_trip(tests.uid('route_a1'))$$, 'R8: and can start it');

:postgres
select throws_ok($$insert into public.route_riders (school_id, route_id, student_id, stop_id)
                   values (tests.uid('school_a'), tests.uid('route_a1'), tests.uid('pupil_a7'), tests.uid('stop_a2_1'))$$,
  '23503', null, 'R4: a child''s stop must be on the child''s route');
select throws_ok($$insert into public.route_riders (school_id, route_id, student_id, stop_id)
                   values (tests.uid('school_a'), tests.uid('route_a1'), tests.uid('student_b1'), tests.uid('stop_a1_1'))$$,
  '23503', null, 'R4: the route must belong to the child''s school');
select throws_ok($$insert into public.route_drivers (school_id, route_id, driver_membership_id) values
                   (tests.uid('school_a'), tests.uid('route_a2'), tests.uid('m:teacher_b'))$$,
  '23514', null, 'R5: a driver from another school cannot be put on this route');
select throws_ok($$insert into public.route_drivers (school_id, route_id, driver_membership_id) values
                   (tests.uid('school_a'), tests.uid('route_a2'), tests.uid('m:teacher_a1'))$$,
  '23514', null, 'R5: only a bus driver can be put on a route');
select throws_ok($$insert into public.route_drivers (school_id, route_id, driver_membership_id, starts_on) values
                   (tests.uid('school_a'), tests.uid('route_a2'), tests.uid('m:driver_a'), '2026-09-01')$$,
  '23P01', null, 'R5: a driver cannot have two overlapping runs');
update public.bus_routes set run_starts = '06:30', run_ends = '07:30' where id = tests.uid('route_a1');
update public.bus_routes set run_starts = '14:30', run_ends = '15:30' where id = tests.uid('route_a2');
select lives_ok($$insert into public.route_drivers (school_id, route_id, driver_membership_id, starts_on) values
                   (tests.uid('school_a'), tests.uid('route_a2'), tests.uid('m:driver_a'), '2026-09-01')$$,
  'R5: a morning run and an afternoon run do not overlap');
select throws_ok($$update public.bus_routes set run_starts = '07:00', run_ends = '08:00' where id = tests.uid('route_a2')$$,
  '23P01', null, 'R5: moving a run so the driver''s runs overlap is refused');

update public.route_stops set lat = 18.050000, lng = -76.790000 where id = tests.uid('stop_a2_gate');
:login('admin_a');
select matches(public.route_readiness(tests.uid('route_a2')) ->> 'status',
               '^The route ends [0-9.]+ km from the school\. Its last stop must be within 300 m of the school pin\.$',
               'R7: a route that ends far from the school is not ready');
:postgres
delete from public.school_locations where school_id = tests.uid('school_a');
:login('admin_a');
select is(public.route_readiness(tests.uid('route_a2')) ->> 'status', 'Demo High School has no map pin. Add the school''s pin first.',
          'R6: a school with a route needs a map pin');
select is(jsonb_array_length(public.school_route_readiness(tests.uid('school_a'))), 2, 'R8: the admin sees every route''s status');
:login('teacher_a1');
select throws_ok($$select public.school_route_readiness(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'R8: a teacher cannot');
:login('admin_a');
select lives_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0127, -76.7969, 'Test pin')$$, 'R6: the admin sets the pin again');
:postgres
update public.schools set parish = 'kingston' where id = tests.uid('school_a');
select is((select count(*)::int from private.directory_problems where school_id = tests.uid('school_a') and kind = 'parish'), 1,
  'Directory: a pin outside the school''s listed parish is flagged, not moved');
update public.schools set parish = 'st_andrew' where id = tests.uid('school_a');

-- =====================================================================
-- D1/D2. Timetable clashes; teachers belong to one school
-- =====================================================================
insert into public.subjects (id, school_id, name, code) values (tests.uid('subj_sci_a'), tests.uid('school_a'), 'Science', 'SCI');
insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id)
values (tests.uid('cs_8b_sci'), tests.uid('school_a'), tests.uid('class_8b'), tests.uid('subj_sci_a'), tests.uid('m:teacher_a1'));
insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
values (tests.uid('school_a'), tests.uid('cs_7a_math'), 1, '08:00', '08:45', 'Room 7');
select throws_ok($$insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
                   values (tests.uid('school_a'), tests.uid('cs_8b_sci'), 1, '08:30', '09:15', 'Lab')$$,
  '23P01', null, 'D1: a teacher cannot teach two classes at the same time');
select throws_ok($$insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
                   values (tests.uid('school_a'), tests.uid('cs_8b_math'), 1, '08:00', '08:45', 'room 7')$$,
  '23P01', null, 'D1: two classes cannot use the same room at the same time');
select lives_ok($$insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
                   values (tests.uid('school_a'), tests.uid('cs_8b_sci'), 1, '08:45', '09:30', 'Lab')$$,
  'D1: back-to-back periods are fine');
insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
values (tests.uid('school_a'), tests.uid('cs_8b_math'), 1, '08:00', '08:45', 'Room 8');
select throws_ok($$update public.class_subjects set teacher_id = tests.uid('m:teacher_a1') where id = tests.uid('cs_8b_math')$$,
  '23P01', null, 'D1: giving a teacher a class at a time they already teach is refused');
select is((select count(*)::int from public.timetable_slots a join public.timetable_slots b
             on a.id < b.id and a.weekday = b.weekday and a.period_range && b.period_range
            and (a.teacher_id = b.teacher_id or a.class_id = b.class_id or (a.school_id = b.school_id and lower(a.room) = lower(b.room)))), 0,
          'D1: there are no clashes anywhere in the timetable');
select throws_ok($$insert into public.class_subjects (school_id, class_id, subject_id, teacher_id)
                   values (tests.uid('school_a'), tests.uid('class_7a'), tests.uid('subj_sci_a'), tests.uid('m:teacher_b'))$$,
  '23503', null, 'D2: a teacher from another school cannot teach here');
:login('teacher_b');
select is((select count(*)::int from public.timetable_slots where school_id = tests.uid('school_a')), 0, 'D2: a teacher sees no other school''s timetable');

-- =====================================================================
-- D3. Attendance % from the register: days present (late counts) / school days
-- =====================================================================
:postgres
insert into public.attendance_registers (id, school_id, class_id, register_date, taken_by) values
  (tests.uid('reg_d3_1'), tests.uid('school_a'), tests.uid('class_7a'), '2026-12-01', tests.uid('teacher_a1')),
  (tests.uid('reg_d3_2'), tests.uid('school_a'), tests.uid('class_7a'), '2026-12-02', tests.uid('teacher_a1')),
  (tests.uid('reg_d3_3'), tests.uid('school_a'), tests.uid('class_7a'), '2026-12-03', tests.uid('teacher_a1'));
insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, updated_by) values
  (tests.uid('school_a'), tests.uid('reg_d3_1'), tests.uid('student_a1'), 'late', 10, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('reg_d3_2'), tests.uid('student_a1'), 'present', null, tests.uid('teacher_a1')),
  (tests.uid('school_a'), tests.uid('reg_d3_3'), tests.uid('student_a1'), 'excused', null, tests.uid('teacher_a1'));
:login('parent_a1');
:reader
select is((select school_days::text || '/' || days_present || '/' || days_late || '/' || days_absent || '/' || days_excused
             from public.attendance_summary where student_id = tests.uid('student_a1') and term_id = tests.uid('term_a')),
          '3/2/1/1/1', 'D3: 3 school days, 2 present (1 of them late), 1 absent, 1 excused');
:unreader
:reader
select is((select attendance_percent from public.attendance_summary where student_id = tests.uid('student_a1') and term_id = tests.uid('term_a')),
          66.7::numeric, 'D3: attendance is 66.7 %, worked out from the register');
:unreader
:reader
select is((public.home_family() -> 'children' -> 0 ->> 'attendance_rate')::numeric,
          (select attendance_percent from public.attendance_summary where student_id = tests.uid('student_a1') and term_id = tests.uid('term_a')),
          'D3: the home screen shows the same number');
:unreader

-- =====================================================================
-- D4. Real dates; warnings for weekends, public holidays and holidays
-- =====================================================================
:postgres
select ok((select count(*) > 0 and bool_and(not confirmed) from public.public_holidays), 'D4: public holidays are listed, marked as not yet confirmed');
insert into public.calendar_events (school_id, title, starts_at, ends_at, all_day, created_by) values
  (tests.uid('school_a'), 'Carol service', '2026-12-25 09:00-05', '2026-12-25 11:00-05', false, tests.uid('admin_a')),
  (tests.uid('school_a'), 'Fun day', '2026-12-12 09:00-05', '2026-12-12 12:00-05', false, tests.uid('admin_a')),
  (tests.uid('school_a'), 'Staff training', '2026-12-22 09:00-05', '2026-12-22 12:00-05', false, tests.uid('admin_a')),
  (tests.uid('school_a'), 'Prize giving', '2026-12-17 09:00-05', '2026-12-17 12:00-05', false, tests.uid('admin_a'));
:login('admin_a');
select is(jsonb_array_length(public.calendar_warnings(tests.uid('school_a'))), 3, 'D4: three events need a second look; a term-time Thursday does not');
select is(public.calendar_warnings(tests.uid('school_a')) -> 0 ->> 'warning', '''Fun day'' is on Saturday 12 December 2026, a weekend.',
          'D4: the weekend warning, with the date written day month year');
select is(public.calendar_warnings(tests.uid('school_a')) -> 1 ->> 'warning',
          '''Staff training'' is on Tuesday 22 December 2026, in the school holidays (between terms).', 'D4: the holiday-week warning');
select is(public.calendar_warnings(tests.uid('school_a')) -> 2 ->> 'warning',
          '''Carol service'' is on Friday 25 December 2026, Christmas Day (a public holiday).', 'D4: the public holiday warning');
:login('parent_a1');
select throws_ok($$select public.calendar_warnings(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'D4: only the admin sees the warnings');

-- =====================================================================
-- D6. Marks 0-100 %; families see marks only after release; release logged
-- =====================================================================
:postgres
select throws_ok($$update public.marks set score = 51 where id = tests.uid('mark_a1')$$, '23514', null,
  'D6: a mark above the maximum (51 out of 50) is refused, even by the database owner');
select throws_ok($$update public.marks set score = -1 where id = tests.uid('mark_a1')$$, '23514', null, 'D6: a mark below 0 is refused');
update public.assessments set released_at = null, released_by = null where id = tests.uid('assess_7a');
:login('parent_a1');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a1')), 0, 'D6: before release the parent sees no mark');
:unreader
:login('teacher_a1');
select lives_ok($$select public.release_marks(tests.uid('assess_7a'))$$, 'D6: the teacher releases the marks');
:login('parent_a1');
:reader
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a1')), 1, 'D6: after release the parent sees it');
:unreader
:postgres
select is((select count(*)::int from public.audit_log where table_name = 'assessments' and row_id = tests.uid('assess_7a')::text
             and note = 'Released marks to students and parents'), 1, 'D6: the release is logged');

-- =====================================================================
-- F1. Fees: sequential receipts per school; balance to the cent
-- =====================================================================
insert into public.fee_items (id, school_id, academic_year_id, name, amount_jmd, due_on) values
  (tests.uid('fee_aux'), tests.uid('school_a'), tests.uid('year_a'), 'School fee', 12345.67, '2027-01-15'),
  (tests.uid('fee_trip'), tests.uid('school_a'), tests.uid('year_a'), 'Trip', 1000.10, '2027-02-05');
insert into public.fee_charges (school_id, student_id, fee_item_id, amount_jmd, due_on, created_by) values
  (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('fee_aux'), 12345.67, '2027-01-15', tests.uid('admin_a')),
  (tests.uid('school_a'), tests.uid('student_a1'), tests.uid('fee_trip'), 1000.10, '2027-02-05', tests.uid('admin_a'));
:login('admin_a');
select lives_ok($$select public.record_payment(tests.uid('student_a1'), 5000.01, 'cash', null, (now() at time zone 'America/Jamaica')::date)$$,
  'F1: the office records a payment without typing a receipt number');
select lives_ok($$select public.record_payment(tests.uid('student_a1'), 1000.50, 'bank_transfer', '', (now() at time zone 'America/Jamaica')::date)$$,
  'F1: and another');
select lives_ok($$select public.record_payment(tests.uid('student_a1'), 100.00, 'cash', 'BOOK-17', (now() at time zone 'America/Jamaica')::date)$$,
  'F1: a number from the paper receipt book is still accepted');
select is((select string_agg(receipt_number || '#' || receipt_seq, ', ' order by receipt_seq) from public.payments where school_id = tests.uid('school_a')),
          'DHS-000001#1, DHS-000002#2, BOOK-17#3', 'F1: receipts are numbered in order within the school');
select lives_ok($$select public.void_payment((select id from public.payments where receipt_number = 'BOOK-17'), 'Entered twice')$$,
  'F1: the admin voids a payment');
select is((select balance_jmd from public.fee_balances where student_id = tests.uid('student_a1')), 7345.26::numeric(12,2),
          'F1: balance to the cent: 13,345.77 due - 6,000.51 paid = 7,345.26 (the voided payment does not count)');
:login('admin_b');
select lives_ok($$select public.record_payment(tests.uid('student_b1'), 250, 'cash', null, (now() at time zone 'America/Jamaica')::date)$$,
  'F1: another school records its first payment');
select is((select receipt_number from public.payments where school_id = tests.uid('school_b')), 'DPS-000001', 'F1: each school has its own sequence');
:login('parent_a1');
select is((select count(*)::int from public.fee_balances), 1, 'F1: a parent sees only their own child''s balance');
select is((select charged_jmd::text || ' ' || paid_jmd || ' ' || balance_jmd from public.fee_balances),
          '13345.77 6000.51 7345.26', 'F1: the parent sees the same figures as the office');
:login('teacher_a1');
select is((select count(*)::int from public.fee_balances), 0, 'F1: a teacher sees no fees');
:login('parent_b');
select is((select count(*)::int from public.fee_balances where school_id = tests.uid('school_a')), 0, 'F1: nobody sees another school''s fees');
:login('admin_b');
select throws_ok($$select public.record_payment(tests.uid('student_b1'), 100, 'online', null, (now() at time zone 'America/Jamaica')::date)$$,
  'PT403', 'feature_off', 'F1: no online (card) payments in the app');

-- =====================================================================
-- Addendum. A person only ever receives their own school's map pin.
-- =====================================================================
:login('parent_a1');
select is((select string_agg(school_name, ', ') from public.my_school_pins()), 'Demo High School', 'Map: a parent gets only their child''s school');
select is((select count(*)::int from public.school_locations where school_id = tests.uid('school_b')), 0, 'Map: and cannot read another school''s pin');
:login('parent_b');
select is((select string_agg(school_name, ', ') from public.my_school_pins()), 'Demo Primary School', 'Map: a parent at the other school gets only that school');
:login('student_a1');
select is((select count(*)::int from public.my_school_pins()), 1, 'Map: a high school student gets their own school only');
:login('teacher_b');
select is((select string_agg(school_name, ', ') from public.my_school_pins()), 'Demo Primary School', 'Map: a teacher gets their own school only');
:login('driver_a');
select is((select string_agg(school_name, ', ') from public.my_school_pins()), 'Demo High School', 'Map: a driver gets their own school only');
:login('ministry_nat');
select is((select count(*)::int from public.my_school_pins()), 0, 'Map: a Ministry viewer gets no school pins');
:login('outsider');
select is((select count(*)::int from public.my_school_pins()), 0, 'Map: someone with no school gets none');
:postgres
insert into public.memberships (user_id, school_id, role) values (tests.uid('parent_a1'), tests.uid('school_b'), 'parent');
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship)
values (tests.uid('school_b'), tests.uid('pupil_b1'), tests.uid('parent_a1'), 'mother');
:login('parent_a1');
select is((select string_agg(school_name, ', ' order by school_name) from public.my_school_pins()), 'Demo High School, Demo Primary School',
          'Map: siblings at two schools: the parent gets exactly those two schools');

select * from finish();
rollback;
