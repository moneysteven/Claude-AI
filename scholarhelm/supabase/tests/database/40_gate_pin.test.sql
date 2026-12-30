-- Test 40: the school admin's gate pin screen (owner, Wednesday 30 December 2026: "Build gate pin
-- screen"). No server change: the screen calls public.set_school_pin, and these are the server's
-- answers it relies on. Only the admin of that school may set the pin, with a fresh sign-in,
-- inside Jamaica (the same box the app checks, app/src/lib/gatePin.ts), and the pin becomes exact.
begin;
\ir _fixture.sql
select * from no_plan();

:postgres
delete from public.school_locations where school_id = tests.uid('school_a');
insert into public.school_locations (school_id, lat, lng, label, is_demo_pin, is_approx)
values (tests.uid('school_a'), 18.012700, -76.796900, 'Test pin - Half Way Tree', true, true);

-- =====================================================================
-- gate pin › only this school's admin
-- =====================================================================
select tests.login('teacher_a1');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, 'Gate')$$, 'PT403', 'not_allowed',
  'gate pin › only this school''s admin: a teacher is refused');
select tests.login('parent_a1', 'aal1');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, 'Gate')$$, 'PT403', 'not_allowed',
  'gate pin: a parent is refused');
select tests.login('admin_b');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, 'Gate')$$, 'PT403', 'not_allowed',
  'gate pin: another school''s admin is refused');
select tests.as_anon();
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, 'Gate')$$, '42501', null,
  'gate pin: a signed-out visitor cannot call it');

-- =====================================================================
-- gate pin › inside Jamaica
-- =====================================================================
select tests.login('admin_a');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.5, -80.2, 'Gate')$$, 'PT400', 'invalid_input',
  'gate pin › inside Jamaica: a point towards Cuba is refused');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 25.7617, -80.1918, 'Gate')$$, 'PT400', 'invalid_input',
  'gate pin: Miami is refused');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), null, -76.8, 'Gate')$$, 'PT400', 'invalid_input',
  'gate pin: a missing position is refused');
:postgres
select is((select lat || ',' || lng || ',' || is_approx from public.school_locations where school_id = tests.uid('school_a')),
  '18.012700,-76.796900,true', 'gate pin: a refused pin changes nothing');

-- =====================================================================
-- gate pin › a fresh sign-in
-- =====================================================================
select tests.login('admin_a', 'aal2', '10 minutes');
select throws_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, 'Gate')$$, 'PT403', 'reauth_required',
  'gate pin › a fresh sign-in: a sign-in 10 minutes old is refused');

-- =====================================================================
-- gate pin › saved exact
-- =====================================================================
select tests.login('admin_a');
select lives_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0127504, -76.7969496, '  Main gate, Hope Road  ')$$,
  'gate pin › saved exact: the admin saves the gate pin');
:postgres
select is((select lat || ',' || lng || ',' || label || ',' || is_approx || ',' || (updated_by = tests.uid('admin_a'))
             from public.school_locations where school_id = tests.uid('school_a')),
  '18.012750,-76.796950,Main gate, Hope Road,false,true', 'gate pin: six decimal places, a tidy label, exact, and who set it');
select tests.login('parent_a1', 'aal1');
select is((select is_approx::text || ',' || lat from public.my_school_places() where school_id = tests.uid('school_a')), 'false,18.012750',
  'gate pin: families see the exact pin at once');
select tests.login('admin_a');
select lives_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, '   ')$$, 'gate pin: the label is optional');
:postgres
select is((select label from public.school_locations where school_id = tests.uid('school_a')), null, 'gate pin: a blank label is kept as none');

select * from finish();
rollback;
