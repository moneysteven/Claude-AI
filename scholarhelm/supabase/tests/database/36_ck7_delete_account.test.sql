-- Test 36: Checkpoint 7 (owner, Monday 28 December 2026), "Delete my account" (Apple requires it).
-- public.delete_my_account('DELETE'): only the person themselves, after a fresh proof of who they
-- are; the last school admin of a school is stopped until another admin exists; demo accounts are
-- never deleted; what is theirs alone goes (devices, passkeys, push subscriptions, settings, My Bus
-- Zone, notify-me requests, a parent's links, a student's login); the school's records stay; the
-- audit log gets ids only; linked parents and the school's admins are told; at most 5 an hour.
-- The sign-in itself is deleted by the Edge Function (scripts/api-ck7-delete-account-test.mjs);
-- here the database side of that (the profile kept for the school's records) is checked too.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- delete › who can call it
-- =====================================================================
select is(has_function_privilege('anon', 'public.delete_my_account(text)', 'execute'), false, 'delete › who: a signed-out visitor cannot call it');
select is(has_function_privilege('authenticated', 'public.delete_my_account(text)', 'execute'), true, 'delete: a signed-in person can');
select is((select prosecdef from pg_proc where proname = 'delete_my_account' and pronamespace = 'public'::regnamespace), true, 'delete: it checks the caller itself (security definer)');
select is((select pronargs::int from pg_proc where proname = 'delete_my_account' and pronamespace = 'public'::regnamespace), 1, 'delete: it takes only the word DELETE (never someone else''s id)');
select is((select count(*)::int from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_id_fkey'), 0,
  'delete: a deleted sign-in no longer takes the profile (and the school''s records) with it');

-- Demo accounts first (the fixture's people are all demo accounts).
:login('parent_a1');
select is(public.delete_my_account('DELETE'), '{"deleted": false, "demo": true}'::jsonb, 'delete › demo: a demo account gets "nothing was deleted"');
select is((public.delete_my_account_check()) ->> 'demo', 'true', 'delete: the check before the sheet says it is a demo account');
:postgres
select is((select count(*)::int from public.guardian_links where guardian_user_id = tests.uid('parent_a1') and deleted_at is null), 1, 'delete: the demo parent''s link is still there');
select is((select first_name from public.profiles where id = tests.uid('parent_a1')), 'Pam', 'delete: the demo parent''s profile is unchanged');
select is((select count(*)::int from private.account_deletions), 0, 'delete: no demo account is marked deleted');
select is((select count(*)::int from public.audit_log where table_name = 'accounts' and row_id = tests.uid('parent_a1')::text
             and note = 'Delete my account on a demo account: nothing was deleted'), 1, 'delete: the demo attempt is in the audit log');

-- From here on the fixture's people are ordinary accounts (rolled back at the end).
update public.profiles set is_demo = false;

:anon
select throws_ok($$ select public.delete_my_account('DELETE') $$, '42501', null, 'delete: signed out, refused');
:login('parent_a1');
select throws_ok($$ select public.delete_my_account('delete me') $$, 'PT400', 'invalid_input', 'delete: anything but DELETE is refused');
select throws_ok($$ select public.delete_my_account(null) $$, 'PT400', 'invalid_input', 'delete: an empty answer is refused');
:login('parent_a1', 'aal1', '10 minutes');
select throws_ok($$ select public.delete_my_account('DELETE') $$, 'PT403', 'reauth_required', 'delete › re-auth: a sign-in over 5 minutes old must confirm it is them first');
:login('parent_a1', 'aal1', '6 minutes');
select throws_ok($$ select public.delete_my_account('DELETE') $$, 'PT403', 'reauth_required', 'delete: 6 minutes is too old too');

-- =====================================================================
-- delete › the last school admin
-- =====================================================================
:login('admin_a');
select is((public.delete_my_account_check()) ->> 'last_admin_of', 'Demo High School', 'delete › last admin: the check names the school');
select throws_like($$ select public.delete_my_account('DELETE') $$, '%last_admin%', 'delete: the only school admin of a school cannot delete their account');
:postgres
select is((select count(*)::int from public.memberships where user_id = tests.uid('admin_a') and deleted_at is null), 1, 'delete: the last admin keeps their role');
-- An admin who has ended their own role does not count as a second admin.
insert into public.memberships (id, user_id, school_id, role, active, deleted_at)
values (tests.uid('m:old_admin'), tests.uid('teacher_a2'), tests.uid('school_a'), 'school_admin', false, now());
:login('admin_a');
select throws_like($$ select public.delete_my_account('DELETE') $$, '%last_admin%', 'delete: a former admin does not count as another admin');
:postgres
insert into public.memberships (id, user_id, school_id, role) values (tests.uid('m:admin_a2'), tests.uid('counsellor_a'), tests.uid('school_a'), 'school_admin');
:login('admin_a');
select is((public.delete_my_account_check()) ->> 'last_admin_of', null, 'delete: with another admin, the check is clear');

-- =====================================================================
-- delete › a parent
-- =====================================================================
:postgres
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_secret) values (tests.uid('parent_a1'), 'https://push.example/one', repeat('k', 30), repeat('a', 16));
insert into public.bus_zones (user_id, lat, lng, radius_m) values (tests.uid('parent_a1'), 18.0, -76.8, 500);
insert into public.bus_prefs (user_id, tracking_on) values (tests.uid('parent_a1'), false);
insert into public.bus_leave_alerts (school_id, bus_id, user_id, service_date)
select tests.uid('school_a'), id, tests.uid('parent_a1'), current_date from public.buses where school_id = tests.uid('school_a') limit 1;
insert into private.trusted_phones (user_id, token_hash, expires_at) values (tests.uid('parent_a1'), '\x01', now() + interval '30 days');
insert into public.notifications (school_id, user_id, kind, title) values (tests.uid('school_a'), tests.uid('parent_a1'), 'test_note', 'For the parent');
insert into public.consents (school_id, student_id, guardian_user_id, privacy_notice_id, purposes)
select tests.uid('school_a'), tests.uid('student_a1'), tests.uid('parent_a1'), id, '{school_records}' from public.privacy_notices limit 1;
create temp table before_counts on commit drop as
  select (select count(*) from public.attendance_marks where student_id = tests.uid('student_a1')) as att,
         (select count(*) from public.marks where student_id = tests.uid('student_a1')) as marks,
         (select count(*) from public.consents where guardian_user_id = tests.uid('parent_a1')) as consents;
grant select on before_counts to authenticated;
create temp table audit_mark on commit drop as select max(id) as id from public.audit_log;

:login('parent_a1');
create temp table d1 on commit drop as select public.delete_my_account('DELETE') as j;
select is((select j ->> 'deleted' from d1), 'true', 'delete › parent: the parent''s account is deleted');
select is((select j ->> 'user_id' from d1), tests.uid('parent_a1')::text, 'delete: the answer names the account for the Edge Function (the person''s own id)');
:postgres
select is((select count(*)::int from public.guardian_links where guardian_user_id = tests.uid('parent_a1') and deleted_at is null), 0, 'delete: the parent''s links to children are removed');
select is((select removed_how from public.guardian_links where guardian_user_id = tests.uid('parent_a1')), 'account_deleted', 'delete: and marked as removed by the account deletion');
select is((select count(*)::int from public.memberships where user_id = tests.uid('parent_a1') and deleted_at is null), 0, 'delete: their role at the school ends');
select is((select count(*)::int from public.push_subscriptions where user_id = tests.uid('parent_a1')), 0, 'delete: push subscriptions are removed');
select is((select count(*)::int from public.bus_zones where user_id = tests.uid('parent_a1')), 0, 'delete: My Bus Zone is removed');
select is((select count(*)::int from public.bus_prefs where user_id = tests.uid('parent_a1')), 0, 'delete: personal settings (the bus switch) are removed');
select is((select count(*)::int from public.bus_leave_alerts where user_id = tests.uid('parent_a1')), 0, 'delete: notify-me requests are removed');
select is((select count(*)::int from private.trusted_phones where user_id = tests.uid('parent_a1')), 0, 'delete: devices and passkeys are removed');
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a1')), 0, 'delete: their own notifications are removed');
select is((select first_name || ' ' || last_name from public.profiles where id = tests.uid('parent_a1')), 'Deleted account', 'delete: the profile kept for the school''s records has no name');
select is((select coalesce(phone, '') || coalesce(email, '') from public.profiles where id = tests.uid('parent_a1')), '', 'delete: and no phone or email');
select is((select count(*) from public.attendance_marks where student_id = tests.uid('student_a1')), (select att from before_counts), 'delete › kept: the child''s attendance is kept');
select is((select count(*) from public.marks where student_id = tests.uid('student_a1')), (select marks from before_counts), 'delete: the child''s marks are kept');
select is((select count(*) from public.consents where guardian_user_id = tests.uid('parent_a1')), (select consents from before_counts), 'delete: consents already given stay in the school''s records');
select is((select count(*)::int from public.students where id = tests.uid('student_a1') and deleted_at is null), 1, 'delete: the child''s student record is kept');
select is((select count(*)::int from public.notifications where user_id = tests.uid('admin_a') and kind = 'account_deleted' and body like '%Sasha%'), 1,
  'delete › told: the school admin is told the parent''s link to the child was removed');
select is((select count(*)::int from private.account_deletions where user_id = tests.uid('parent_a1')), 1, 'delete: the account is marked deleted (id only)');
select is((select count(*)::int from public.audit_log where table_name = 'accounts' and row_id = tests.uid('parent_a1')::text and action = 'delete' and school_id = tests.uid('school_a')), 1,
  'delete › audit: one audit row for the school');
select is((select count(*)::int from public.audit_log
            where id > (select id from audit_mark)
              and (coalesce(old_data::text, '') || coalesce(new_data::text, '') || coalesce(note, '')) ~ '(Pam|Parentone|5550101|parent_a1@)'), 0,
  'delete: nothing in the audit log of the deletion has the parent''s name, phone or email');
select cmp_ok((select count(*)::int from public.audit_log where id > (select id from audit_mark) and table_name in ('profiles', 'guardian_links', 'memberships', 'push_subscriptions')), '>=', 4,
  'delete: the changes themselves are in the audit log (ids only)');

-- The same sign-in, still open somewhere, gets nothing more.
:login('parent_a1');
select throws_ok($$ select public.delete_my_account_check() $$, 'PT401', 'not_signed_in', 'delete › after: an open sign-in of the deleted account is refused');
select throws_ok($$ select public.link_child_by_code('SH-0000-0000-00', '2010-01-01') $$, 'PT401', 'not_signed_in', 'delete: and cannot link a child again');
select is((public.delete_my_account('DELETE')) ->> 'again', 'true', 'delete: asking again only retries the sign-in (nothing is deleted twice)');

-- =====================================================================
-- delete › a student
-- =====================================================================
:login('student_a2');
select is((public.delete_my_account('DELETE')) ->> 'deleted', 'true', 'delete › student: the student''s login is deleted');
:postgres
select is((select user_id from public.students where id = tests.uid('student_a2')), null::uuid, 'delete: the student record has no login now');
select is((select count(*)::int from public.students where id = tests.uid('student_a2') and deleted_at is null), 1, 'delete: the student record itself is kept');
select is((select count(*)::int from public.marks where student_id = tests.uid('student_a2')), 1, 'delete: the student''s marks are kept');
select is((select count(*)::int from public.guardian_links where student_id = tests.uid('student_a2') and deleted_at is null), 1, 'delete: the parent''s link to the student stays');
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a2') and kind = 'account_deleted'), 1, 'delete › told: the linked parent is told');

-- =====================================================================
-- delete › staff
-- =====================================================================
:login('teacher_a1');
select is((public.delete_my_account('DELETE')) ->> 'deleted', 'true', 'delete › staff: a teacher''s account is deleted');
:postgres
select is((select taken_by from public.attendance_registers where id = tests.uid('reg_7a_past')), tests.uid('teacher_a1'), 'delete: the registers they took are kept');
select is((select count(*)::int from public.assessments where created_by = tests.uid('teacher_a1')), 1, 'delete: the assessments they set are kept');
select is((select count(*)::int from public.notifications where user_id = tests.uid('admin_a') and kind = 'account_deleted' and title = 'A staff account was deleted.'), 1,
  'delete › told: the school admin is told a staff account was deleted');
:login('admin_a');
select is((public.delete_my_account('DELETE')) ->> 'deleted', 'true', 'delete: with a second admin, the first admin can delete their account');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('counsellor_a') and kind = 'account_deleted' and body like '%school admin%'), 1,
  'delete: the other admin is told');
:login('counsellor_a');
select throws_like($$ select public.delete_my_account('DELETE') $$, '%last_admin%', 'delete: now the second admin is the last one');

-- =====================================================================
-- delete › the sign-in itself (as the Edge Function does with the service key)
-- =====================================================================
:postgres
delete from auth.users where id = tests.uid('teacher_a1');
select is((select count(*)::int from public.profiles where id = tests.uid('teacher_a1')), 1, 'delete › sign-in: the profile named in the school''s records is kept when the sign-in goes');
select isnt((select auth_deleted_at from private.account_deletions where user_id = tests.uid('teacher_a1')), null, 'delete: the sign-in''s deletion is recorded');
select is((select count(*)::int from public.attendance_registers where taken_by = tests.uid('teacher_a1')), 1, 'delete: and the registers still say who took them');
-- A sign-in that nothing refers to takes its profile with it, as before.
delete from auth.users where id = tests.uid('outsider');
select is((select count(*)::int from public.profiles where id = tests.uid('outsider')), 0, 'delete: a profile nothing refers to goes with its sign-in');

-- =====================================================================
-- delete › the hourly limit
-- =====================================================================
insert into public.rate_limit_counters (bucket, subject, window_start, hits)
values ('account_delete', tests.uid('teacher_b')::text,
        to_timestamp(floor(extract(epoch from now()) / 3600) * 3600), 5);
:login('teacher_b');
select throws_ok($$ select public.delete_my_account('DELETE') $$, 'PT429', null, 'delete › limit: more than 5 tries in an hour is refused');
reset role;

select * from finish();
rollback;
