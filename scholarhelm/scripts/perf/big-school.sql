-- ScholarHelm JA - a LARGE FAKE school for timing the database (loopholes
-- round, 15 December 2026). Local stack only: scripts/perf/run.sh loads it,
-- times every list, record and home function, and removes it again.
--
-- 1 school, 50 classes (grades 7 to 11, 10 each), 1,500 students, 60
-- teachers, 1 admin, 1,500 parents, 8 subjects per class with 4
-- assessments each (1,600 assessments, 48,000 marks), a full term of
-- daily registers (75 school days: 3,750 registers, 112,500 marks),
-- 2,000 timetable slots, 400 homework items, 300 incidents, 3,000 merits.
-- Every name is made up ("Perf Pupil 0001"). Fixed ids from md5('perf:...').
\set ON_ERROR_STOP on
begin;
create or replace function pg_temp.pid(p text) returns uuid language sql immutable as $$ select md5('perf:' || p)::uuid $$;

insert into auth.users (id, email, aud, role)
select pg_temp.pid(k), k || '@perf.invalid', 'authenticated', 'authenticated'
  from (select 'admin' k union all select 'teacher' || g from generate_series(1, 60) g
        union all select 'parent' || g from generate_series(1, 1500) g) x;
insert into public.profiles (id, first_name, last_name, email, is_demo)
select pg_temp.pid(k), 'Perf', initcap(k), k || '@perf.invalid', true
  from (select 'admin' k union all select 'teacher' || g from generate_series(1, 60) g
        union all select 'parent' || g from generate_series(1, 1500) g) x;

insert into public.schools (id, name, short_code, parish, region, school_type, is_demo)
values (pg_temp.pid('school'), 'Perf High School (FAKE)', 'PHS', 'st_catherine', 'Demo Region Two', 'secondary', true);
insert into public.school_settings (school_id) values (pg_temp.pid('school'));
insert into public.academic_years (id, school_id, label, starts_on, ends_on)
values (pg_temp.pid('year'), pg_temp.pid('school'), '2026-2027', '2026-09-01', '2027-07-31');
insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on)
values (pg_temp.pid('term'), pg_temp.pid('school'), pg_temp.pid('year'), 1, 'Term 1', '2026-09-01', '2026-12-18');

insert into public.memberships (id, user_id, school_id, role, capabilities)
values (pg_temp.pid('m:admin'), pg_temp.pid('admin'), pg_temp.pid('school'), 'school_admin', '{principal}');
insert into public.memberships (id, user_id, school_id, role, capabilities)
select pg_temp.pid('m:teacher' || g), pg_temp.pid('teacher' || g), pg_temp.pid('school'), 'teacher', '{}'
  from generate_series(1, 60) g;

-- 50 classes; class c's form teacher is teacher c.
insert into public.classes (id, school_id, academic_year_id, name, grade_level, form_teacher_id)
select pg_temp.pid('class' || c), pg_temp.pid('school'), pg_temp.pid('year'),
       (7 + (c - 1) / 10)::text || chr(65 + (c - 1) % 10), 7 + (c - 1) / 10, pg_temp.pid('m:teacher' || c)
  from generate_series(1, 50) c;
insert into public.subjects (id, school_id, name, code, exam_track)
select pg_temp.pid('subj' || s), pg_temp.pid('school'), 'Subject ' || s, 'S' || s, 'school' from generate_series(1, 8) s;
-- Subject s of class c is taught by teacher ((c + s * 7) % 60) + 1.
insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id)
select pg_temp.pid('cs' || c || ':' || s), pg_temp.pid('school'), pg_temp.pid('class' || c), pg_temp.pid('subj' || s),
       pg_temp.pid('m:teacher' || ((c + s * 7) % 60 + 1))
  from generate_series(1, 50) c, generate_series(1, 8) s;
insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at)
select pg_temp.pid('school'), pg_temp.pid('cs' || c || ':' || s), d, time '08:00' + make_interval(mins => 45 * (s - 1)),
       time '08:40' + make_interval(mins => 45 * (s - 1))
  from generate_series(1, 50) c, generate_series(1, 8) s, generate_series(1, 5) d;

-- 1,500 students, 30 a class; parent g has child g.
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select pg_temp.pid('student' || g), pg_temp.pid('school'), 'PHS-' || lpad(g::text, 4, '0'), 'Perf', 'Pupil' || lpad(g::text, 4, '0'),
       pg_temp.pid('class' || ((g - 1) / 30 + 1))
  from generate_series(1, 1500) g;
insert into public.memberships (user_id, school_id, role)
select pg_temp.pid('parent' || g), pg_temp.pid('school'), 'parent' from generate_series(1, 1500) g;
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact)
select pg_temp.pid('school'), pg_temp.pid('student' || g), pg_temp.pid('parent' || g), 'mother', true, true
  from generate_series(1, 1500) g;

-- A term of daily registers (75 school days), about 6% absent and 4% late.
insert into public.attendance_registers (id, school_id, class_id, register_date, session, taken_by)
select pg_temp.pid('reg' || c || ':' || d::date), pg_temp.pid('school'), pg_temp.pid('class' || c), d::date, 'day', pg_temp.pid('teacher' || c)
  from generate_series(1, 50) c,
       (select d from generate_series(date '2026-09-07', date '2026-12-18', interval '1 day') d
         where extract(isodow from d) < 6 limit 75) days;
insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
select pg_temp.pid('school'), r.id, s.id,
       (case when h < 6 then 'absent' when h < 10 then 'late' else 'present' end)::public.attendance_status, r.taken_by
  from public.attendance_registers r
  join public.students s on s.class_id = r.class_id
  cross join lateral (select abs(hashtext(r.id::text || s.id::text)) % 100 as h) x
 where r.school_id = pg_temp.pid('school');

-- 4 assessments per class subject, released, with marks for everyone.
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by, released_at, released_by, created_at)
select pg_temp.pid('as' || c || ':' || s || ':' || a), pg_temp.pid('school'), pg_temp.pid('cs' || c || ':' || s), pg_temp.pid('term'),
       'Test ' || a, 'test', 100, pg_temp.pid('teacher' || ((c + s * 7) % 60 + 1)), now(),
       pg_temp.pid('teacher' || ((c + s * 7) % 60 + 1)), now() - make_interval(days => 20 * a)
  from generate_series(1, 50) c, generate_series(1, 8) s, generate_series(1, 4) a;
insert into public.marks (school_id, assessment_id, student_id, score, updated_by)
select pg_temp.pid('school'), a.id, st.id, 40 + abs(hashtext(a.id::text || st.id::text)) % 60, a.created_by
  from public.assessments a
  join public.class_subjects cs on cs.id = a.class_subject_id
  join public.students st on st.class_id = cs.class_id
 where a.school_id = pg_temp.pid('school');

insert into public.homework (school_id, class_subject_id, title, set_on, due_on, posted_by)
select pg_temp.pid('school'), pg_temp.pid('cs' || c || ':' || s), 'Homework ' || h, date '2026-12-10', date '2026-12-14' + h,
       pg_temp.pid('teacher' || ((c + s * 7) % 60 + 1))
  from generate_series(1, 50) c, generate_series(1, 8) s, generate_series(1, 1) h;
insert into public.incidents (school_id, student_id, reported_by, occurred_at, category, description)
select pg_temp.pid('school'), pg_temp.pid('student' || (g * 5)), pg_temp.pid('teacher' || (g % 60 + 1)),
       now() - make_interval(days => g % 60), 'Late to class', 'Fake incident ' || g
  from generate_series(1, 300) g;
insert into public.merit_points (school_id, student_id, term_id, points, reason, given_by)
select pg_temp.pid('school'), pg_temp.pid('student' || (g % 1500 + 1)), pg_temp.pid('term'), 1, 'big_effort', pg_temp.pid('teacher' || (g % 60 + 1))
  from generate_series(1, 3000) g;
commit;
set client_min_messages = error;
analyze;
