-- Test 34: Checkpoint 6 (owner, Monday 28 December 2026), the school admin's printed parent link
-- slip: "Young pupils without a login: YES, let School Admins print the student's permanent
-- QR/link code slip". Only an admin of the student's own school (with the authenticator sign-in)
-- gets the code; other schools' admins, teachers, parents and students do not; there is no date
-- of birth in the answer; each print request is in the audit log without the code; one student
-- per call; it works for a pupil with no login.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
update public.students set date_of_birth = '2018-02-02' where id = tests.uid('student_b1');
update public.students set date_of_birth = '2014-03-03' where id = tests.uid('pupil_a1');
create temp table c (who text primary key, code text) on commit drop;
grant all on c to authenticated;
insert into c select 'pupil', code from public.student_link_codes where student_id = tests.uid('pupil_a1');
insert into c select 'bree', code from public.student_link_codes where student_id = tests.uid('student_b1');
create function pg_temp.code(p text) returns text language sql stable as $$ select code from c where who = p $$;
grant execute on function pg_temp.code(text) to authenticated;
create function pg_temp.audits(p_student uuid) returns int language sql stable security definer as $$
  select count(*)::int from public.audit_log where table_name = 'student_link_codes' and row_id = p_student::text and note = 'Parent link slip printed (the code is not logged)' $$;

-- =====================================================================
-- slip › who can call it
-- =====================================================================
select is(has_function_privilege('anon', 'public.admin_student_link_slip(uuid)', 'execute'), false, 'slip › who: a signed-out visitor cannot ask for a slip');
select is((select prosecdef from pg_proc where proname = 'admin_student_link_slip' and pronamespace = 'public'::regnamespace), true, 'slip: the function checks the caller itself (security definer)');
select is((select count(*)::int from pg_proc where proname ~ 'link_slip' and pronamespace = 'public'::regnamespace), 1, 'slip: one function, for one student (no class or school batch)');
select is((select pronargs::int from pg_proc where proname = 'admin_student_link_slip' and pronamespace = 'public'::regnamespace), 1, 'slip: it takes one student and nothing else');

:login('admin_b');
select throws_ok(format('select public.admin_student_link_slip(%L)', tests.uid('pupil_a1')), 'PT403', 'not_allowed', 'slip: another school''s admin cannot get the code');
:login('admin_a', 'aal1');
select throws_ok(format('select public.admin_student_link_slip(%L)', tests.uid('pupil_a1')), 'PT403', 'not_allowed', 'slip: the admin needs the authenticator sign-in');
:login('teacher_a1');
select throws_ok(format('select public.admin_student_link_slip(%L)', tests.uid('pupil_a1')), 'PT403', 'not_allowed', 'slip: a teacher cannot get the code');
:login('parent_a1');
select throws_ok(format('select public.admin_student_link_slip(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'slip: a parent cannot get the code, even of their own child');
:login('student_a1');
select throws_ok(format('select public.admin_student_link_slip(%L)', tests.uid('student_a1')), 'PT403', 'not_allowed', 'slip: a student cannot use the admin slip, even for themselves');
select is((select count(*)::int from public.student_link_codes), 1, 'slip: a student still reads only their own code');
:login('admin_a');
select throws_ok(format('select public.admin_student_link_slip(%L)', gen_random_uuid()), 'PT403', 'not_allowed', 'slip: an unknown student is refused the same way');
select is((select count(*)::int from public.student_link_codes), 0, 'slip: the admin still cannot read the codes table directly');

-- =====================================================================
-- slip › what the admin of the school gets
-- =====================================================================
create temp table s1 on commit drop as select public.admin_student_link_slip(tests.uid('pupil_a1')) as j;
select is((select j ->> 'code' from s1), pg_temp.code('pupil'), 'slip › admin: the admin of the pupil''s school gets the pupil''s permanent code');
select is((select j ->> 'first_name' from s1), 'Pupil', 'slip: the first name');
select is((select j ->> 'last_name' from s1), 'Demo1', 'slip: the surname');
select is((select j ->> 'class' from s1), '7A', 'slip: the class');
select is((select j ->> 'school' from s1), (select name from public.schools where id = tests.uid('school_a')), 'slip: the school''s name');
select is((select array_agg(k order by k) from s1, jsonb_object_keys(j) k), array['class', 'code', 'first_name', 'last_name', 'school', 'student_id'],
  'slip: nothing else in the answer (no date of birth, no email, no number)');
select unalike((select j::text from s1), '%2014-03-03%', 'slip: the date of birth is not in the answer');
select is((select user_id from public.students where id = tests.uid('pupil_a1')), null::uuid, 'slip: the pupil has no login, and the slip still works');

:postgres
select is(pg_temp.audits(tests.uid('pupil_a1')), 1, 'slip › audit: the print request is in the audit log');
select is((select count(*)::int from public.audit_log where (coalesce(old_data::text, '') || coalesce(new_data::text, '') || coalesce(note, '')) like '%' || pg_temp.code('pupil') || '%'), 0,
  'slip: the code itself is never in the audit log');
select is((select actor_user_id from public.audit_log where table_name = 'student_link_codes' and row_id = tests.uid('pupil_a1')::text and note like 'Parent link slip%' limit 1), tests.uid('admin_a'),
  'slip: the log says which admin asked');
:login('admin_a');
select lives_ok(format('select public.admin_student_link_slip(%L)', tests.uid('pupil_a1')), 'slip: printing again works');
:postgres
select is(pg_temp.audits(tests.uid('pupil_a1')), 2, 'slip: and each print request is logged');

-- The other school's admin, for their own pupil.
:login('admin_b');
select is((public.admin_student_link_slip(tests.uid('student_b1'))) ->> 'code', pg_temp.code('bree'), 'slip: each school''s admin prints their own pupils'' slips');

-- A loop over the whole school is stopped after 60 slips in an hour.
:postgres
insert into public.rate_limit_counters (bucket, subject, window_start, hits)
select 'link_slip', tests.uid('admin_a')::text, window_start, 60 from public.rate_limit_counters where bucket = 'link_slip' and subject = tests.uid('admin_a')::text
on conflict do nothing;
update public.rate_limit_counters set hits = 60 where bucket = 'link_slip' and subject = tests.uid('admin_a')::text;
:login('admin_a');
select throws_ok(format('select public.admin_student_link_slip(%L)', tests.uid('pupil_a2')), 'PT429', null, 'slip: more than 60 slips in an hour is refused');
reset role;

select * from finish();
rollback;
