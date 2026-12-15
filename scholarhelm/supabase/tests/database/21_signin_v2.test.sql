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

select * from finish();
rollback;
