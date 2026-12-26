-- Test 26: Stage 4 of the owner's master prompt (Saturday 26 December 2026),
-- "PARISH, SCHOOL AND THE REAL JAMAICA MAP". The picker lists a parish's
-- schools only, with their level and whether they have a pin; a school with
-- no pin is never given a position; an approximate pin says so; each person
-- gets only their own school (a parent: their children's one or two).
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- picker › one parish, with level and pin
-- =====================================================================
:postgres
select is((select jsonb_agg(x ->> 'name' order by x ->> 'name') from jsonb_array_elements(public.school_directory('st_andrew')) x),
          (select jsonb_agg(name order by name) from public.schools where parish = 'st_andrew' and deleted_at is null),
          'picker › one parish: St. Andrew lists exactly the St. Andrew schools');
select is((select count(*)::int from jsonb_array_elements(public.school_directory('kingston')) x
            where x ->> 'name' in (select name from public.schools where parish <> 'kingston')), 0,
          'picker: Kingston never lists a school from another parish (St. Andrew stays separate)');
select is((select x ->> 'level' from jsonb_array_elements(public.school_directory(
            (select parish from public.schools where id = tests.uid('school_a')))) x
            where x ->> 'short_code' = (select short_code from public.schools where id = tests.uid('school_a'))),
          (select case when school_type in ('primary', 'infant', 'prep', 'primary_junior_high', 'all_age') then 'primary'
                       when school_type in ('high', 'secondary') then 'high' else 'other' end from public.schools where id = tests.uid('school_a')),
          'picker: each school says its level');
select is((select bool_and((x ->> 'has_pin')::boolean) from jsonb_array_elements(public.school_directory('st_andrew')) x
            where x ->> 'short_code' = (select short_code from public.schools where id = tests.uid('school_a'))), true,
          'picker: a school with a pin says so');
delete from public.school_locations where school_id = tests.uid('school_a');
select is((select (x ->> 'has_pin')::boolean from jsonb_array_elements(public.school_directory(
            (select parish from public.schools where id = tests.uid('school_a')))) x
            where x ->> 'short_code' = (select short_code from public.schools where id = tests.uid('school_a'))), false,
          'picker: a school with no pin says so ("Location not confirmed")');
select is(has_function_privilege('anon', 'public.school_directory(public.parish)', 'execute'), false,
          'picker: the browser cannot call the directory directly (only the set-up function)');

-- =====================================================================
-- map › no pin, no position
-- =====================================================================
:login('parent_a1');
select is((select count(*)::int from public.my_school_places()), 1, 'map › no pin, no position: the parent still gets their school');
select ok((select lat is null and lng is null from public.my_school_places()), 'map: the school with no pin has no position (nothing guessed)');
select is((select count(*)::int from public.my_school_pins()), 0, 'map: and no pin');

-- =====================================================================
-- map › approximate pins
-- =====================================================================
:postgres
insert into public.school_locations (school_id, lat, lng, label, is_demo_pin, is_approx)
values (tests.uid('school_a'), 18.012700, -76.796900, 'Test pin - Half Way Tree', true, true);
:login('parent_a1');
select is((select is_approx from public.my_school_places()), true, 'map › approximate pins: an approximate pin says so');
:login('admin_a');
select lives_ok($$select public.set_school_pin(tests.uid('school_a'), 18.0128, -76.7970, 'Gate')$$, 'map: the admin places the pin on the map');
select is((select is_approx from public.school_locations where school_id = tests.uid('school_a')), false, 'map: a pin the admin places is exact');

-- =====================================================================
-- map › only your own school
-- =====================================================================
:login('parent_a1');
select is((select string_agg(school_name, ', ') from public.my_school_places()), 'Demo High School', 'map › only your own school: a parent gets their child''s school');
:login('student_a1');
select is((select count(*)::int from public.my_school_places()), 1, 'map: a student gets their own school only');
:login('teacher_b');
select is((select string_agg(school_name, ', ') from public.my_school_places()), 'Demo Primary School', 'map: a teacher gets their own school only');
:login('ministry_nat');
select is((select count(*)::int from public.my_school_places()), 0, 'map: a Ministry viewer gets no schools');
:login('outsider');
select is((select count(*)::int from public.my_school_places()), 0, 'map: someone with no school gets none');
select is(has_function_privilege('anon', 'public.my_school_places()', 'execute'), false, 'map: a signed-out visitor cannot call it');
:postgres
insert into public.memberships (user_id, school_id, role) values (tests.uid('parent_a1'), tests.uid('school_b'), 'parent');
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship)
values (tests.uid('school_b'), tests.uid('pupil_b1'), tests.uid('parent_a1'), 'mother');
:login('parent_a1');
select is((select string_agg(school_name, ', ' order by school_name) from public.my_school_places()), 'Demo High School, Demo Primary School',
          'map: siblings at two schools: the parent gets exactly those two schools');

select * from finish();
rollback;
