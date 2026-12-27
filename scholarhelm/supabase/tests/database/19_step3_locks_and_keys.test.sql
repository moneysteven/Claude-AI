-- Test 19: Step 3, locks and keys (server parts).
-- Names follow the acceptance tests in docs/PHASES.md, step 3.
begin;
\ir _fixture.sql
select * from no_plan();

-- A sign-in (Supabase session) for each person used below, so session
-- based checks (PIN, sign out everywhere) have something real to end.
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select tests.uid('session:' || n), tests.uid(n), now(), now(), 'aal2'
  from unnest(array['parent_a1', 'parent_a2', 'admin_a', 'teacher_a1']) n;

-- =====================================================================
-- reauth › settings function refuses stale sign-in
-- =====================================================================
select tests.login('admin_a', 'aal2', '10 minutes');
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"letter":"A","min_percent":50},{"letter":"F","min_percent":0}]')$$,
  'PT403', 'reauth_required', 'reauth › settings function refuses stale sign-in');
select throws_ok($$select public.set_incident_categories(tests.uid('school_a'), array['Fighting'])$$,
  'PT403', 'reauth_required', 'reauth: incident types refuse a stale sign-in');
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), true)$$,
  'PT403', 'reauth_required', 'reauth: absence photo switch refuses a stale sign-in');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0, -76.8, 'Gate')$$,
  'PT403', 'reauth_required', 'reauth: school map pin refuses a stale sign-in');
select throws_ok($$select public.set_school_brand(tests.uid('school_a'), null)$$,
  'PT403', 'reauth_required', 'reauth: school crest refuses a stale sign-in');
select throws_ok($$select public.upload_check('crest', tests.uid('school_a'))$$,
  'PT403', 'reauth_required', 'reauth: crest upload refuses a stale sign-in');
select tests.login('admin_a', 'aal2', '4 minutes');
select lives_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"letter":"A","min_percent":50},{"letter":"F","min_percent":0}]')$$,
  'reauth: a sign-in 4 minutes old is fresh enough');

-- Staff: a fresh password is not enough, the authenticator code must be fresh.
:postgres
select set_config('request.jwt.claims', json_build_object('sub', tests.uid('admin_a'), 'role', 'authenticated', 'aal', 'aal2',
  'session_id', tests.uid('session:admin_a'),
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now() - interval '1 hour')::bigint),
                          json_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint)))::text, true);
select set_config('role', 'authenticated', true);
select throws_ok($$select public.set_grading_scale(tests.uid('school_a'), '[{"letter":"A","min_percent":50},{"letter":"F","min_percent":0}]')$$,
  'PT403', 'reauth_required', 'reauth: staff need a fresh authenticator code, not just a fresh password');
-- A token with no amr at all, or a time in the future, is not fresh.
:postgres
select set_config('request.jwt.claims', json_build_object('sub', tests.uid('admin_a'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
select set_config('role', 'authenticated', true);
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), false)$$,
  'PT403', 'reauth_required', 'reauth: a token without sign-in times is refused');
:postgres
select set_config('request.jwt.claims', json_build_object('sub', tests.uid('admin_a'), 'role', 'authenticated', 'aal', 'aal2',
  'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', extract(epoch from now() + interval '1 day')::bigint)))::text, true);
select set_config('role', 'authenticated', true);
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), false)$$,
  'PT403', 'reauth_required', 'reauth: a sign-in time in the future is refused');
:postgres
select set_config('request.jwt.claims', json_build_object('sub', tests.uid('admin_a'), 'role', 'authenticated', 'aal', 'aal2',
  'amr', '[{"method":"totp","timestamp":"soon"}]'::json)::text, true);
select set_config('role', 'authenticated', true);
select throws_ok($$select public.set_absence_photos(tests.uid('school_a'), false)$$,
  'PT403', 'reauth_required', 'reauth: a malformed sign-in time is refused');

-- Sign-in method changes: a phone PIN and a remembered phone.
select tests.login('parent_a1', 'aal1', '6 minutes');
select throws_ok($$select public.pin_begin()$$, 'PT403', 'reauth_required', 'pin › setting a pin needs fresh sign-in');
select tests.login('teacher_a2', 'aal2', '6 minutes');
select throws_ok($$select public.remember_this_phone('Staff phone')$$, 'PT403', 'reauth_required',
  'reauth: remembering a phone refuses a stale sign-in');

-- =====================================================================
-- lockout › growing delay after wrong codes
-- =====================================================================
:login('parent_b');
select is(public.accept_guardian_invite('ZZZZZ-ZZZZZ') ->> 'linked', 'false', 'lockout: a wrong code links nothing');
select is((public.accept_guardian_invite('ZZZZZ-ZZZZY') ->> 'wait_seconds')::int, 1,
  'lockout › growing delay after wrong codes (the next try must wait)');
:postgres
select is(private.code_try_wait('guardian_code', tests.uid('parent_b')::text), 1, 'lockout: one wrong code, a 1 second wait');
select is((private.code_try_failed('test', 'x') ->> 'wait_seconds')::int, 1, 'lockout: first wrong try waits 1 s');
select is((private.code_try_failed('test', 'x') ->> 'wait_seconds')::int, 2, 'lockout: second wrong try waits 2 s');
select is((private.code_try_failed('test', 'x') ->> 'wait_seconds')::int, 4, 'lockout: third wrong try waits 4 s');
select is((private.code_try_failed('test', 'x') ->> 'wait_seconds')::int, 8, 'lockout: fourth wrong try waits 8 s');
select is(private.code_try_failed('test', 'x') ->> 'new_code_needed', 'true', 'lockout: after five wrong tries a new code is needed');
select is((select max((private.code_try_failed('test', 'x') ->> 'wait_seconds')::int) from generate_series(1, 20)), 900,
  'lockout: the wait never goes past 15 minutes');
select is((select count(*)::int from private.code_tries where kind = 'test' and wait_until > now() + interval '16 minutes'), 0,
  'lockout: never a hard lock (the wait always ends)');
select lives_ok($$select private.code_try_ok('test', 'x')$$, 'lockout: a right code clears the wrong tries');
select is(private.code_try_wait('test', 'x'), 0, 'lockout: after a right code there is no wait');
update private.code_tries set last_failure_at = now() - interval '2 days', wait_until = now() + interval '1 hour'
 where kind = 'guardian_code';
select is(private.code_try_wait('guardian_code', tests.uid('parent_b')::text), 0, 'lockout: wrong tries are forgotten after a day');
-- The service-only versions used by the Edge Functions.
select throws_ok($$select public.code_try_check('anything', 'x')$$, 'PT400', 'invalid_input', 'lockout: only known code kinds');
select is((public.code_try_record('setup', 'someone', false) ->> 'failures')::int, 1, 'lockout: set-up codes are counted per account');
select is(public.code_try_check('setup', 'someone'), 1, 'lockout: and wait the same way');
:login('parent_b');
select throws_ok($$select public.code_try_record('setup', 'someone', true)$$, '42501', null,
  'lockout: the browser cannot clear its own wrong tries');

-- =====================================================================
-- pin › (server parts)
-- =====================================================================
select tests.login('parent_a1', 'aal1');
select is(public.pin_begin() ->> 'session_id', tests.uid('session:parent_a1')::text, 'pin: a fresh sign-in may set a PIN');
select throws_ok($$select public.pin_save(tests.uid('parent_a1'), tests.uid('session:parent_a1'), repeat('A', 120), 'scrypt$65536$8$1$c2FsdA==$aGFzaA==')$$,
  '42501', null, 'pin: the browser cannot store a PIN itself');
select throws_ok($$select public.pin_challenge(gen_random_uuid())$$, '42501', null, 'pin: the browser cannot ask for the PIN hash');
select throws_ok($$select public.pin_finish(gen_random_uuid(), 'x', true)$$, '42501', null, 'pin: the browser cannot unlock without the check');
select throws_ok($$select * from private.trusted_phones$$, '42501', null, 'pin: the PIN table cannot be read from the browser');
:login('teacher_a1', 'aal1');
select throws_ok($$select public.pin_begin()$$, 'PT403', 'mfa_required', 'pin: staff need the authenticator code to set a PIN');

-- The Edge Function's part, with the service key.
reset role;
set local role service_role;
create temp table pin19 on commit drop as
  select public.pin_save(tests.uid('parent_a1'), tests.uid('session:parent_a1'), repeat('B', 120),
                         'scrypt$65536$8$1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaA==', 'Test phone') as r;
reset role;
select ok(length(decode((select r ->> 'wrapping_key' from pin19), 'base64')) = 32, 'pin: a 256-bit wrapping key is made');
select is((select count(*)::int from private.trusted_phones where user_id = tests.uid('parent_a1') and kind = 'pin' and pin_hash like 'scrypt$65536$8$1$%'), 1,
  'pin › stored only as a slow hash on the server');
set local role service_role;
select throws_ok($$select public.pin_save(tests.uid('parent_a1'), gen_random_uuid(), repeat('C', 120), 'scrypt$1$1$1$a$b')$$,
  'PT401', 'not_signed_in', 'pin: only for a sign-in that exists');
-- Four wrong PINs: each needs a new challenge, and the wait grows.
create temp table ch on commit drop as select public.pin_challenge(((select r ->> 'device_id' from pin19))::uuid) as c;
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, 'not-the-nonce', true) ->> 'error', 'challenge_expired',
  'pin: an unlock without the right challenge is refused');
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, (select c ->> 'nonce' from ch), false) ->> 'tries_left', '4',
  'pin: first wrong PIN, 4 tries left');
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, (select c ->> 'nonce' from ch), true) ->> 'error', 'challenge_expired',
  'pin: a challenge works only once');
select is(public.pin_challenge((select r ->> 'device_id' from pin19)::uuid) ->> 'error', 'wait',
  'pin: no new challenge while the wait runs');
select tests.wait_passes();
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, public.pin_challenge((select r ->> 'device_id' from pin19)::uuid) ->> 'nonce', false) ->> 'tries_left', '3', 'pin: second wrong PIN');
select tests.wait_passes();
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, public.pin_challenge((select r ->> 'device_id' from pin19)::uuid) ->> 'nonce', false) ->> 'tries_left', '2', 'pin: third wrong PIN');
select tests.wait_passes();
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, public.pin_challenge((select r ->> 'device_id' from pin19)::uuid) ->> 'nonce', false) ->> 'tries_left', '1', 'pin: fourth wrong PIN');
select tests.wait_passes();
select is(public.pin_finish((select r ->> 'device_id' from pin19)::uuid, public.pin_challenge((select r ->> 'device_id' from pin19)::uuid) ->> 'nonce', false) ->> 'error', 'pin_reset',
  'pin: fifth wrong PIN resets');
reset role;
select is((select count(*)::int from auth.sessions where id = tests.uid('session:parent_a1')), 0,
  'pin › fifth wrong pin ends the session on the server');
select is((select count(*)::int from private.trusted_phones where user_id = tests.uid('parent_a1') and kind = 'pin' and (wrapping_key is not null or pin_hash is not null)), 0,
  'pin: the fifth wrong PIN deletes the wrapping key and the PIN');
set local role service_role;
select tests.wait_passes();
select is(public.pin_challenge((select r ->> 'device_id' from pin19)::uuid) ->> 'error', 'pin_not_set', 'pin: after that the phone needs the password');
reset role;

-- A right PIN returns the key and clears the count.
insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (tests.uid('session:parent_a1b'), tests.uid('parent_a1'), now(), now(), 'aal1');
set local role service_role;
create temp table pin19b on commit drop as
  select public.pin_save(tests.uid('parent_a1'), tests.uid('session:parent_a1b'), repeat('D', 120), 'scrypt$65536$8$1$c2FsdA==$aGFzaA==') as r;
select is(public.pin_finish((select r ->> 'device_id' from pin19b)::uuid, public.pin_challenge((select r ->> 'device_id' from pin19b)::uuid) ->> 'nonce', true) ->> 'wrapping_key',
  (select r ->> 'wrapping_key' from pin19b), 'pin: the right PIN returns the wrapping key');
-- Attack (found 2026-12-15): someone who learnt the device id but has no
-- phone sends unlocks signed with their own key. They are refused and use
-- up the challenge, but do not count as PIN tries, so they cannot wipe the
-- person's PIN or end their sign-in.
select is(public.pin_finish((select r ->> 'device_id' from pin19b)::uuid, public.pin_challenge((select r ->> 'device_id' from pin19b)::uuid) ->> 'nonce', false, false) ->> 'error',
  'bad_device', 'attack: an unlock signed with the wrong device key is refused')
  from generate_series(1, 6);
reset role;
select isnt((select wrapping_key from private.trusted_phones where id = (select r ->> 'device_id' from pin19b)::uuid), null,
  'attack: six unlocks with the wrong device key do not wipe the PIN');
select is((select count(*)::int from auth.sessions where id = tests.uid('session:parent_a1b')), 1,
  'attack: and do not end the person''s sign-in');
-- Ending the sign-in some other way forgets the PIN too.
delete from auth.sessions where id = tests.uid('session:parent_a1b');
select is((select wrapping_key from private.trusted_phones where id = (select r ->> 'device_id' from pin19b)::uuid), null,
  'pin: when the sign-in ends, the wrapping key is deleted');

-- =====================================================================
-- session › sign out everywhere
-- =====================================================================
insert into auth.sessions (id, user_id, created_at, updated_at, aal) values
  (gen_random_uuid(), tests.uid('parent_a2'), now(), now(), 'aal1'),
  (gen_random_uuid(), tests.uid('parent_a2'), now(), now(), 'aal1');
:login('parent_a2');
select is(public.sign_out_everywhere(), 3, 'session › sign out everywhere (every sign-in ended on the server)');
:postgres
select is((select count(*)::int from auth.sessions where user_id = tests.uid('parent_a2')), 0, 'session: no sign-in left');
select is((select count(*)::int from auth.sessions where user_id = tests.uid('admin_a')), 1, 'session: other people stay signed in');

-- =====================================================================
-- audit › (records watch)
-- =====================================================================
:login('parent_a1');
select throws_ok($$select 1 from public.marks$$, '42501', null, 'audit › direct table read of marks refused');
select throws_ok($$select 1 from public.attendance_marks$$, '42501', null, 'audit: direct read of attendance refused');
select throws_ok($$select 1 from public.incidents$$, '42501', null, 'audit: direct read of incidents refused');
select throws_ok($$select date_of_birth from public.students$$, '42501', null, 'audit: direct read of a date of birth refused');
select throws_ok($$select 1 from public.attendance_summary$$, '42501', null, 'audit: the per-term attendance view is closed too');
select lives_ok($$select id, first_name from public.students$$, 'audit: names stay readable for lists');
select throws_ok($$select * from public.assessments a join lateral (select 1 from public.marks m where m.assessment_id = a.id) x on true$$,
  '42501', null, 'audit: marks cannot be reached through a join either');

create temp table rec on commit drop as select public.open_student_record(tests.uid('student_a1')) as r;
select is((select jsonb_array_length(r -> 'marks') from rec), 1, 'audit: a parent opens their child''s marks through the record');
select is((select r -> 'marks' -> 0 ->> 'score' from rec), '40.00', 'audit: with the score');
select is((select r -> 'attendance' -> 0 ->> 'status' from rec), 'absent', 'audit: and the attendance');
select is((select jsonb_array_length(r -> 'incidents') from rec), 0, 'audit: families see no incident reports in the record');
select throws_ok($$select public.open_student_record(tests.uid('student_a2'))$$, 'PT403', 'not_allowed',
  'audit: a parent cannot open another child''s record');
select throws_ok($$select public.open_student_record(tests.uid('student_b1'))$$, 'PT403', 'not_allowed',
  'audit: nor a record at another school');
select throws_ok($$select public.open_student_record(tests.uid('student_a1'), array['everything'])$$, 'PT400', 'invalid_input',
  'audit: only the known parts of a record');
:postgres
select is((select count(*)::int from public.audit_log where action = 'record_open' and actor_user_id = tests.uid('parent_a1')
            and row_id = tests.uid('student_a1')::text), 1, 'audit › record opens logged');
select throws_ok($$delete from public.audit_log where action = 'record_open'$$, '42501', null, 'audit: the log of openings cannot be deleted');

:login('teacher_a2');
select throws_ok($$select public.open_student_record(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
  'audit: a teacher cannot open a pupil they do not teach');
:login('teacher_a1', 'aal1');
select throws_ok($$select public.open_student_record(tests.uid('student_a1'))$$, 'PT403', 'not_allowed',
  'audit: a teacher without the code cannot open a record');
:login('student_a1', 'aal1');
select is(jsonb_array_length(public.open_student_record(tests.uid('student_a1'), array['marks']) -> 'marks'), 1, 'audit: a student opens their own marks');
select throws_ok($$select public.open_student_record(tests.uid('pupil_a1'))$$, 'PT403', 'not_allowed', 'audit: but not a classmate''s');

-- The list functions keep the row rules and caps.
:login('teacher_a1');
select is(jsonb_array_length(public.register_marks(tests.uid('reg_7a_past'))), 13, 'audit: the class teacher lists the register''s marks');
select is(jsonb_array_length(public.assessment_marks(tests.uid('assess_7a'))), 1, 'audit: and an assessment''s marks');
select is(jsonb_array_length(public.my_reported_incidents()), 2, 'audit: and the incidents they reported');
:login('teacher_a2');
select is(jsonb_array_length(public.register_marks(tests.uid('reg_7a_past'))), 0, 'audit: another teacher lists nothing of 7A');
select is(jsonb_array_length(public.assessment_marks(tests.uid('assess_7a'))), 0, 'audit: nor its marks');
:login('admin_b');
select is(jsonb_array_length(public.register_marks(tests.uid('reg_7a_past'))), 0, 'audit: another school''s admin lists nothing');
-- The home screens still count today's marks.
:login('parent_a1');
select ok(public.home_family() -> 'children' -> 0 ? 'attendance_rate', 'audit: the family home still shows attendance');

-- Mass opening: 61 different students in 10 minutes alerts the admin and the owner.
:postgres
insert into public.students (id, school_id, student_number, first_name, last_name, class_id)
select tests.uid('mass' || g), tests.uid('school_a'), 'DHS-9' || lpad(g::text, 3, '0'), 'Mass', 'Pupil' || g, tests.uid('class_7a')
  from generate_series(1, 61) g;
insert into auth.users (id, email, aud, role) values (tests.uid('owner'), 'owner@demo.invalid', 'authenticated', 'authenticated');
insert into public.profiles (id, first_name, last_name, is_demo) values (tests.uid('owner'), 'Platform', 'Owner', true);
insert into public.platform_operators (user_id, note) values (tests.uid('owner'), 'test');
:login('admin_a');
select lives_ok($$select public.open_student_record(tests.uid('mass' || g), array['profile']) from generate_series(1, 60) g$$,
  'audit: an admin opens 60 records');
:postgres
select is((select count(*)::int from public.notifications where kind = 'security_alert'), 0, 'audit: 60 records in 10 minutes is not yet an alert');
:login('admin_a');
select lives_ok($$select public.open_student_record(tests.uid('mass61'), array['profile'])$$, 'audit: the 61st different record');
:postgres
select is((select count(*)::int from public.notifications where kind = 'security_alert' and user_id = tests.uid('admin_a')), 1,
  'audit › mass opening alerts admin and owner (the admin is told)');
select is((select count(*)::int from public.notifications where kind = 'security_alert' and user_id = tests.uid('owner')), 1,
  'audit: the platform owner is told too');
select is((select count(*)::int from public.audit_log where action = 'security_alert' and actor_user_id = tests.uid('admin_a')), 1,
  'audit: the alert is in the log');
:login('admin_a');
select lives_ok($$select public.open_student_record(tests.uid('mass' || g), array['profile']) from generate_series(1, 5) g$$, 'audit: more openings');
:postgres
select is((select count(*)::int from public.notifications where kind = 'security_alert'), 2, 'audit: at most one alert per 10 minutes');

-- =====================================================================
-- rate › bulk reads limited (600 a minute per person)
-- =====================================================================
update private.rate_limit_rules set max_hits = 600 where fn = 'reads';
delete from public.rate_limit_counters where bucket = 'reads';
:login('parent_a1');
select lives_ok($$select public.open_student_record(tests.uid('student_a1'), array['marks']) from generate_series(1, 600)$$,
  'rate: 600 reads in a minute are fine');
select throws_ok($$select public.open_student_record(tests.uid('student_a1'), array['marks'])$$, 'PT429', 'rate_limited',
  'rate › bulk reads limited');
select throws_ok($$select public.register_marks(tests.uid('reg_7a_past'))$$, 'PT429', 'rate_limited', 'rate: the list functions count too');
:login('parent_a2');
select lives_ok($$select public.my_reported_incidents()$$, 'rate: counted per person');

-- =====================================================================
-- size › oversized request refused
-- =====================================================================
:postgres
select set_config('request.headers', '{"content-length":"2000000"}', true);
select throws_ok($$select api_guard.pre_request()$$, 'PT400', 'invalid_input', 'size › oversized request refused');
select set_config('request.headers', '{"transfer-encoding":"chunked"}', true);
select throws_ok($$select api_guard.pre_request()$$, 'PT400', 'invalid_input', 'size: a request without its size is refused');
select set_config('request.headers', '{"content-length":"12x"}', true);
select throws_ok($$select api_guard.pre_request()$$, 'PT400', 'invalid_input', 'size: a nonsense size is refused');
select set_config('request.headers', '{"content-length":"2048"}', true);
select lives_ok($$select api_guard.pre_request()$$, 'size: an ordinary request passes');
select set_config('request.headers', '', true);

-- =====================================================================
-- upload › and the crest
-- =====================================================================
-- Direct uploads to the real buckets are refused for every browser role.
:login('admin_a');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('crests', tests.uid('school_a') || '/crests/crest.png', auth.uid()::text)$$,
  '42501', null, 'upload › direct upload to real bucket refused');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('crests', tests.uid('school_a') || '/crests/crest.svg', auth.uid()::text)$$,
  '42501', null, 'upload: an SVG crest cannot be uploaded directly either');
:login('teacher_a1');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('homework', tests.uid('school_a') || '/homework/' || gen_random_uuid() || '.pdf', auth.uid()::text)$$,
  '42501', null, 'upload: no direct homework upload');
:login('parent_a1');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('absence-notes', tests.uid('school_a') || '/absence-notes/' || gen_random_uuid() || '.jpg', auth.uid()::text)$$,
  '42501', null, 'upload: no direct absence photo upload');
-- The inbox: into one's own folder only, and nobody can read it back.
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('inbox', tests.uid('school_a') || '/' || tests.uid('parent_a1') || '/' || tests.uid('file1') || '.bin', auth.uid()::text)$$,
  'upload: a parent uploads into their own inbox folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('inbox', tests.uid('school_a') || '/' || tests.uid('parent_a2') || '/' || tests.uid('file2') || '.bin', auth.uid()::text)$$,
  '42501', null, 'upload: not into someone else''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('inbox', tests.uid('school_b') || '/' || tests.uid('parent_a1') || '/' || tests.uid('file3') || '.bin', auth.uid()::text)$$,
  '42501', null, 'upload: not into another school''s inbox');
select is_empty($$select 1 from storage.objects where bucket_id = 'inbox'$$, 'upload: the inbox cannot be read back, even by the uploader');
:postgres
select is((select allowed_mime_types from storage.buckets where id = 'crests'), array['image/png', 'image/jpeg'], 'upload › svg crest refused (crest bucket takes PNG or JPEG only)');

-- upload_check: who may upload what.
:login('teacher_a1');
select throws_ok($$select public.upload_check('crest', tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'crest: only the admin');
:login('admin_b');
select throws_ok($$select public.upload_check('crest', tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'crest: not another school''s admin');
:login('admin_a');
select is(public.upload_check('crest', tests.uid('school_a')) ->> 'bucket', 'crests', 'crest: the admin with a fresh sign-in may upload');
select throws_ok($$select public.upload_check('svg', tests.uid('school_a'))$$, 'PT400', 'invalid_input', 'upload: unknown kinds refused');
:login('parent_a1');
select throws_ok($$select public.upload_check('absence_note', tests.uid('school_a'), tests.uid('student_a2'))$$, 'PT403', 'not_allowed',
  'upload: a parent cannot upload for another child');
select throws_ok($$select public.upload_check('absence_note', tests.uid('school_a'), tests.uid('student_a1'))$$, 'PT403', 'feature_off',
  'upload: absence photos stay off until switched on');

-- set_school_brand: PNG or JPEG made by the upload check, admin only.
:login('admin_a');
select throws_ok($$select public.set_school_brand(tests.uid('school_a'), tests.uid('school_a') || '/crests/crest.svg')$$, 'PT400', 'invalid_input',
  'crest: an SVG path is refused');
select throws_ok($$select public.set_school_brand(tests.uid('school_a'), tests.uid('school_a') || '/crests/crest-' || gen_random_uuid() || '.png')$$,
  'PT400', 'invalid_input', 'crest: a file the upload check never made is refused');
:postgres
select public.upload_record(tests.uid('admin_a'), tests.uid('school_a'), 'crest', null, 'crests',
                            tests.uid('school_a') || '/crests/crest-' || tests.uid('crest1') || '.png', 5000, 'png');
:login('teacher_a1');
select throws_ok($$select public.set_school_brand(tests.uid('school_a'), tests.uid('school_a') || '/crests/crest-' || tests.uid('crest1') || '.png')$$,
  'PT403', 'not_allowed', 'crest: a teacher cannot set it');
:login('admin_b');
select throws_ok($$select public.set_school_brand(tests.uid('school_a'), tests.uid('school_a') || '/crests/crest-' || tests.uid('crest1') || '.png')$$,
  'PT403', 'not_allowed', 'crest: nor another school''s admin');
:login('admin_a');
select is(public.set_school_brand(tests.uid('school_a'), tests.uid('school_a') || '/crests/crest-' || tests.uid('crest1') || '.png') ->> 'crest_path',
  tests.uid('school_a') || '/crests/crest-' || tests.uid('crest1') || '.png', 'crest: the admin sets the checked PNG');
:postgres
select is((select crest_path from public.schools where id = tests.uid('school_a')), tests.uid('school_a') || '/crests/crest-' || tests.uid('crest1') || '.png',
  'crest: the school now has it');
select is((select count(*)::int from public.audit_log where note = 'School crest changed' and school_id = tests.uid('school_a')), 1, 'crest: the change is logged');

-- =====================================================================
-- rls › homework file only for the class
-- =====================================================================
insert into public.homework (id, school_id, class_subject_id, title, due_on, posted_by, attachment_path) values
  (tests.uid('hw_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), 'Fractions sheet', current_date + 3, tests.uid('teacher_a1'),
   tests.uid('school_a') || '/homework/' || tests.uid('hwfile') || '.pdf');
insert into storage.objects (bucket_id, name) values ('homework', tests.uid('school_a') || '/homework/' || tests.uid('hwfile') || '.pdf');
:login('student_a1', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 1, 'homework file: a pupil of 7A can open it');
:login('parent_a1');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 1, 'homework file: a 7A parent can open it');
:login('teacher_a1');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 1, 'homework file: the 7A teacher can open it');
:login('admin_a');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 1, 'homework file: the school admin can open it');
:login('student_a2', 'aal1');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 0, 'rls › homework file only for the class');
:login('parent_a2');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 0, 'homework file: an 8B parent cannot open it');
:login('teacher_a2');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 0, 'homework file: a teacher of another class cannot open it');
:login('parent_b');
select is((select count(*)::int from storage.objects where bucket_id = 'homework'), 0, 'homework file: another school cannot open it');

-- attach_homework_file: only a file the upload check made for that homework.
:login('teacher_a1');
select throws_ok($$select public.attach_homework_file(tests.uid('hw_7a'), tests.uid('school_a') || '/homework/' || gen_random_uuid() || '.pdf')$$,
  'PT400', 'invalid_input', 'homework file: a file the upload check never made is refused');
select is(public.upload_check('homework', tests.uid('school_a'), tests.uid('hw_7a')) ->> 'bucket', 'homework', 'homework file: the subject teacher may upload');
:login('teacher_a2');
select throws_ok($$select public.upload_check('homework', tests.uid('school_a'), tests.uid('hw_7a'))$$, 'PT403', 'not_allowed',
  'homework file: another teacher may not');
:postgres
select public.upload_record(tests.uid('teacher_a1'), tests.uid('school_a'), 'homework', tests.uid('hw_7a'), 'homework',
                            tests.uid('school_a') || '/homework/' || tests.uid('hwfile2') || '.pdf', 9000, 'pdf');
:login('teacher_a1');
select lives_ok($$select public.attach_homework_file(tests.uid('hw_7a'), tests.uid('school_a') || '/homework/' || tests.uid('hwfile2') || '.pdf')$$,
  'homework file: the checked file is attached');

-- =====================================================================
-- Attacker checks (step 3 review)
-- =====================================================================
:postgres
select ok(not pg_has_role('authenticator', 'scholarhelm_record_reader', 'member'),
  'attack: the API cannot switch to the record reader role');
select ok(not (select rolcanlogin from pg_roles where rolname = 'scholarhelm_record_reader'), 'attack: the record reader cannot sign in');
select ok(not has_schema_privilege('authenticated', 'private', 'usage'), 'attack: the private schema stays closed');
select ok(not has_function_privilege('authenticated', 'records.student_record(uuid, text[])', 'execute'),
  'attack: the record data cannot be read without the logged function');
-- Reading a record in a read-only transaction (an HTTP GET) cannot skip the log.
:login('parent_a1');
set transaction read only;
select throws_ok($$select public.open_student_record(tests.uid('student_a1'))$$, '25006', null,
  'attack: a read-only call (GET) cannot open a record without logging it');

-- Edge Functions call the API with the service key. Before 20261215000500
-- every such call failed in the request guard (permission denied for
-- schema api_guard), so send-push, pin, reset and upload could not work.
:postgres
select ok(has_schema_privilege('service_role', 'api_guard', 'usage')
  and has_function_privilege('service_role', 'api_guard.pre_request()', 'execute'),
  'functions: the service key passes the request guard');
select ok(not has_function_privilege('authenticated', 'public.pin_lookup(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.pin_lookup(uuid)', 'execute'),
  'pin: only the pin function can look up a phone''s public key');
select is((select allowed_mime_types from storage.buckets where id = 'inbox'),
  array['image/png', 'image/jpeg', 'application/pdf'],
  'upload: the inbox takes PNG, JPEG and PDF only');

select * from finish();
rollback;
