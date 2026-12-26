-- Test 27: Checkpoint 2 of the owner's final locked design prompt (Saturday
-- 26 December 2026), "SOLID COLOUR GRADING RULE". Each school's Good / Watch /
-- Support cut-offs, for marks and (separately) for attendance: everyone at the
-- school reads them, nobody outside does, only the school's admin changes
-- them, Good must start above Watch, every change is in the audit log.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- cut-offs › defaults
-- =====================================================================
:postgres
select is((select count(*)::int from public.grade_colour_cutoffs), 0, 'cut-offs › defaults: no school has a row until its admin saves one (the app uses 75 and 55)');
select ok((select relrowsecurity from pg_class where oid = 'public.grade_colour_cutoffs'::regclass), 'cut-offs: row level security is on');
select is(has_table_privilege('anon', 'public.grade_colour_cutoffs', 'select'), false, 'cut-offs: a signed-out visitor cannot read them');
select is(has_table_privilege('authenticated', 'public.grade_colour_cutoffs', 'insert'), false, 'cut-offs: nobody writes the table directly');
select is(has_table_privilege('authenticated', 'public.grade_colour_cutoffs', 'update'), false, 'cut-offs: nobody updates the table directly');
select is(has_function_privilege('anon', 'public.set_colour_cutoffs(uuid, numeric, numeric, numeric, numeric)', 'execute'), false,
          'cut-offs: a signed-out visitor cannot call the setter');

-- =====================================================================
-- cut-offs › only the school's admin
-- =====================================================================
:login('teacher_a1');
select throws_ok(format('select public.set_colour_cutoffs(%L, 80, 60, 90, 80)', tests.uid('school_a')), 'PT403', 'not_allowed', 'cut-offs › only the admin: a teacher cannot change them');
:login('parent_a1');
select throws_ok(format('select public.set_colour_cutoffs(%L, 80, 60, 90, 80)', tests.uid('school_a')), 'PT403', 'not_allowed', 'cut-offs: a parent cannot change them');
:login('admin_b');
select throws_ok(format('select public.set_colour_cutoffs(%L, 80, 60, 90, 80)', tests.uid('school_a')), 'PT403', 'not_allowed', 'cut-offs: another school''s admin cannot change them');

:login('admin_a');
select is(public.set_colour_cutoffs(tests.uid('school_a'), 80, 60, 90, 80),
          '{"grade_good_from": 80.00, "grade_watch_from": 60.00, "attendance_good_from": 90.00, "attendance_watch_from": 80.00}'::jsonb,
          'cut-offs: the admin saves marks 80 / 60 and separate attendance cut-offs 90 / 80');
select is(public.set_colour_cutoffs(tests.uid('school_a'), 75, 55, 92.5, 85),
          '{"grade_good_from": 75.00, "grade_watch_from": 55.00, "attendance_good_from": 92.50, "attendance_watch_from": 85.00}'::jsonb,
          'cut-offs: saving again replaces the row (decimals kept)');

-- =====================================================================
-- cut-offs › checked
-- =====================================================================
select throws_ok(format('select public.set_colour_cutoffs(%L, 55, 75, 90, 80)', tests.uid('school_a')), 'PT400', 'invalid_input', 'cut-offs › checked: Good must start above Watch (marks)');
select throws_ok(format('select public.set_colour_cutoffs(%L, 75, 55, 80, 80)', tests.uid('school_a')), 'PT400', 'invalid_input', 'cut-offs: Good must start above Watch (attendance, equal refused)');
select throws_ok(format('select public.set_colour_cutoffs(%L, 101, 55, 90, 80)', tests.uid('school_a')), 'PT400', 'invalid_input', 'cut-offs: over 100 refused');
select throws_ok(format('select public.set_colour_cutoffs(%L, 75, -1, 90, 80)', tests.uid('school_a')), 'PT400', 'invalid_input', 'cut-offs: under 0 refused');
select throws_ok(format('select public.set_colour_cutoffs(%L, 75, null, 90, 80)', tests.uid('school_a')), 'PT400', 'invalid_input', 'cut-offs: a missing value refused');

-- =====================================================================
-- cut-offs › who reads them
-- =====================================================================
:login('parent_a1');
select is((select attendance_good_from from public.grade_colour_cutoffs where school_id = tests.uid('school_a')), 92.50::numeric(5,2), 'cut-offs › who reads them: a parent at the school');
:login('student_a1');
select is((select grade_good_from from public.grade_colour_cutoffs where school_id = tests.uid('school_a')), 75.00::numeric(5,2), 'cut-offs: a student at the school');
:login('teacher_a1');
select is((select count(*)::int from public.grade_colour_cutoffs where school_id = tests.uid('school_a')), 1, 'cut-offs: a teacher at the school');
:login('parent_b');
select is((select count(*)::int from public.grade_colour_cutoffs), 0, 'cut-offs: a parent at another school sees nothing');
:login('outsider');
select is((select count(*)::int from public.grade_colour_cutoffs), 0, 'cut-offs: someone with no school sees nothing');

-- =====================================================================
-- cut-offs › recorded
-- =====================================================================
:postgres
select ok(exists (select 1 from public.audit_log where table_name = 'grade_colour_cutoffs' and row_id = tests.uid('school_a')::text),
          'cut-offs › recorded: the change is in the audit log');
select is((select updated_by from public.grade_colour_cutoffs where school_id = tests.uid('school_a')), tests.uid('admin_a'), 'cut-offs: who changed them is kept');

select * from finish();
rollback;
