-- Test 13: the owner's answers (second round). Authenticator code for
-- teachers and drivers (remembered phones), sign-out times, our own rate
-- limits, the absence-photo switch, and web-push devices.
begin;
\ir _fixture.sql
select * from no_plan();

-- A sign-in with its own session id (a new sign-in on the same account).
:postgres
create function tests.login_session(p_name text, p_aal text, p_session text) returns void language plpgsql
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
grant execute on function tests.login_session(text, text, text) to authenticated;

-- ---------------------------------------------------------------
-- Teachers: the code at every sign-in
-- ---------------------------------------------------------------
:login('teacher_a1', 'aal1');
:reader
select is((select count(*)::int from public.attendance_marks), 0, 'teacher without the code: reads no pupil records');
:unreader
:reader
select is((select count(*)::int from public.marks), 0, 'teacher without the code: reads no marks');
:unreader
select throws_ok($$select public.upsert_marks(tests.uid('assess_7a'), '[]')$$, 'PT403', null, 'teacher without the code: cannot enter marks');
select is((select (m ->> 'needs_mfa')::boolean from jsonb_array_elements(public.my_context() -> 'memberships') m), true,
          'teacher: the app is told the code is required');
-- Replaced 15 Dec 2026 (owner: the code only on the first sign-in on a new device): was 'every_sign_in'.
select is((select m ->> 'mfa_rule' from jsonb_array_elements(public.my_context() -> 'memberships') m), 'once_per_device',
          'teacher: the code on the first sign-in on a new device');
:login('teacher_a1');
:reader
select ok((select count(*)::int from public.marks) > 0, 'teacher with the code: reads their pupils'' marks');
:unreader

-- ---------------------------------------------------------------
-- Drivers: the code once per phone, remembered for 30 days
-- ---------------------------------------------------------------
select tests.login_session('driver_a', 'aal1', 'drv1');
select is(public.driver_on_route(), false, 'driver without the code: not treated as on route');
select is(jsonb_array_length(public.home_driver(tests.uid('school_a')) -> 'routes'), 0, 'driver without the code: sees no route');
select throws_ok($$select public.start_trip(tests.uid('route_a1'))$$, 'PT403', 'not_allowed', 'driver without the code: cannot start the route');
select is((select m ->> 'mfa_rule' from jsonb_array_elements(public.my_context() -> 'memberships') m), 'once_per_device',
          'driver: the app is told it is once per device');
select throws_ok($$select public.remember_this_phone('Test phone')$$, 'PT403', 'mfa_required', 'a phone is remembered only after the code');

-- A trusted device counts only while the person has a working authenticator.
:postgres
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values (gen_random_uuid(), tests.uid('driver_a'), 'Demo authenticator', 'totp', 'verified', now(), now(), 'DEMO');
-- The driver confirms with the code on this phone, and it is remembered.
select tests.login_session('driver_a', 'aal2', 'drv2');
create temp table phone13 on commit drop as select public.remember_this_phone('Test phone') as r;
select ok((select r ->> 'token' from phone13) ~ '^[0-9a-f]{64}$', 'remembered: the phone gets a 64-character secret');
-- Replaced 15 Dec 2026: was 30 days; now a year after the device was last used for a sign-in.
select ok((select (r ->> 'expires_at')::timestamptz from phone13) between now() + interval '364 days' and now() + interval '366 days',
          'remembered: for a year after last use');
:postgres
select is((select count(*)::int from private.trusted_phones where token_hash = extensions.digest((select r ->> 'token' from phone13), 'sha256')), 1,
          'only a fingerprint of the secret is stored');
select is((select count(*)::int from private.trusted_phones where token_hash::text like '%' || (select r ->> 'token' from phone13) || '%'), 0,
          'the secret itself is not stored');
select ok(exists (select 1 from public.audit_log where note = 'Device trusted after the authenticator code'), 'remembering a phone is audited');

-- Later: a new sign-in on the same phone, without the code.
select tests.login_session('driver_a', 'aal1', 'drv3');
select is(public.use_remembered_phone((select r ->> 'token' from phone13)), true, 'remembered phone: recognised');
select is((public.my_context() ->> 'remembered_phone')::boolean, true, 'remembered phone: the app is told');
select is(jsonb_array_length(public.home_driver(tests.uid('school_a')) -> 'routes'), 1, 'remembered phone: the driver sees the route');
select lives_ok($$select public.start_trip(tests.uid('route_a1'))$$, 'remembered phone: the driver starts the route, no code needed');
select is(public.driver_on_route(), true, 'driver_on_route: true while the route runs');

-- Someone else's secret, or a made-up one, does nothing.
select tests.login_session('driver_a', 'aal1', 'drv4');
select is(public.use_remembered_phone(repeat('ab', 32)), false, 'a made-up secret is refused');
select is(public.use_remembered_phone('not-hex'), false, 'a malformed secret is refused');
select throws_ok($$select public.start_trip(tests.uid('route_a1'))$$, 'PT403', 'not_allowed', 'that sign-in still cannot drive');
select tests.login_session('parent_a1', 'aal1', 'p1');
select is(public.use_remembered_phone((select r ->> 'token' from phone13)), false, 'another person cannot use the driver''s phone secret');

-- Expired after 30 days.
:postgres
update private.trusted_phones set expires_at = now() - interval '1 minute' where user_id = tests.uid('driver_a');
select tests.login_session('driver_a', 'aal1', 'drv3');
select is(jsonb_array_length(public.home_driver(tests.uid('school_a')) -> 'routes'), 0, 'after 30 days: the code is needed again');
select is(public.use_remembered_phone((select r ->> 'token' from phone13)), false, 'after 30 days: the secret is refused');

-- "Forget my phones".
:postgres
update private.trusted_phones set expires_at = now() + interval '1 day' where user_id = tests.uid('driver_a');
select tests.login_session('driver_a', 'aal1', 'drv3');
select is(jsonb_array_length(public.my_remembered_phones()), 1, 'the driver sees their remembered phone');
select is(public.forget_my_phones(), 1, 'the driver forgets it');
select is(jsonb_array_length(public.home_driver(tests.uid('school_a')) -> 'routes'), 0, 'forgotten: this sign-in needs the code again');

-- Replaced 15 Dec 2026: every person's device can now be trusted (was drivers only).
select tests.login_session('teacher_a1', 'aal2', 't1');
select lives_ok($$select public.remember_this_phone()$$, 'a teacher''s device is trusted after the code too');

-- ---------------------------------------------------------------
-- Sign-out times: removed (owner, 15 Dec 2026: stay signed in until
-- "Sign out"). Replaced: the app is sent no sign-out time at all.
-- ---------------------------------------------------------------
:login('student_a1', 'aal1');
select is((select count(*)::int from jsonb_array_elements(public.my_context() -> 'memberships') m where m -> 'settings' ? 'timeout_minutes'), 0,
          'students: no sign-out time');
:login('parent_a1');
select is((select count(*)::int from jsonb_array_elements(public.my_context() -> 'memberships') m where m -> 'settings' ? 'timeout_minutes'), 0,
          'families: no sign-out time');
:login('teacher_a1');
select is((select count(*)::int from jsonb_array_elements(public.my_context() -> 'memberships') m where m -> 'settings' ? 'timeout_minutes'), 0,
          'teachers: no sign-out time');
:login('admin_a');
select is((select count(*)::int from jsonb_array_elements(public.my_context() -> 'memberships') m where m -> 'settings' ? 'timeout_minutes'), 0,
          'admins: no sign-out time');

-- ---------------------------------------------------------------
-- Our own rate limits on changes made through the API
-- ---------------------------------------------------------------
:postgres
select is((select max_hits from private.rate_limit_rules where fn = '*'), 120, 'every change: at most 120 a minute per person');
:login('driver_a');
do $$ begin perform set_config('request.path', '/rpc/raise_sos', true); end $$;
select lives_ok($$select api_guard.pre_request()$$, 'SOS 1 of 5 in 10 minutes');
do $$ begin perform api_guard.pre_request() from generate_series(1, 4); end $$;
select throws_ok($$select api_guard.pre_request()$$, 'PT429', 'rate_limited', 'SOS: the 6th in 10 minutes is refused');
do $$ begin perform set_config('request.path', '/rpc/use_remembered_phone', true); end $$;
do $$ begin perform api_guard.pre_request() from generate_series(1, 10); end $$;
select throws_ok($$select api_guard.pre_request()$$, 'PT429', 'rate_limited', 'remembered-phone tries: the 11th in an hour is refused');
:login('parent_a2');
do $$ begin perform set_config('request.path', '/rpc/send_message', true); end $$;
do $$ begin perform api_guard.pre_request() from generate_series(1, 120); end $$;
select throws_ok($$select api_guard.pre_request()$$, 'PT429', 'rate_limited', 'any change: the 121st in a minute is refused');
:login('parent_b');
select lives_ok($$select api_guard.pre_request()$$, 'the limit is per person: someone else is not affected');
:postgres
select is((select setting from pg_db_role_setting s, unnest(s.setconfig) setting
            where s.setrole = 'authenticator'::regrole and setting like 'pgrst.db_pre_request=%'),
          'pgrst.db_pre_request=api_guard.pre_request', 'the API runs the check before every request');

-- ---------------------------------------------------------------
-- Absence photos: the attorney's sign-off, then the school admin
-- ---------------------------------------------------------------
:postgres
update public.app_settings set absence_photos_attorney_signoff_at = null, absence_photos_attorney_signoff_by = null;
:login('admin_a');
select is(public.absence_photos_status(tests.uid('school_a')) ->> 'attorney_signed_off', 'false', 'photos: no sign-off yet');
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), true)$$, 'PT403', 'feature_off',
                 'photos: the admin cannot switch them on before the attorney''s sign-off');
:postgres
update public.app_settings set absence_photos_attorney_signoff_at = now(), absence_photos_attorney_signoff_by = 'Attorney (test)';
:login('teacher_a1');
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), true)$$, 'PT403', 'not_allowed', 'photos: a teacher cannot switch them on');
:login('admin_b');
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), true)$$, 'PT403', 'not_allowed', 'photos: nor another school''s admin');
:login('admin_a', 'aal1');
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), true)$$, 'PT403', 'not_allowed', 'photos: nor the admin without the code');
:login('admin_a');
select is(public.set_absence_photos(tests.uid('school_a'), true), true, 'photos: after the sign-off, the admin switches them on');
select is(public.absence_photos_enabled(tests.uid('school_a')), true, 'photos: on for this school');
select is(public.absence_photos_enabled(tests.uid('school_b')), false, 'photos: still off for other schools');
:postgres
select ok(exists (select 1 from public.audit_log where note = 'Absence-note photos switched on' and school_id = tests.uid('school_a')),
          'photos: switching on is audited');
update public.app_settings set absence_photos_attorney_signoff_at = null;
select is(public.absence_photos_enabled(tests.uid('school_a')), false, 'photos: withdrawing the sign-off switches them off everywhere');

-- ---------------------------------------------------------------
-- Web push devices
-- ---------------------------------------------------------------
:login('parent_a1');
select lives_ok($$select public.save_push_subscription('https://push.example.invalid/abc', repeat('k', 40), repeat('a', 16))$$,
                'push: a parent saves this device');
select throws_ok($$select public.save_push_subscription('http://insecure.example.invalid/x', repeat('k', 40), repeat('a', 16))$$,
                 'PT400', 'invalid_input', 'push: only https addresses');
select is((select count(*)::int from public.push_subscriptions), 1, 'push: the parent sees their own device');
:login('parent_a2');
select is((select count(*)::int from public.push_subscriptions), 0, 'push: nobody else sees it');
select throws_ok($$select p256dh from public.push_subscriptions$$, '42501', null, 'push: the device keys are never readable');
:login('parent_a1');
select is(public.remove_push_subscription('https://push.example.invalid/abc'), true, 'push: the parent removes it');

select * from finish();
rollback;
