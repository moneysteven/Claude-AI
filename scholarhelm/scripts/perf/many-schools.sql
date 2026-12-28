-- ScholarHelm JA - MANY FAKE schools for the scale audit (28 December
-- 2026). Local stack only. Loaded by scripts/perf/scale-audit.sh into a
-- separate local database, next to the large fake school in
-- big-school.sql, so the timings show what happens when one school's
-- reads have to find their rows among many other schools' rows.
--
-- 49 schools, each with: 1 admin, 30 teachers, 33 classes, 990 students,
-- 990 parents (one child each), 8 subjects per class, 2 assessments per
-- class subject with marks for everyone, 40 school days of registers,
-- 40 notices, 5 notifications per parent.
-- About 48,500 students, 1.9 million register marks, 500,000 marks.
-- Every name is made up ("Load Test Student 00042"). Fixed ids from
-- md5('load:...'). Takes a few minutes.
\set ON_ERROR_STOP on
begin;
create or replace function pg_temp.lid(p text) returns uuid language sql immutable as $$ select md5('load:' || p)::uuid $$;

create temp table ls on commit drop as select s from generate_series(1, 49) s;

insert into auth.users (id, email, aud, role)
select pg_temp.lid(k), replace(k, ':', '.') || '@load.invalid', 'authenticated', 'authenticated'
  from (select 's' || s || ':admin' k from ls
        union all select 's' || s || ':teacher' || g from ls, generate_series(1, 30) g
        union all select 's' || s || ':parent' || g from ls, generate_series(1, 990) g) x;
insert into public.profiles (id, first_name, last_name, email, is_demo)
select pg_temp.lid(k), 'Load Test', initcap(split_part(k, ':', 2)), replace(k, ':', '.') || '@load.invalid', true
  from (select 's' || s || ':admin' k from ls
        union all select 's' || s || ':teacher' || g from ls, generate_series(1, 30) g
        union all select 's' || s || ':parent' || g from ls, generate_series(1, 990) g) x;

insert into public.schools (id, name, short_code, parish, region, school_type, is_demo)
select pg_temp.lid('school' || s), 'Load Test School ' || lpad(s::text, 2, '0') || ' (FAKE)', 'LT' || lpad(s::text, 2, '0'),
       (enum_range(null::public.parish))[1 + s % 14], 'Demo Region', 'secondary', true
  from ls;
insert into public.school_settings (school_id) select pg_temp.lid('school' || s) from ls;
insert into public.academic_years (id, school_id, label, starts_on, ends_on)
select pg_temp.lid('year' || s), pg_temp.lid('school' || s), '2026-2027', '2026-09-01', '2027-07-31' from ls;
insert into public.terms (id, school_id, academic_year_id, term_no, name, starts_on, ends_on)
select pg_temp.lid('term' || s), pg_temp.lid('school' || s), pg_temp.lid('year' || s), 1, 'Term 1', '2026-09-01', '2026-12-18' from ls;

insert into public.memberships (id, user_id, school_id, role, capabilities)
select pg_temp.lid('s' || s || ':m:admin'), pg_temp.lid('s' || s || ':admin'), pg_temp.lid('school' || s), 'school_admin', '{principal}' from ls;
insert into public.memberships (id, user_id, school_id, role, capabilities)
select pg_temp.lid('s' || s || ':m:teacher' || g), pg_temp.lid('s' || s || ':teacher' || g), pg_temp.lid('school' || s), 'teacher', '{}'
  from ls, generate_series(1, 30) g;

insert into public.classes (id, school_id, academic_year_id, name, grade_level, form_teacher_id)
select pg_temp.lid('s' || s || ':class' || c), pg_temp.lid('school' || s), pg_temp.lid('year' || s),
       (7 + (c - 1) / 7)::text || chr(65 + (c - 1) % 7), least(7 + (c - 1) / 7, 11), pg_temp.lid('s' || s || ':m:teacher' || ((c - 1) % 30 + 1))
  from ls, generate_series(1, 33) c;
insert into public.subjects (id, school_id, name, code, exam_track)
select pg_temp.lid('s' || s || ':subj' || j), pg_temp.lid('school' || s), 'Subject ' || j, 'S' || j, 'school' from ls, generate_series(1, 8) j;
insert into public.class_subjects (id, school_id, class_id, subject_id, teacher_id)
select pg_temp.lid('s' || s || ':cs' || c || ':' || j), pg_temp.lid('school' || s), pg_temp.lid('s' || s || ':class' || c),
       pg_temp.lid('s' || s || ':subj' || j), pg_temp.lid('s' || s || ':m:teacher' || ((c + j * 7) % 30 + 1))
  from ls, generate_series(1, 33) c, generate_series(1, 8) j;

insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select pg_temp.lid('s' || s || ':student' || g), pg_temp.lid('school' || s), 'LT' || s || '-' || lpad(g::text, 5, '0'),
       'Load Test', 'Student ' || lpad(g::text, 5, '0'), pg_temp.lid('s' || s || ':class' || ((g - 1) / 30 + 1))
  from ls, generate_series(1, 990) g;
insert into public.memberships (user_id, school_id, role)
select pg_temp.lid('s' || s || ':parent' || g), pg_temp.lid('school' || s), 'parent' from ls, generate_series(1, 990) g;
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact)
select pg_temp.lid('school' || s), pg_temp.lid('s' || s || ':student' || g), pg_temp.lid('s' || s || ':parent' || g), 'mother', true, true
  from ls, generate_series(1, 990) g;

-- The bulk rows skip the audit and version triggers (session_replication_role
-- needs the database owner), which only matters for speed of loading.
set local session_replication_role = replica;
insert into public.attendance_registers (id, school_id, class_id, register_date, session, taken_by)
select pg_temp.lid('s' || s || ':reg' || c || ':' || d::date), pg_temp.lid('school' || s), pg_temp.lid('s' || s || ':class' || c), d::date, 'day',
       pg_temp.lid('s' || s || ':teacher' || ((c - 1) % 30 + 1))
  from ls, generate_series(1, 33) c,
       (select d from generate_series(date '2026-10-19', date '2026-12-18', interval '1 day') d where extract(isodow from d) < 6 limit 40) days;
insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
select r.school_id, r.id, st.id,
       (case when h < 6 then 'absent' when h < 10 then 'late' else 'present' end)::public.attendance_status, r.taken_by
  from public.attendance_registers r
  join public.students st on st.class_id = r.class_id
  cross join lateral (select abs(hashtext(r.id::text || st.id::text)) % 100 as h) x
 where r.school_id in (select pg_temp.lid('school' || s) from ls);

insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, created_by, released_at, released_by, created_at)
select pg_temp.lid('s' || s || ':as' || c || ':' || j || ':' || a), pg_temp.lid('school' || s), pg_temp.lid('s' || s || ':cs' || c || ':' || j),
       pg_temp.lid('term' || s), 'Test ' || a, 'test', 100,
       pg_temp.lid('s' || s || ':teacher' || ((c + j * 7) % 30 + 1)), now(),
       pg_temp.lid('s' || s || ':teacher' || ((c + j * 7) % 30 + 1)), now() - make_interval(days => 20 * a)
  from ls, generate_series(1, 33) c, generate_series(1, 8) j, generate_series(1, 2) a;
insert into public.marks (school_id, assessment_id, student_id, score, updated_by)
select a.school_id, a.id, st.id, 40 + abs(hashtext(a.id::text || st.id::text)) % 60, a.created_by
  from public.assessments a
  join public.class_subjects cs on cs.id = a.class_subject_id
  join public.students st on st.class_id = cs.class_id
 where a.school_id in (select pg_temp.lid('school' || s) from ls);

insert into public.notices (school_id, title, body, audience, publish_at, created_by)
select pg_temp.lid('school' || s), 'Load test notice ' || n, 'Fake notice body ' || n, 'everyone', now() - make_interval(days => n),
       pg_temp.lid('s' || s || ':admin')
  from ls, generate_series(1, 40) n;
insert into public.notifications (school_id, user_id, kind, title, body, link, created_at)
select pg_temp.lid('school' || s), pg_temp.lid('s' || s || ':parent' || g), 'attendance_absent', 'Load test alert', 'Fake alert', '/attendance',
       now() - make_interval(days => k)
  from ls, generate_series(1, 990) g, generate_series(1, 5) k;
commit;
set client_min_messages = error;
analyze;
