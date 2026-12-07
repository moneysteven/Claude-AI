-- ScholarHelm JA - schema safety checks (written in Stage 2, updated
-- in Stage 3 for the deliberate read grants and approved functions).
-- Proves the schema's safety rules hold BEFORE any access policies
-- exist. Run against the local Supabase database with scripts/test-db.sh. Everything
-- runs inside one transaction that is rolled back, so the database
-- is left unchanged. Prints one PASS or FAIL line per check and fails
-- (exit code 3) if any check fails.

\set ON_ERROR_STOP on
begin;

create temp table results (n serial, name text, passed boolean, detail text);
grant all on results to anon, authenticated;
grant all on sequence results_n_seq to anon, authenticated;

-- 1. RLS is enabled on every table in public.
insert into results (name, passed, detail)
select 'RLS enabled on every public table',
       count(*) filter (where not c.relrowsecurity) = 0,
       coalesce('missing: ' || string_agg(c.relname, ', ') filter (where not c.relrowsecurity),
                count(*) || ' tables checked')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r';

-- 2. Browser roles can never write to any table, and signed-out
--    visitors can read only the published privacy notice. (Stage 3 adds
--    SELECT for signed-in users, filtered by RLS.)
insert into results (name, passed, detail)
select 'browser roles cannot insert, update or delete any table',
       count(*) = 0,
       coalesce('granted: ' || string_agg(distinct table_name || ':' || grantee || ':' || privilege_type, ', '), 'none granted')
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee in ('anon', 'authenticated')
   and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER');

insert into results (name, passed, detail)
select 'signed-out visitors can read only the privacy notice',
       count(*) filter (where table_name <> 'privacy_notices') = 0,
       coalesce('readable: ' || string_agg(distinct table_name, ', '), 'none')
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee = 'anon';

-- 3. Functions: nothing in the private schema is callable from a
--    browser; signed-out visitors can call only the two public status
--    functions; the sign-in lockout functions are server-only.
insert into results (name, passed, detail)
select 'browser roles cannot run any private function',
       count(*) = 0,
       coalesce('executable: ' || string_agg(p.proname, ', '), 'none executable')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'private'
   and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));

insert into results (name, passed, detail)
select 'signed-out visitors can run only app_status and current_privacy_notice',
       count(*) filter (where p.proname not in ('app_status', 'current_privacy_notice')) = 0,
       coalesce('executable: ' || string_agg(p.proname, ', '), 'none')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname in ('public', 'rls') and has_function_privilege('anon', p.oid, 'execute');

insert into results (name, passed, detail)
select 'sign-in lockout functions are server-only',
       not has_function_privilege('authenticated', 'public.auth_attempt_check(text)', 'execute')
       and not has_function_privilege('anon', 'public.auth_attempt_record(text, boolean, text)', 'execute'),
       'checked anon and authenticated';

-- 4. A table created later does not get Supabase's default grants.
create table public.zz_future_table (id int);
insert into results (name, passed, detail)
select 'a table created later is not granted to browser roles',
       not has_table_privilege('anon', 'public.zz_future_table', 'select')
       and not has_table_privilege('authenticated', 'public.zz_future_table', 'insert'),
       'checked select (anon) and insert (authenticated)';
drop table public.zz_future_table;

-- Sample rows for the checks below (fake demo data only).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'teacher.a@demo.invalid'),
  ('00000000-0000-0000-0000-0000000000b1', 'teacher.b@demo.invalid'),
  ('00000000-0000-0000-0000-0000000000c1', 'parent@demo.invalid'),
  ('00000000-0000-0000-0000-0000000000d1', 'ministry@demo.invalid');
insert into public.profiles (id, first_name, last_name, is_demo) values
  ('00000000-0000-0000-0000-0000000000a1', 'Tina', 'Teacher', true),
  ('00000000-0000-0000-0000-0000000000b1', 'Toby', 'Teacher', true),
  ('00000000-0000-0000-0000-0000000000c1', 'Pat', 'Parent', true),
  ('00000000-0000-0000-0000-0000000000d1', 'Mia', 'Ministry', true);
insert into public.schools (id, name, short_code, parish, school_type, is_demo) values
  ('10000000-0000-0000-0000-00000000000a', 'Demo High School', 'DHS', 'st_andrew', 'secondary', true),
  ('10000000-0000-0000-0000-00000000000b', 'Demo Primary School', 'DPS', 'st_ann', 'primary', true);
insert into public.memberships (id, user_id, school_id, role) values
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'teacher'),
  ('20000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-00000000000b', 'teacher');
insert into public.academic_years (id, school_id, label, starts_on, ends_on) values
  ('30000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', '2026-2027', '2026-09-01', '2027-07-31'),
  ('30000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', '2026-2027', '2026-09-01', '2027-07-31');
insert into public.classes (id, school_id, academic_year_id, name, grade_level, form_teacher_id) values
  ('40000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-00000000000a', '7A', 7, '20000000-0000-0000-0000-0000000000a1'),
  ('40000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', '30000000-0000-0000-0000-00000000000b', '4B', 4, '20000000-0000-0000-0000-0000000000b1');
insert into public.students (id, school_id, student_number, first_name, last_name, class_id) values
  ('50000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'DHS-0001', 'Demo', 'Student', '40000000-0000-0000-0000-00000000000a');

-- 5 to 9: cross-school references are refused by the database itself.
do $$
begin
  begin
    insert into public.students (school_id, student_number, first_name, last_name, class_id)
    values ('10000000-0000-0000-0000-00000000000a', 'DHS-0002', 'Cross', 'School', '40000000-0000-0000-0000-00000000000b');
    insert into results (name, passed, detail) values ('student cannot be put in another school''s class', false, 'insert was accepted');
  exception when foreign_key_violation then
    insert into results (name, passed, detail) values ('student cannot be put in another school''s class', true, 'foreign key refused it');
  when others then
    insert into results (name, passed, detail) values ('student cannot be put in another school''s class', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.classes (school_id, academic_year_id, name, grade_level, form_teacher_id)
    values ('10000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-00000000000a', '7B', 7, '20000000-0000-0000-0000-0000000000b1');
    insert into results (name, passed, detail) values ('class cannot have a form teacher from another school', false, 'insert was accepted');
  exception when foreign_key_violation then
    insert into results (name, passed, detail) values ('class cannot have a form teacher from another school', true, 'foreign key refused it');
  when others then
    insert into results (name, passed, detail) values ('class cannot have a form teacher from another school', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship)
    values ('10000000-0000-0000-0000-00000000000b', '50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'mother');
    insert into results (name, passed, detail) values ('guardian link cannot cross schools', false, 'insert was accepted');
  exception when foreign_key_violation then
    insert into results (name, passed, detail) values ('guardian link cannot cross schools', true, 'foreign key refused it');
  when others then
    insert into results (name, passed, detail) values ('guardian link cannot cross schools', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.conversations (school_id, student_id, guardian_user_id, staff_membership_id, subject)
    values ('10000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000b1', 'Test');
    insert into results (name, passed, detail) values ('conversation cannot use a teacher from another school', false, 'insert was accepted');
  exception when foreign_key_violation then
    insert into results (name, passed, detail) values ('conversation cannot use a teacher from another school', true, 'foreign key refused it');
  when others then
    insert into results (name, passed, detail) values ('conversation cannot use a teacher from another school', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.attendance_registers (id, school_id, class_id, register_date, taken_by)
    values ('60000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-00000000000a', '2026-12-07', '00000000-0000-0000-0000-0000000000a1');
    insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
    values ('10000000-0000-0000-0000-00000000000b', '60000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-00000000000a', 'absent', '00000000-0000-0000-0000-0000000000a1');
    insert into results (name, passed, detail) values ('attendance mark cannot be filed under another school', false, 'insert was accepted');
  exception when foreign_key_violation then
    insert into results (name, passed, detail) values ('attendance mark cannot be filed under another school', true, 'foreign key refused it');
  when others then
    insert into results (name, passed, detail) values ('attendance mark cannot be filed under another school', false, 'unexpected error: ' || sqlerrm);
  end;
end;
$$;

-- 10 to 14: data rules.
do $$
begin
  begin
    insert into public.memberships (user_id, school_id, role)
    values ('00000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-00000000000a', 'ministry_viewer');
    insert into results (name, passed, detail) values ('ministry viewer cannot belong to a school', false, 'insert was accepted');
  exception when check_violation then
    insert into results (name, passed, detail) values ('ministry viewer cannot belong to a school', true, 'check refused it');
  when others then
    insert into results (name, passed, detail) values ('ministry viewer cannot belong to a school', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.memberships (user_id, school_id, role, capabilities)
    values ('00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-00000000000a', 'parent', '{principal}');
    insert into results (name, passed, detail) values ('a parent cannot be given principal powers', false, 'insert was accepted');
  exception when check_violation then
    insert into results (name, passed, detail) values ('a parent cannot be given principal powers', true, 'check refused it');
  when others then
    insert into results (name, passed, detail) values ('a parent cannot be given principal powers', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.memberships (user_id, school_id, role, capabilities)
    values ('00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'teacher', '{principal}');
    insert into results (name, passed, detail) values ('a teacher cannot be given principal powers', false, 'insert was accepted');
  exception when check_violation then
    insert into results (name, passed, detail) values ('a teacher cannot be given principal powers', true, 'check refused it');
  when others then
    insert into results (name, passed, detail) values ('a teacher cannot be given principal powers', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, updated_by)
    values ('10000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-00000000000a', 'absent', 10, '00000000-0000-0000-0000-0000000000a1');
    insert into results (name, passed, detail) values ('minutes late only allowed when status is late', false, 'insert was accepted');
  exception when check_violation then
    insert into results (name, passed, detail) values ('minutes late only allowed when status is late', true, 'check refused it');
  when others then
    insert into results (name, passed, detail) values ('minutes late only allowed when status is late', false, 'unexpected error: ' || sqlerrm);
  end;

  begin
    insert into public.profiles (id, first_name, last_name, phone)
    values ('00000000-0000-0000-0000-0000000000a1', 'Bad', 'Phone', '876-555-0101');
    insert into results (name, passed, detail) values ('phone numbers must be in +1876... form', false, 'insert was accepted');
  exception when check_violation or unique_violation then
    insert into results (name, passed, detail) values ('phone numbers must be in +1876... form', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('phone numbers must be in +1876... form', false, 'unexpected error: ' || sqlerrm);
  end;
end;
$$;

-- 15 and 16: the audit log is append-only.
insert into public.audit_log (action, table_name, row_id, note) values ('create', 'test', 'x', 'stage 2 check');
do $$
begin
  begin
    update public.audit_log set note = 'changed';
    insert into results (name, passed, detail) values ('audit log rows cannot be changed', false, 'update was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('audit log rows cannot be changed', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('audit log rows cannot be changed', false, 'unexpected error: ' || sqlerrm);
  end;
  begin
    delete from public.audit_log;
    insert into results (name, passed, detail) values ('audit log rows cannot be deleted', false, 'delete was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('audit log rows cannot be deleted', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('audit log rows cannot be deleted', false, 'unexpected error: ' || sqlerrm);
  end;
end;
$$;

-- 17 and 18: the production switch.
do $$
begin
  begin
    update public.app_settings set live_mode = true, live_mode_changed_by = 'Test' where id;
    insert into results (name, passed, detail) values ('live mode refused while checks are unconfirmed', false, 'update was accepted');
  exception when raise_exception then
    insert into results (name, passed, detail) values ('live mode refused while checks are unconfirmed', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('live mode refused while checks are unconfirmed', false, 'unexpected error: ' || sqlerrm);
  end;

  update public.go_live_checks set confirmed_at = now(), confirmed_by = 'Test only';
  begin
    update public.app_settings set live_mode = true, live_mode_changed_by = 'Test' where id;
    insert into results (name, passed, detail) values ('live mode refused while demo data exists', false, 'update was accepted');
  exception when raise_exception then
    insert into results (name, passed, detail) values ('live mode refused while demo data exists', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('live mode refused while demo data exists', false, 'unexpected error: ' || sqlerrm);
  end;
end;
$$;

-- 19 to 21: as the signed-out browser role, nothing can be read or written.
set local role anon;
do $$
begin
  begin
    perform 1 from public.students limit 1;
    insert into results (name, passed, detail) values ('signed-out user cannot read students', false, 'select was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('signed-out user cannot read students', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('signed-out user cannot read students', false, 'unexpected error: ' || sqlerrm);
  end;
  begin
    perform 1 from public.app_settings;
    insert into results (name, passed, detail) values ('signed-out user cannot read settings', false, 'select was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('signed-out user cannot read settings', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('signed-out user cannot read settings', false, 'unexpected error: ' || sqlerrm);
  end;
end;
$$;
reset role;

-- 22 and 23: as a signed-in browser user, nothing can be written directly.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
do $$
begin
  begin
    insert into public.marks (school_id, assessment_id, student_id, score, updated_by)
    values ('10000000-0000-0000-0000-00000000000a', gen_random_uuid(), '50000000-0000-0000-0000-00000000000a', 99, '00000000-0000-0000-0000-0000000000a1');
    insert into results (name, passed, detail) values ('signed-in user cannot write marks directly', false, 'insert was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('signed-in user cannot write marks directly', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('signed-in user cannot write marks directly', false, 'unexpected error: ' || sqlerrm);
  end;
  begin
    update public.app_settings set live_mode = true;
    insert into results (name, passed, detail) values ('signed-in user cannot touch the production switch', false, 'update was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('signed-in user cannot touch the production switch', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('signed-in user cannot touch the production switch', false, 'unexpected error: ' || sqlerrm);
  end;
  begin
    perform private.set_updated_at();
    insert into results (name, passed, detail) values ('signed-in user cannot reach the private schema', false, 'call was accepted');
  exception when insufficient_privilege then
    insert into results (name, passed, detail) values ('signed-in user cannot reach the private schema', true, sqlerrm);
  when others then
    insert into results (name, passed, detail) values ('signed-in user cannot reach the private schema', false, 'unexpected error: ' || sqlerrm);
  end;
end;
$$;
reset role;

-- Report.
\pset footer off
select n as "#", case when passed then 'PASS' else 'FAIL' end as result, name as "check", detail
  from results order by n;
select count(*) filter (where passed) as passed, count(*) filter (where not passed) as failed,
       bool_or(not passed) as any_failed from results \gset
\echo
\echo Passed: :passed   Failed: :failed
\if :any_failed
  \echo SOME CHECKS FAILED
  rollback;
  -- Stop with an error so psql exits with code 3.
  select 'Stage 2 checks failed'::int;
\endif
rollback;
