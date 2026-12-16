-- Test 22: security v3 (owner, 15 December 2026, "five security
-- features" as changed by "stay signed in").
--   Feature 1: the authenticator app, backup codes and removing it.
begin;
\ir _fixture.sql
select * from no_plan();

-- A sign-in with its own session id and the time the code or password
-- was typed (as Supabase's token carries them).
:postgres
create function tests.login_s(p_name text, p_aal text, p_session text, p_ago interval default '0 seconds') returns void language plpgsql
as $$
declare v_at bigint := extract(epoch from now() - p_ago)::bigint;
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', tests.uid(p_name), 'role', 'authenticated', 'aal', p_aal,
    'session_id', tests.uid('session:' || p_session),
    'amr', case when p_aal = 'aal2'
                then json_build_array(json_build_object('method', 'totp', 'timestamp', v_at),
                                      json_build_object('method', 'password', 'timestamp', v_at))
                else json_build_array(json_build_object('method', 'password', 'timestamp', v_at)) end)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function tests.login_s(text, text, text, interval) to authenticated;

-- Fake passwords and authenticators (DEMO secrets).
update auth.users set encrypted_password = extensions.crypt('Fake-parent-pass-2027', extensions.gen_salt('bf', 6))
 where id in (tests.uid('parent_a1'), tests.uid('teacher_a1'), tests.uid('parent_a2'));
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) values
  (tests.uid('factor:parent_a1'), tests.uid('parent_a1'), 'Demo authenticator', 'totp', 'verified', now(), now(), 'DEMO'),
  (tests.uid('factor:teacher_a1'), tests.uid('teacher_a1'), 'Demo authenticator', 'totp', 'verified', now(), now(), 'DEMO');
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select tests.uid('session:' || s), tests.uid(u), now(), now(), a::auth.aal_level
  from (values ('p-code', 'parent_a1', 'aal2'), ('p-new', 'parent_a1', 'aal1'), ('p-next', 'parent_a1', 'aal1'),
               ('p-guess', 'parent_a1', 'aal1'), ('t-code', 'teacher_a1', 'aal2'), ('t-new', 'teacher_a1', 'aal1')) v(s, u, a);

-- =====================================================================
-- mfa › backup codes shown once, stored hashed, each works once
-- =====================================================================
-- Making codes needs a code typed on this sign-in, in the last 5 minutes.
reset role; select tests.login_s('parent_a1', 'aal1', 'p-new');
select throws_ok($$select public.make_backup_codes()$$, 'PT403', 'mfa_required', 'mfa: backup codes need the authenticator code first');
reset role; select tests.login_s('parent_a1', 'aal2', 'p-code', '10 minutes');
select throws_ok($$select public.make_backup_codes()$$, 'PT403', 'reauth_required', 'mfa: backup codes need a code from the last 5 minutes');
reset role; select tests.login_s('parent_a2', 'aal2', 'p2');
select throws_ok($$select public.make_backup_codes()$$, 'PT403', 'not_allowed', 'mfa: no authenticator, no backup codes');

reset role; select tests.login_s('parent_a1', 'aal2', 'p-code');
create temp table codes22 on commit drop as select public.make_backup_codes() as r;
grant select on codes22 to authenticated;
select is(jsonb_array_length((select r -> 'codes' from codes22)), 10, 'mfa › backup codes shown once: 10 codes');
select is((select count(distinct c)::int from codes22, jsonb_array_elements_text(r -> 'codes') c), 10, 'mfa: the 10 codes are all different');
select ok((select bool_and(c ~ '^[a-hj-np-z2-9]{4}-[a-hj-np-z2-9]{4}-[a-hj-np-z2-9]{4}$') from codes22, jsonb_array_elements_text(r -> 'codes') c),
  'mfa: each code is 12 letters and digits (no i, o, 0 or 1), shown as xxxx-xxxx-xxxx');
select is((public.backup_codes_status() ->> 'left')::int, 10, 'mfa: Settings shows 10 of 10 left');
:postgres
-- Stored hashed: only a 32-byte SHA-256 of each, never the code itself.
select is((select count(*)::int from private.mfa_backup_codes where user_id = tests.uid('parent_a1')), 10, 'mfa: 10 rows on the server');
select ok((select bool_and(octet_length(code_hash) = 32) from private.mfa_backup_codes where user_id = tests.uid('parent_a1')),
  'mfa › backup codes stored hashed (SHA-256 only)');
select is((select count(*)::int from private.mfa_backup_codes b, codes22, jsonb_array_elements_text(r -> 'codes') c
            where b.code_hash = extensions.digest(tests.uid('parent_a1')::text || ':' || replace(c, '-', ''), 'sha256')), 10,
  'mfa: each stored value is the salted SHA-256 of one shown code');
select is_empty($$select 1 from information_schema.columns where table_schema = 'private' and table_name = 'mfa_backup_codes'
                    and data_type in ('text', 'character varying')$$, 'mfa: no column could hold a code as text');
select is_empty($$select 1 from information_schema.role_table_grants where table_schema = 'private'
                    and table_name in ('mfa_backup_codes', 'backup_code_sessions') and grantee in ('anon', 'authenticated')$$,
  'mfa: the browser has no grant on the backup code tables');
-- Shown once: there is no function that gives a code back.
select is_empty($$select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
                    and p.proname ~ 'backup' and p.proname not in ('make_backup_codes', 'backup_codes_status', 'use_backup_code')$$,
  'mfa: no other backup code function exists (codes are never shown again)');

-- A new sign-in, password only (a lost phone).
reset role; select tests.login_s('parent_a1', 'aal1', 'p-new');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: a password-only sign-in is not confirmed');
select is(public.use_backup_code('aaaa-bbbb-cccc') ->> 'error', 'code_wrong', 'mfa: a made-up backup code is refused');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: still not confirmed after a wrong code');
-- The growing wait: even the right code is not checked while it runs.
select is(public.use_backup_code((select r -> 'codes' ->> 0 from codes22)) ->> 'error', 'wait', 'mfa: growing wait after a wrong code');
select tests.wait_passes();
select is(public.use_backup_code(upper((select r -> 'codes' ->> 0 from codes22))) ->> 'ok', 'true',
  'mfa › each works: a right code (any case) lets this sign-in past the code step');
select is((public.my_context() ->> 'mfa')::boolean, true, 'mfa: the server counts this sign-in as confirmed (server-side aal2)');
select is((public.backup_codes_status() ->> 'left')::int, 9, 'mfa: 9 codes left');
select lives_ok($$select rls.aal2()$$, 'mfa: rls.aal2() runs');
select ok(rls.aal2() and not rls.code_aal2() and not rls.on_trusted_phone(), 'mfa: aal2 comes from the backup code link, not the token');

-- The same code again, on another sign-in: refused (each works once).
reset role; select tests.login_s('parent_a1', 'aal1', 'p-next');
select is(public.use_backup_code((select r -> 'codes' ->> 0 from codes22)) ->> 'error', 'code_wrong', 'mfa › each works once: a used code is refused');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: that sign-in stays unconfirmed');
select tests.wait_passes();
select is(public.use_backup_code((select r -> 'codes' ->> 1 from codes22)) ->> 'ok', 'true', 'mfa: another unused code works');

-- Five wrong codes in a row end that sign-in on the server.
reset role; select tests.login_s('parent_a1', 'aal1', 'p-guess');
select tests.wait_passes();
select is(public.use_backup_code('aaaa-aaaa-aaa2') ->> 'error', 'code_wrong', 'mfa: wrong code 1 of 5');
select tests.wait_passes();
select is(public.use_backup_code('aaaa-aaaa-aaa3') ->> 'error', 'code_wrong', 'mfa: wrong code 2 of 5');
select tests.wait_passes();
select is(public.use_backup_code('aaaa-aaaa-aaa4') ->> 'error', 'code_wrong', 'mfa: wrong code 3 of 5');
select tests.wait_passes();
select is(public.use_backup_code('aaaa-aaaa-aaa5') ->> 'error', 'code_wrong', 'mfa: wrong code 4 of 5');
select tests.wait_passes();
select is(public.use_backup_code('aaaa-aaaa-aaa6') ->> 'error', 'signed_out', 'mfa: the fifth wrong code in a row ends this sign-in');
:postgres
select is((select count(*)::int from auth.sessions where id = tests.uid('session:p-guess')), 0, 'mfa: that sign-in is gone on the server');
select ok((select failures from private.code_tries where kind = 'backup_code' and subject = tests.uid('parent_a1')::text) >= 5,
  'mfa: wrong codes are counted per account');
update private.code_tries set failures = 0 where kind = 'backup_code';

-- The link goes when the sign-in ends.
delete from auth.sessions where id = tests.uid('session:p-new');
select is((select count(*)::int from private.backup_code_sessions where session_id = tests.uid('session:p-new')), 0,
  'mfa: signing out forgets the backup code link');

-- Making new codes throws the old ones away.
reset role; select tests.login_s('parent_a1', 'aal2', 'p-code');
create temp table codes22b on commit drop as select public.make_backup_codes() as r;
grant select on codes22b to authenticated;
reset role; select tests.login_s('parent_a1', 'aal1', 'p-next');
select tests.wait_passes();
select is(public.use_backup_code((select r -> 'codes' ->> 2 from codes22)) ->> 'error', 'code_wrong', 'mfa › make new backup codes: old codes stop working');
select tests.wait_passes();
select is(public.use_backup_code((select r -> 'codes' ->> 2 from codes22b)) ->> 'ok', 'true', 'mfa: new codes work');
:postgres
update private.code_tries set failures = 0 where kind = 'backup_code';

-- A backup code does not trust the device, and cannot make new codes.
reset role; select tests.login_s('parent_a1', 'aal1', 'p-next');
select throws_ok($$select public.make_backup_codes()$$, 'PT403', 'mfa_required', 'mfa: a backup code sign-in cannot make new codes (needs the real code)');
select throws_ok($$select public.remember_this_phone('x')$$, 'PT403', null, 'mfa: a backup code sign-in cannot trust the device');

-- Signed out: nothing.
:anon
select throws_ok($$select public.use_backup_code('aaaa-bbbb-cccc')$$, '42501', null, 'mfa: signed-out visitors cannot try backup codes');

-- =====================================================================
-- mfa › remove needs password and current code
-- =====================================================================
reset role; select tests.login_s('parent_a1', 'aal1', 'p-next');
select throws_ok(format('select public.remove_authenticator(%L, %L)', tests.uid('factor:parent_a1'), 'Fake-parent-pass-2027'),
  'PT403', 'mfa_required', 'mfa › remove needs a current code (a backup code sign-in is not enough)');
reset role; select tests.login_s('parent_a1', 'aal2', 'p-code', '6 minutes');
select throws_ok(format('select public.remove_authenticator(%L, %L)', tests.uid('factor:parent_a1'), 'Fake-parent-pass-2027'),
  'PT403', 'reauth_required', 'mfa: remove needs a code from the last 5 minutes');
reset role; select tests.login_s('parent_a1', 'aal2', 'p-code');
select is(public.remove_authenticator(tests.uid('factor:parent_a1'), 'wrong-password-here') ->> 'error', 'password_wrong',
  'mfa › remove needs the password (a wrong one is refused)');
select is(public.remove_authenticator(tests.uid('factor:parent_a1'), 'Fake-parent-pass-2027') ->> 'error', 'wait',
  'mfa: growing wait after a wrong password');
select tests.wait_passes();
select throws_ok(format('select public.remove_authenticator(%L, %L)', tests.uid('factor:teacher_a1'), 'Fake-parent-pass-2027'),
  'PT404', 'not_found', 'mfa: nobody can remove another person''s authenticator');
select is(public.remove_authenticator(tests.uid('factor:parent_a1'), 'Fake-parent-pass-2027') ->> 'ok', 'true',
  'mfa: password and current code remove it');
:postgres
select is((select count(*)::int from auth.mfa_factors where id = tests.uid('factor:parent_a1')), 0, 'mfa: the authenticator is gone');
select is((select count(*)::int from private.mfa_backup_codes where user_id = tests.uid('parent_a1')), 0, 'mfa: its backup codes are gone too');
select ok(exists (select 1 from public.audit_log where actor_user_id = tests.uid('parent_a1') and note = 'Authenticator app removed'),
  'mfa: removing it is in the audit log');

-- Supabase Auth's own "remove factor" (it needs only a code) is refused
-- for a working authenticator; unfinished set-ups and whole-account
-- deletes are allowed.
select ok(private.factor_delete_refused('supabase_auth_admin', 'verified', tests.uid('teacher_a1')),
  'mfa: Supabase Auth cannot remove a working authenticator without the password');
select ok(not private.factor_delete_refused('supabase_auth_admin', 'unverified', tests.uid('teacher_a1')),
  'mfa: an unfinished set-up can still be removed');
select ok(not private.factor_delete_refused('supabase_auth_admin', 'verified', tests.uid('nobody-at-all')),
  'mfa: deleting a whole account removes its authenticator');
select ok(not private.factor_delete_refused('authenticator', 'verified', tests.uid('teacher_a1')),
  'mfa: the checked remove function (password and code) can remove it');
select ok(exists (select 1 from pg_trigger where tgname = 'scholarhelm_guard_factor_delete' and tgrelid = 'auth.mfa_factors'::regclass),
  'mfa: the guard is on Supabase Auth''s factor table');

-- =====================================================================
-- mfa › staff cannot remove required authenticator
-- =====================================================================
reset role; select tests.login_s('teacher_a1', 'aal2', 't-code');
select is((public.backup_codes_status() ->> 'required')::boolean, true, 'mfa: a teacher''s role needs the authenticator');
select throws_ok(format('select public.remove_authenticator(%L, %L)', tests.uid('factor:teacher_a1'), 'Fake-parent-pass-2027'),
  'PT403', 'not_allowed', 'mfa › staff cannot remove required authenticator (the last one)');
:postgres
select is((select count(*)::int from auth.mfa_factors where id = tests.uid('factor:teacher_a1')), 1, 'mfa: the teacher still has it');
-- Staff still need it on a new device (already enforced; confirmed here).
reset role; select tests.login_s('teacher_a1', 'aal1', 't-new');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), '[]')$$, 'PT403', null, 'mfa: staff without the code cannot enter marks');
select is((select m ->> 'mfa_rule' from jsonb_array_elements(public.my_context() -> 'memberships') m limit 1), 'once_per_device',
  'mfa: staff type the code once per new device');

-- =====================================================================
-- mfa › parent can choose not to use it
-- =====================================================================
reset role; select tests.login_s('parent_a2', 'aal1', 'p2');
select is((select bool_or((m ->> 'needs_mfa')::boolean) from jsonb_array_elements(public.my_context() -> 'memberships') m), false,
  'mfa › parent can choose not to use it (not required)');
select is((select m ->> 'mfa_rule' from jsonb_array_elements(public.my_context() -> 'memberships') m limit 1), 'optional', 'mfa: optional for parents');
select is((public.backup_codes_status() ->> 'required')::boolean, false, 'mfa: Settings says it is the parent''s choice');
select ok(rls.role_verified('parent'), 'mfa: a parent with no authenticator still reaches their data');
reset role; select tests.login_s('student_a1', 'aal1', 's1');
select is((select bool_or((m ->> 'needs_mfa')::boolean) from jsonb_array_elements(public.my_context() -> 'memberships') m), false,
  'mfa: optional for students too');

-- =====================================================================
-- reset › afterwards, sign out other sessions (feature 2)
-- =====================================================================
reset role;
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select tests.uid('session:' || s), tests.uid('parent_a2'), now(), now(), 'aal1'::auth.aal_level
  from unnest(array['r-here', 'r-other', 'r-later']) s;
insert into private.trusted_phones (id, user_id, token_hash, expires_at, kind) values
  (tests.uid('phone:r-other'), tests.uid('parent_a2'), extensions.digest('demo-phone-r-other', 'sha256'), now() + interval '30 days', 'remembered'),
  (tests.uid('phone:r-here'), tests.uid('parent_a2'), extensions.digest('demo-phone-r-here', 'sha256'), now() + interval '30 days', 'remembered');
insert into private.trusted_sessions (session_id, user_id, phone_id) values
  (tests.uid('session:r-other'), tests.uid('parent_a2'), tests.uid('phone:r-other')),
  (tests.uid('session:r-here'), tests.uid('parent_a2'), tests.uid('phone:r-here'));
select tests.login_s('parent_a2', 'aal1', 'r-here');
select is(public.sign_out_other_devices(), 2, 'reset › afterwards, sign out other sessions (two ended)');
reset role;
select is((select array_agg(id) from auth.sessions where user_id = tests.uid('parent_a2')), array[tests.uid('session:r-here')],
  'reset: only this sign-in is left');
select isnt((select revoked_at from private.trusted_phones where id = tests.uid('phone:r-other')), null,
  'reset: the other device is no longer trusted');
select is((select revoked_at from private.trusted_phones where id = tests.uid('phone:r-here')), null,
  'reset: this device stays trusted');
select ok(exists (select 1 from public.audit_log where actor_user_id = tests.uid('parent_a2') and action = 'sign_out'
  and note like 'Signed out of other devices%'), 'reset: written to the audit log');
select ok(not has_function_privilege('anon', 'public.sign_out_other_devices()', 'execute'), 'reset: not callable signed out');
set local role anon;
select throws_ok('select public.sign_out_other_devices()', '42501', null, 'reset: refused to the public key');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', tests.uid('parent_a2'), 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok('select public.sign_out_other_devices()', 'PT400', null, 'reset: a token with no sign-in id is refused');
reset role;

-- The typed 6-digit reset code is retired (the link replaces it).
select throws_ok($$select public.code_try_check('reset', 'someone')$$, 'PT400', null, 'reset: the old reset code counter is gone');
select throws_ok($$select public.code_try_record('reset', 'someone', false)$$, 'PT400', null, 'reset: nor can it be recorded');
select hasnt_function('public', 'reset_code_cancel', array['text'], 'reset: the old cancel function is gone');
select lives_ok($$select public.code_try_check('pin', 'demo-device')$$, 'reset: the PIN code waits still work');

-- =====================================================================
-- lockout (feature 4)
-- =====================================================================
reset role;
-- The Edge Function calls these with the service key.
select is((public.sign_in_check('parent_b@demo.invalid') ->> 'locked')::boolean, false, 'lockout: not locked to start with');
select is((select count(*)::int from (select public.sign_in_record('parent_b@demo.invalid', false) from generate_series(1, 4)) x), 4, 'lockout: four wrong passwords');
select is((public.sign_in_check('parent_b@demo.invalid') ->> 'locked')::boolean, false, 'lockout: four wrong passwords do not lock');
select is((public.sign_in_record(' Parent_B@demo.invalid ', false) ->> 'locked')::boolean, true,
  'lockout › fifth wrong password locks for 15 minutes (same address, any spacing or capitals)');
select ok((public.sign_in_check('parent_b@demo.invalid') ->> 'until')::timestamptz between now() + interval '14 minutes 59 seconds' and now() + interval '15 minutes 1 second',
  'lockout: locked for 15 minutes');
select is((select user_id from private.account_locks where subject = private.sign_in_subject('parent_b@demo.invalid')), tests.uid('parent_b'),
  'lockout: the lock knows the account, for the school admin');
select ok(exists (select 1 from public.audit_log where actor_user_id = tests.uid('parent_b') and action = 'security_alert'
  and note like 'Account locked for 15 minutes%'), 'lockout: written to the audit log');
-- An address with no account counts and locks exactly the same way.
select is((select count(*)::int from (select public.sign_in_record('nobody-here@demo.invalid', false), public.sign_in_record('parent_a2@demo.invalid', false)
  from generate_series(1, 4)) x), 4, 'lockout: four wrong tries each, for an unknown address and a real one');
select is(public.sign_in_record('nobody-here@demo.invalid', false) - 'until', public.sign_in_record('parent_a2@demo.invalid', false) - 'until',
  'lockout › unknown email gets the same answer (locked after five, like a real account)');
select is((public.sign_in_check('nobody-here@demo.invalid') ->> 'locked')::boolean, true, 'lockout: the unknown address is locked too');
-- A right password clears the count (only when not locked).
select public.sign_in_record('parent_a1@demo.invalid', false);
select public.sign_in_record('parent_a1@demo.invalid', true);
select is((select count(*)::int from private.sign_in_failures where subject = private.sign_in_subject('parent_a1@demo.invalid')), 0,
  'lockout: a right password clears the count');
-- Failures older than 15 minutes do not count.
insert into private.sign_in_failures (subject, failed_at)
select private.sign_in_subject('old-tries@demo.invalid'), now() - interval '16 minutes' from generate_series(1, 4);
select is((public.sign_in_record('old-tries@demo.invalid', false) ->> 'locked')::boolean, false, 'lockout: only tries in the last 15 minutes count');
select throws_ok($$select public.sign_in_record(null, false)$$, 'PT400', null, 'lockout: an empty address is refused');

-- The hook: no new password sign-in while locked, by any route.
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('parent_b'), 'authentication_method', 'password', 'claims', '{"sub":"x"}'::jsonb)) -> 'error' ->> 'http_code',
  '429', 'lockout: the token hook refuses a password sign-in while locked (even straight to Supabase Auth)');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('parent_b'), 'authentication_method', 'totp', 'claims', '{"sub":"x"}'::jsonb)),
  '{"claims": {"sub": "x"}}'::jsonb, 'lockout: other kinds of token (codes, refresh) are left alone');
select is(private.hook_custom_access_token(jsonb_build_object('user_id', tests.uid('parent_a1'), 'authentication_method', 'password', 'claims', '{"sub":"y"}'::jsonb)),
  '{"claims": {"sub": "y"}}'::jsonb, 'lockout: an account that is not locked signs in as usual, claims unchanged');
select ok(has_function_privilege('supabase_auth_admin', 'private.hook_custom_access_token(jsonb)', 'execute'), 'lockout: Supabase Auth can run the hook');

-- lockout › attempts table not readable from browser
select ok(not has_table_privilege('anon', 'private.sign_in_failures', 'select'), 'lockout › attempts table not readable from browser (signed out)');
select ok(not has_table_privilege('authenticated', 'private.sign_in_failures', 'select,insert,update,delete'), 'lockout: nor signed in');
select ok(not has_table_privilege('authenticated', 'private.account_locks', 'select,insert,update,delete'), 'lockout: nor the locks table');
select ok((select relrowsecurity from pg_class where oid = 'private.sign_in_failures'::regclass)
      and (select relrowsecurity from pg_class where oid = 'private.account_locks'::regclass), 'lockout: row security on both tables');
select ok(not has_function_privilege('anon', 'public.sign_in_record(text, boolean)', 'execute')
      and not has_function_privilege('authenticated', 'public.sign_in_record(text, boolean)', 'execute')
      and not has_function_privilege('authenticated', 'public.sign_in_check(text)', 'execute'), 'lockout: only the server can count or check');
select ok(not has_function_privilege('authenticated', 'private.hook_custom_access_token(jsonb)', 'execute'), 'lockout: the hook is not callable from the browser');
set local role authenticated;
select throws_ok('select count(*) from private.sign_in_failures', '42501', null, 'lockout: reading the attempts table is refused');
reset role;

-- lockout › admin sees and unlocks own school only
select tests.login('admin_a');
select is((select array_agg((x ->> 'user_id')::uuid) from jsonb_array_elements(public.locked_accounts(tests.uid('school_a'))) x), array[tests.uid('parent_a2')],
  'lockout: school A sees its own locked parent, not school B''s');
select throws_ok(format('select public.locked_accounts(%L)', tests.uid('school_b')), 'PT403', 'not_allowed', 'lockout: another school''s list is refused');
select throws_ok(format('select public.unlock_account(%L, %L)', tests.uid('school_a'), tests.uid('parent_b')), 'PT404', 'not_found',
  'lockout: an account of another school cannot be unlocked through your own school');
select throws_ok(format('select public.unlock_account(%L, %L)', tests.uid('school_b'), tests.uid('parent_b')), 'PT403', 'not_allowed',
  'lockout: nor through the other school');
reset role; select tests.login('admin_b');
select is((public.locked_accounts(tests.uid('school_b')) -> 0 ->> 'user_id')::uuid, tests.uid('parent_b'), 'lockout › admin sees and unlocks own school only (sees)');
select is(public.locked_accounts(tests.uid('school_b')) -> 0 ->> 'role', 'parent', 'lockout: with the role');
select ok(public.unlock_account(tests.uid('school_b'), tests.uid('parent_b')), 'lockout › admin sees and unlocks own school only (unlocks)');
select is(jsonb_array_length(public.locked_accounts(tests.uid('school_b'))), 0, 'lockout: the list is empty again');
select throws_ok(format('select public.unlock_account(%L, %L)', tests.uid('school_b'), tests.uid('parent_b')), 'PT404', null, 'lockout: unlocking twice says not locked');
reset role;
select is((public.sign_in_check('parent_b@demo.invalid') ->> 'locked')::boolean, false, 'lockout: the account can sign in again');
select ok(exists (select 1 from public.audit_log where school_id = tests.uid('school_b') and actor_user_id = tests.uid('admin_b')
  and row_id = tests.uid('parent_b')::text and note = 'Account unlocked by a school admin'), 'lockout: the unlock is in the audit log');
select tests.login('teacher_b');
select throws_ok(format('select public.locked_accounts(%L)', tests.uid('school_b')), 'PT403', 'not_allowed', 'lockout: a teacher cannot see the list');
reset role; select tests.login('admin_b', 'aal1');
select throws_ok(format('select public.locked_accounts(%L)', tests.uid('school_b')), 'PT403', 'not_allowed', 'lockout: an admin without the code cannot either');
reset role;

select * from finish();
rollback;
