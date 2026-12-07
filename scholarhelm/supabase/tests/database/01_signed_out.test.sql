-- Test 01: a signed-out visitor can read nothing.
begin;
\ir _fixture.sql
select * from no_plan();

:anon
select tests.count_visible('anon');
:postgres
select is((select count(*)::int from tests.findings where who = 'anon' and rows_seen <> -1 and table_name <> 'privacy_notices'), 0,
          'signed-out: every school table except the privacy notice refuses access (permission denied)');
select is((select count(*)::int from tests.findings where who = 'anon'),
          (select count(distinct c.relname)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
             join pg_attribute a on a.attrelid = c.oid and a.attname = 'school_id'
            where n.nspname = 'public' and c.relkind = 'r'),
          'signed-out: every table with a school_id was checked');

:anon
select throws_ok('select * from public.profiles', '42501', null, 'signed-out: cannot read profiles');
select throws_ok('select * from public.app_settings', '42501', null, 'signed-out: cannot read app settings');
select throws_ok('select * from public.audit_log', '42501', null, 'signed-out: cannot read the audit log');
select throws_ok('select * from public.counsellor_notes', '42501', null, 'signed-out: cannot read counsellor notes');
select throws_ok('select * from public.go_live_checks', '42501', null, 'signed-out: cannot read go-live checks');
select throws_ok('select public.my_context()', '42501', null, 'signed-out: cannot call my_context');
select throws_ok($$select public.submit_register(tests.uid('class_7a'), current_date, '[]')$$, '42501', null,
                 'signed-out: cannot call submit_register');
select throws_ok($$select * from public.ministry_attendance('2026-09-01', '2026-12-31')$$, '42501', null,
                 'signed-out: cannot call the Ministry functions');
select throws_ok($$select public.auth_attempt_check(repeat('a', 64))$$, '42501', null,
                 'signed-out: cannot call the sign-in lockout functions');
select throws_ok($$insert into public.students (school_id, student_number, first_name, last_name) values (tests.uid('school_a'), 'X-1', 'X', 'Y')$$,
                 '42501', null, 'signed-out: cannot insert a student');

-- What a signed-out visitor CAN do: the demo banner and the privacy notice.
select is((public.app_status() ->> 'banner'), 'Demo data - not real', 'signed-out: sees the demo banner');
select is((public.app_status() ->> 'live_mode')::boolean, false, 'signed-out: live mode is off');
select is((select count(*)::int from public.privacy_notices), 1, 'signed-out: can read the published privacy notice');
select isnt(public.current_privacy_notice(), null, 'signed-out: current_privacy_notice returns the notice');

-- A signed-in account with no membership anywhere sees nothing either.
:login('outsider');
select tests.count_visible('outsider');
:postgres
select is((select count(*)::int from tests.findings where who = 'outsider' and rows_seen > 0 and table_name <> 'privacy_notices'), 0,
          'signed in but not a member of any school: sees no rows in any school table');

select * from finish();
rollback;
