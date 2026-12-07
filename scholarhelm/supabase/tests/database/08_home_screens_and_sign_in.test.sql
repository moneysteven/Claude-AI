-- Test 08 (Stage 4): the Today screens show each person their own day and
-- nothing else; privacy acknowledgement, first-run guide, notifications;
-- sign-ins logged by the database; the (switched-off) lockout hook.
begin;
\ir _fixture.sql
select * from no_plan();

-- Today's lessons and homework for class 7A (set up as the database owner).
:postgres
insert into public.timetable_slots (school_id, class_subject_id, weekday, starts_at, ends_at, room)
select tests.uid('school_a'), tests.uid('cs_7a_math'), extract(isodow from (now() at time zone 'America/Jamaica'))::int, '08:00', '08:40', 'R7'
 where extract(isodow from (now() at time zone 'America/Jamaica'))::int between 1 and 5;
insert into public.homework (id, school_id, class_subject_id, title, set_on, due_on, posted_by) values
  (tests.uid('hw_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), 'Fractions sheet',
   (now() at time zone 'America/Jamaica')::date, (now() at time zone 'America/Jamaica')::date + 2, tests.uid('teacher_a1')),
  (tests.uid('hw_8b'), tests.uid('school_a'), tests.uid('cs_8b_math'), '8B only',
   (now() at time zone 'America/Jamaica')::date, (now() at time zone 'America/Jamaica')::date + 2, tests.uid('teacher_a2'));

-- ---------------------------------------------------------------
-- Student
-- ---------------------------------------------------------------
:login('student_a1', 'aal1');
select is(public.home_student() -> 'student' ->> 'first_name', 'Sasha', 'student home: shows the student''s own name');
select is(public.home_student() -> 'student' ->> 'class', '7A', 'student home: shows their class');
select is(jsonb_array_length(public.home_student() -> 'homework'), 1, 'student home: only their class''s homework (not 8B)');
select is(public.home_student() -> 'homework' -> 0 ->> 'title', 'Fractions sheet', 'student home: the homework title');
select is(jsonb_array_length(public.home_student() -> 'lessons'),
          case when extract(isodow from (now() at time zone 'America/Jamaica'))::int between 1 and 5 then 1 else 0 end,
          'student home: today''s lessons (none at weekends)');
select ok(not (public.home_student()::text like '%Parentone%' and public.home_student()::text like '%Parenttwo%'),
          'student home: no other student''s data');
:login('parent_a1');
select is(public.home_student(), null::jsonb, 'student home: a parent (not a student) gets nothing');

-- ---------------------------------------------------------------
-- Parent
-- ---------------------------------------------------------------
:login('parent_a1');
select is(jsonb_array_length(public.home_family() -> 'children'), 1, 'parent home: exactly one child');
select is(public.home_family() -> 'children' -> 0 ->> 'first_name', 'Sasha', 'parent home: their own child');
select is(public.home_family() -> 'children' -> 0 -> 'bus' ->> 'route', (select name from public.bus_routes where id = tests.uid('route_a1')),
          'parent home: the child''s bus route');
select is(public.home_family() -> 'children' -> 0 ->> 'consent_given', 'false', 'parent home: shows that consent is still needed');
:postgres
insert into public.notifications (school_id, user_id, kind, title) values
  (tests.uid('school_a'), tests.uid('parent_a1'), 'attendance_absent', 'Sasha was marked absent'),
  (tests.uid('school_a'), tests.uid('parent_a2'), 'attendance_absent', 'Other child absent');
:login('parent_a1');
select is((public.home_family() ->> 'unread')::int, 1, 'parent home: counts only their own unread alerts');
select is(public.home_family() -> 'alerts' -> 0 ->> 'title', 'Sasha was marked absent', 'parent home: their own alert');
select is(public.mark_notifications_read(), 1, 'notifications: mark all read changes only their own');
select is((public.home_family() ->> 'unread')::int, 0, 'parent home: unread count drops to 0');
:postgres
select is((select count(*)::int from public.notifications where user_id = tests.uid('parent_a2') and read_at is null), 1,
          'notifications: the other parent''s alert is still unread');
:login('teacher_a1');
select is(jsonb_array_length(public.home_family() -> 'children'), 0, 'parent home: a teacher with no children of their own sees none');

-- ---------------------------------------------------------------
-- Teacher
-- ---------------------------------------------------------------
:login('teacher_a1');
select is(public.home_teacher(tests.uid('school_a')) -> 'form_classes' -> 0 ->> 'name', '7A', 'teacher home: their form class');
select is((public.home_teacher(tests.uid('school_a')) -> 'form_classes' -> 0 ->> 'pupils')::int, 13, 'teacher home: 13 pupils');
select is(public.home_teacher(tests.uid('school_a')) -> 'form_classes' -> 0 -> 'register', 'null'::jsonb,
          'teacher home: today''s register not yet taken');
select public.submit_register(tests.uid('class_7a'), (now() at time zone 'America/Jamaica')::date,
         jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'status', 'absent')));
select is((public.home_teacher(tests.uid('school_a')) -> 'form_classes' -> 0 -> 'register' ->> 'absent')::int, 1,
          'teacher home: after the register, shows 1 absent');
select is(jsonb_array_length(public.home_teacher(tests.uid('school_b')) -> 'form_classes'), 0,
          'teacher home: nothing for a school they do not work at');
:login('teacher_a2');
select ok(public.home_teacher(tests.uid('school_a')) -> 'form_classes' -> 0 ->> 'name' = '8B', 'teacher home: the 8B teacher sees 8B, not 7A');

-- Parent sees today's mark after the register.
:login('parent_a1');
select is(public.home_family() -> 'children' -> 0 -> 'attendance_today' ->> 'status', 'absent', 'parent home: today''s mark shows');
:login('parent_a2');
select is_empty($$select 1 from public.attendance_registers where class_id = tests.uid('class_7a')$$,
                'registers: a parent whose child is not in 7A sees no 7A register');
:login('student_a2', 'aal1');
select is_empty($$select 1 from public.attendance_registers where class_id = tests.uid('class_7a')$$,
                'registers: a student of another class sees no 7A register');

-- ---------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------
:login('admin_a');
select is((public.home_admin(tests.uid('school_a')) ->> 'students')::int, 14, 'admin home: 14 enrolled students');
select is((public.home_admin(tests.uid('school_a')) ->> 'registers_taken')::int, 1, 'admin home: 1 register taken today');
select is((public.home_admin(tests.uid('school_a')) ->> 'absent')::int, 1, 'admin home: 1 absent today');
select is((public.home_admin(tests.uid('school_a')) ->> 'present')::int, 12, 'admin home: 12 present today');
select is(public.home_admin(tests.uid('school_a')) -> 'classes_without_register' -> 0 ->> 'name', '8B', 'admin home: lists the class without a register');
:login('admin_a', 'aal1');
select is((public.home_admin(tests.uid('school_a')) ->> 'students')::int, 0, 'admin home without MFA: shows nothing');
:login('admin_b');
select is((public.home_admin(tests.uid('school_a')) ->> 'students')::int, 0, 'admin home: another school''s admin sees nothing of school A');
:login('teacher_a1');
select is((public.home_admin(tests.uid('school_a')) ->> 'absence_notes_waiting')::int, 0, 'admin home: a teacher gets no admin figures');

-- ---------------------------------------------------------------
-- Driver
-- ---------------------------------------------------------------
:login('driver_a', 'aal1');
select is(jsonb_array_length(public.home_driver(tests.uid('school_a')) -> 'routes'), 1, 'driver home: only their own route');
select is((public.home_driver(tests.uid('school_a')) -> 'routes' -> 0 ->> 'riders')::int, 2, 'driver home: 2 riders');
select is((select count(*)::int from public.route_riders), 2, 'riders: a driver sees only the riders of their own route');
select is(public.home_driver(tests.uid('school_a')) -> 'routes' -> 0 -> 'trip', 'null'::jsonb, 'driver home: no trip started yet');
select public.start_trip(tests.uid('route_a1'));
select is(public.home_driver(tests.uid('school_a')) -> 'routes' -> 0 -> 'trip' ->> 'status', 'active', 'driver home: shows the active trip');
:login('parent_a2');
select is(jsonb_array_length(public.home_driver(tests.uid('school_a')) -> 'routes'), 0, 'driver home: a parent gets no routes');

-- ---------------------------------------------------------------
-- Privacy notice and first-run guide
-- ---------------------------------------------------------------
:login('parent_a1');
select is(public.my_context() -> 'profile' ->> 'privacy_ack_notice_id', null, 'privacy: not yet acknowledged');
select is((public.my_context() ->> 'current_privacy_notice_id')::uuid, tests.uid('notice_privacy_v1'), 'privacy: my_context gives the current notice');
select throws_ok($$select public.acknowledge_privacy_notice(gen_random_uuid())$$, 'PT400', 'invalid_input', 'privacy: an unknown notice cannot be acknowledged');
select lives_ok($$select public.acknowledge_privacy_notice(tests.uid('notice_privacy_v1'))$$, 'privacy: acknowledged');
select is((public.my_context() -> 'profile' ->> 'privacy_ack_notice_id')::uuid, tests.uid('notice_privacy_v1'), 'privacy: my_context shows it');
select throws_ok($$select public.complete_onboarding('school_admin')$$, 'PT403', 'not_allowed', 'guide: cannot mark a role they do not have');
select lives_ok($$select public.complete_onboarding('parent')$$, 'guide: marks the parent guide done');
select lives_ok($$select public.complete_onboarding('parent')$$, 'guide: marking twice is harmless');
select is(public.my_context() -> 'profile' -> 'onboarding_done', '["parent"]'::jsonb, 'guide: recorded once');
:anon
select throws_ok($$select public.home_family()$$, '42501', null, 'signed-out: cannot call any Today function');
select throws_ok($$select public.acknowledge_privacy_notice(gen_random_uuid())$$, '42501', null, 'signed-out: cannot acknowledge');

-- ---------------------------------------------------------------
-- Sign-ins logged by the database; lockout hook (off, tested directly)
-- ---------------------------------------------------------------
:postgres
insert into auth.sessions (id, user_id, created_at, updated_at, aal, user_agent, ip)
values (gen_random_uuid(), tests.uid('teacher_a1'), now(), now(), 'aal1', 'Demo phone', '10.0.0.5');
select ok(exists (select 1 from public.audit_log where action = 'sign_in' and actor_user_id = tests.uid('teacher_a1')
                   and device = 'Demo phone' and ip = '10.0.0.5'), 'sign-in: every new session is written to the audit log');

select is(private.hook_password_verification_attempt(jsonb_build_object('user_id', tests.uid('parent_a1'), 'valid', false)) ->> 'decision',
          'continue', 'lockout hook: 1 wrong password is allowed to try again');
select private.hook_password_verification_attempt(jsonb_build_object('user_id', tests.uid('parent_a1'), 'valid', false)) from generate_series(1, 3);
select is(private.hook_password_verification_attempt(jsonb_build_object('user_id', tests.uid('parent_a1'), 'valid', false)) ->> 'decision',
          'reject', 'lockout hook: the 5th wrong password in 15 minutes pauses the account');
select is(private.hook_password_verification_attempt(jsonb_build_object('user_id', tests.uid('parent_a2'), 'valid', false)) ->> 'decision',
          'continue', 'lockout hook: other accounts are not affected');
select ok(not has_function_privilege('authenticated', 'private.hook_password_verification_attempt(jsonb)', 'execute'),
          'lockout hook: cannot be called from the browser');

select * from finish();
rollback;
