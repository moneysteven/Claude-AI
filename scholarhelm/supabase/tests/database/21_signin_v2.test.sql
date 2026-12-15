-- Test 21: sign-in v2 (owner, 15 December 2026): stay signed in, the
-- authenticator code only on a new device (trusted devices recognised by
-- the server), and Devices signed in.
begin;
\ir _fixture.sql
select * from no_plan();

-- A sign-in with its own session id, as Supabase's token carries it.
:postgres
create function tests.login_as(p_name text, p_aal text, p_session text) returns void language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', tests.uid(p_name), 'role', 'authenticated', 'aal', p_aal,
    'session_id', tests.uid('session:' || p_session),
    'amr', json_build_array(json_build_object('method', case when p_aal = 'aal2' then 'totp' else 'password' end,
                                              'timestamp', extract(epoch from now())::bigint)))::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function tests.login_as(text, text, text) to authenticated;

-- The teacher has a working authenticator (DEMO).
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values (tests.uid('factor:teacher_a1'), tests.uid('teacher_a1'), 'Demo authenticator', 'totp', 'verified', now(), now(), 'DEMO');
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select tests.uid('session:' || s), tests.uid('teacher_a1'), now(), now(), a::auth.aal_level
  from (values ('t-new', 'aal1'), ('t-code', 'aal2'), ('t-later', 'aal1'), ('t-other', 'aal1')) v(s, a);

-- =====================================================================
-- mfa › trusted device recognised by server, not browser flag
-- =====================================================================
-- First sign-in on a new device, password only: nothing opens.
reset role; select tests.login_as('teacher_a1', 'aal1', 't-new');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa › new device: password only is not enough');
select is((public.my_context() ->> 'remembered_phone')::boolean, false, 'mfa: new device is not trusted');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), '[]')$$, 'PT403', null, 'mfa: new device cannot enter marks');
select throws_ok($$select public.remember_this_phone('Demo phone')$$, 'PT403', 'mfa_required', 'mfa: a device is trusted only after the code');

-- The code is typed: the device is trusted.
reset role; select tests.login_as('teacher_a1', 'aal2', 't-code');
create temp table dev21 on commit drop as select public.remember_this_phone('iPhone, Safari') as r;
select ok((select r ->> 'token' from dev21) ~ '^[0-9a-f]{64}$', 'mfa: the device gets a 64-character secret, once');
:postgres
select is((select count(*)::int from private.trusted_phones where user_id = tests.uid('teacher_a1') and kind = 'remembered'
             and token_hash = extensions.digest((select r ->> 'token' from dev21), 'sha256')), 1,
          'mfa: only a fingerprint of the secret is kept on the server');

-- A later sign-in on the same device, password only.
reset role; select tests.login_as('teacher_a1', 'aal1', 't-later');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: before the device answers, the sign-in is not confirmed');
-- A browser flag alone: a made-up secret, or no secret, changes nothing.
select is(public.use_remembered_phone(repeat('0', 64)), false, 'mfa › trusted device recognised by server, not browser flag (made-up secret refused)');
select is((public.my_context() ->> 'remembered_phone')::boolean, false, 'mfa: still not trusted after a made-up secret');
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), '[]')$$, 'PT403', null, 'mfa: still cannot enter marks');
-- The device's real secret: the server links this sign-in to the device.
select is(public.use_remembered_phone((select r ->> 'token' from dev21)), true, 'mfa: the real device secret is recognised');
select is((public.my_context() ->> 'remembered_phone')::boolean, true, 'mfa: the server says this sign-in is on a trusted device');
select is((public.my_context() ->> 'mfa')::boolean, true, 'mfa: the sign-in counts as confirmed (server-side aal2)');
select lives_ok($$select public.upsert_marks(tests.uid('assess_7a'), '[]')$$, 'mfa: trusted device can enter marks with no code');
:reader
select ok((select count(*)::int from public.marks) > 0, 'mfa: read rules open on the trusted device');
:unreader
-- A trusted-device sign-in cannot trust further devices: that needs a real code.
select throws_ok($$select public.remember_this_phone('Another')$$, 'PT403', 'mfa_required', 'mfa: trusting a device needs a real code');

-- The same secret on another sign-in of another person does nothing.
reset role; select tests.login_as('admin_a', 'aal1', 'a-x');
select is(public.use_remembered_phone((select r ->> 'token' from dev21)), false, 'mfa: another person cannot use the device secret');

-- No working authenticator: the trusted device no longer counts (staff must keep one).
:postgres
update auth.mfa_factors set status = 'unverified' where id = tests.uid('factor:teacher_a1');
reset role; select tests.login_as('teacher_a1', 'aal1', 't-later');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: without a working authenticator, a trusted device does not count');
:postgres
update auth.mfa_factors set status = 'verified' where id = tests.uid('factor:teacher_a1');

-- A different sign-in that never showed the secret is not trusted.
reset role; select tests.login_as('teacher_a1', 'aal1', 't-other');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: a sign-in on another device still needs the code');

-- Ending the sign-in removes its link; the device stays trusted.
:postgres
delete from auth.sessions where id = tests.uid('session:t-later');
select is((select count(*)::int from private.trusted_sessions where session_id = tests.uid('session:t-later')), 0,
          'mfa: when a sign-in ends, its link to the device goes');
select is((select count(*)::int from private.trusted_phones where user_id = tests.uid('teacher_a1') and kind = 'remembered' and revoked_at is null), 1,
          'mfa: the device stays trusted for the next sign-in');

-- Forgetting the devices ends trust at once.
insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (tests.uid('session:t-again'), tests.uid('teacher_a1'), now(), now(), 'aal1');
reset role; select tests.login_as('teacher_a1', 'aal1', 't-again');
select is(public.use_remembered_phone((select r ->> 'token' from dev21)), true, 'mfa: signing in again on the device needs no code');
select is(public.forget_my_phones(), 1, 'mfa: forget my devices');
select is((public.my_context() ->> 'mfa')::boolean, false, 'mfa: once forgotten, the code is needed again');

-- =====================================================================
-- unlock › the key is kept on the server, released only to the Edge Function
-- =====================================================================
:postgres
insert into auth.sessions (id, user_id, created_at, updated_at, aal, user_agent) values
  (tests.uid('session:p-phone'), tests.uid('parent_a1'), now() - interval '40 days', now() - interval '2 days', 'aal1',
   'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
  (tests.uid('session:p-laptop'), tests.uid('parent_a1'), now() - interval '10 days', now() - interval '1 day', 'aal1',
   'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36');
reset role; select tests.login_as('parent_a1', 'aal1', 'p-phone');
select is((public.unlock_begin() ->> 'session_id')::uuid, tests.uid('session:p-phone'), 'unlock: turning on is tied to this sign-in');
select throws_ok($$select public.unlock_save(tests.uid('parent_a1'), tests.uid('session:p-phone'), 'AAAAAAAAAAAAAAAAAAAAAA', repeat('A', 124), -7)$$,
  '42501', null, 'unlock: the browser cannot store a key itself');
select throws_ok($$select public.unlock_challenge(gen_random_uuid())$$, '42501', null, 'unlock: the browser cannot ask for a challenge directly');
select throws_ok($$select public.unlock_finish(gen_random_uuid(), 'x', true)$$, '42501', null, 'unlock: the browser cannot release a key');
reset role; set local role service_role;
create temp table unl21 on commit drop as
  select public.unlock_save(tests.uid('parent_a1'), tests.uid('session:p-phone'), 'AAAAAAAAAAAAAAAAAAAAAA', repeat('A', 124), -7, 'iPhone') as r;
select is(octet_length(decode((select r ->> 'wrapping_key' from unl21), 'base64')), 32, 'unlock: a 256-bit wrapping key');
create temp table ch21 on commit drop as select public.unlock_challenge((select r ->> 'device_id' from unl21)::uuid) as c;
select ok((select c ->> 'nonce' from ch21) ~ '^[0-9a-f]{64}$', 'unlock: a one-time challenge');
select is(public.unlock_finish((select r ->> 'device_id' from unl21)::uuid, (select c ->> 'nonce' from ch21), false) ->> 'error', 'bad_signature',
  'unlock: a wrong signature gets no key');
select is(public.unlock_finish((select r ->> 'device_id' from unl21)::uuid, (select c ->> 'nonce' from ch21), true) ->> 'error', 'challenge_expired',
  'unlock: a challenge is used once');
select tests.wait_passes();
create temp table ch21b on commit drop as select public.unlock_challenge((select r ->> 'device_id' from unl21)::uuid) as c;
select is(public.unlock_finish((select r ->> 'device_id' from unl21)::uuid, (select c ->> 'nonce' from ch21b), true) ->> 'wrapping_key',
  (select r ->> 'wrapping_key' from unl21), 'unlock: a checked signature releases the key');

-- =====================================================================
-- devices › list shows this device
-- =====================================================================
reset role; select tests.login_as('parent_a1', 'aal1', 'p-phone');
select is(jsonb_array_length(public.my_devices()), 2, 'devices › list shows this device (and only the person''s own)');
select is((public.my_devices() -> 0 ->> 'this_device')::boolean, true, 'devices: this device first');
select ok((public.my_devices() -> 0 ->> 'user_agent') like '%iPhone%', 'devices: the device is described from its browser');
select is((public.my_devices() -> 0 ->> 'unlock')::boolean, true, 'devices: unlock shown as on');
select is((select count(*)::int from jsonb_array_elements(public.my_devices()) d where d ? 'ip'), 0, 'devices: no internet address');
select is((select count(*)::int from public.list_my_sessions() where ip is not null), 0, 'devices: the older list gives no internet address either');

-- =====================================================================
-- devices › sign out one device
-- =====================================================================
select throws_ok($$select public.sign_out_device(tests.uid('session:t-code'))$$, 'PT404', 'not_found', 'devices: cannot sign out another person''s device');
-- The laptop is the one to sign out; the phone signs it out.
:postgres
insert into private.trusted_phones (id, user_id, kind, token_hash, expires_at) values
  (tests.uid('dev:laptop'), tests.uid('parent_a1'), 'remembered', extensions.digest('laptop', 'sha256'), now() + interval '1 year');
insert into private.trusted_sessions (session_id, user_id, phone_id) values (tests.uid('session:p-laptop'), tests.uid('parent_a1'), tests.uid('dev:laptop'));
insert into auth.refresh_tokens (token, user_id, revoked, created_at, updated_at, session_id, instance_id)
values ('laptop-refresh-demo', tests.uid('parent_a1')::text, false, now(), now(), tests.uid('session:p-laptop'), '00000000-0000-0000-0000-000000000000');
reset role; select tests.login_as('parent_a1', 'aal1', 'p-phone');
select lives_ok($$select public.sign_out_device(tests.uid('session:p-laptop'))$$, 'devices › sign out one device');
:postgres
select is((select count(*)::int from auth.sessions where id = tests.uid('session:p-laptop')), 0, 'devices: that sign-in is ended on the server');
select is((select count(*)::int from auth.refresh_tokens where token = 'laptop-refresh-demo'), 0, 'devices: its refresh token is gone');
select isnt((select revoked_at from private.trusted_phones where id = tests.uid('dev:laptop')), null, 'devices: its trusted-device record is forgotten');
select is((select count(*)::int from auth.sessions where id = tests.uid('session:p-phone')), 1, 'devices: this device stays signed in');
select ok(exists (select 1 from public.audit_log where note = 'Signed out one device' and actor_user_id = tests.uid('parent_a1')), 'devices: audited');
-- Signing out the phone itself deletes its unlock key.
reset role; select tests.login_as('parent_a1', 'aal1', 'p-phone');
select lives_ok($$select public.sign_out_device(tests.uid('session:p-phone'))$$, 'devices: sign out this device');
:postgres
select is((select wrapping_key from private.trusted_phones where id = (select r ->> 'device_id' from unl21)::uuid), null,
  'devices: the unlock key of a signed-out device is deleted');

-- =====================================================================
-- devices › sign out of all devices
-- =====================================================================
insert into auth.sessions (id, user_id, created_at, updated_at, aal) values
  (tests.uid('session:p2-a'), tests.uid('parent_a2'), now(), now(), 'aal1'),
  (tests.uid('session:p2-b'), tests.uid('parent_a2'), now(), now(), 'aal1');
reset role; select tests.login_as('parent_a2', 'aal1', 'p2-a');
select is(public.sign_out_everywhere(), 2, 'devices › sign out of all devices');
:postgres
select is((select count(*)::int from auth.sessions where user_id = tests.uid('parent_a2')), 0, 'devices: no sign-in left');

-- =====================================================================
-- devices › admin signs staff out
-- =====================================================================
insert into auth.sessions (id, user_id, created_at, updated_at, aal) values
  (tests.uid('session:t1-x'), tests.uid('teacher_a1'), now(), now(), 'aal1'),
  (tests.uid('session:tb-x'), tests.uid('teacher_b'), now(), now(), 'aal1'),
  (tests.uid('session:pa1-x'), tests.uid('parent_a1'), now(), now(), 'aal1');
:login('admin_a');
select ok(public.admin_sign_out_staff(tests.uid('m:teacher_a1')) >= 1, 'devices › admin signs staff out');
:postgres
select is((select count(*)::int from auth.sessions where user_id = tests.uid('teacher_a1')), 0, 'devices: the teacher is signed out everywhere');
select is((select count(*)::int from private.trusted_phones where user_id = tests.uid('teacher_a1') and kind = 'remembered' and revoked_at is null), 0,
  'devices: the teacher''s trusted devices are forgotten');
select ok(exists (select 1 from public.audit_log where school_id = tests.uid('school_a') and row_id = tests.uid('m:teacher_a1')::text
                    and note like 'Admin signed a staff member out of all devices%'), 'devices: the admin sign-out is audited');

-- =====================================================================
-- devices › admin cannot sign out another school's staff
-- =====================================================================
:login('admin_a');
select throws_ok($$select public.admin_sign_out_staff(tests.uid('m:teacher_b'))$$, 'PT403', 'not_allowed',
  'devices › admin cannot sign out another school''s staff');
select throws_ok($$select public.admin_sign_out_staff(tests.uid('m:parent_a1'))$$, 'PT403', 'not_allowed',
  'devices: admin cannot sign out a family');
:login('admin_a', 'aal1');
select throws_ok($$select public.admin_sign_out_staff(tests.uid('m:teacher_a2'))$$, 'PT403', 'not_allowed',
  'devices: an admin without the code (or a trusted device) cannot');
:login('teacher_a2');
select throws_ok($$select public.admin_sign_out_staff(tests.uid('m:teacher_a1'))$$, 'PT403', 'not_allowed',
  'devices: a teacher cannot');
:postgres
select is((select count(*)::int from auth.sessions where user_id = tests.uid('teacher_b')), 1, 'devices: the other school''s teacher stays signed in');
select is((select count(*)::int from auth.sessions where id = tests.uid('session:pa1-x')), 1, 'devices: the family stays signed in');

select * from finish();
rollback;
