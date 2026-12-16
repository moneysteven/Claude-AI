-- Test 23: step 4 (16 December 2026). Hidden roles off on the server,
-- undoing mistakes, adding an SBA stage, creating accounts with set-up
-- codes, the people import and its spreadsheet rules.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- roles › hidden roles switched off on the server
-- =====================================================================
:postgres
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');
select is(rls.role_enabled('driver'), false, 'roles: the driver switch is off');
select is(rls.role_enabled('parent'), true, 'roles: a visible role has no switch and stays on');

select tests.login('driver_a');
select throws_ok(format('select public.start_trip(%L)', tests.uid('route_a1')), 'PT403', 'feature_off', 'roles: start_trip refused while hidden');
select throws_ok(format('select public.home_driver(%L)', tests.uid('school_a')), 'PT403', 'feature_off', 'roles: home_driver refused while hidden');
select throws_ok(format('select public.push_bus_position(%L, 18.0, -76.8, 10, 0)', tests.uid('route_a1')), 'PT403', 'feature_off', 'roles: push_bus_position refused while hidden');
select throws_ok(format('select public.raise_sos(%L, 18.0, -76.8, %L, %L)', tests.uid('route_a1'), 'help', gen_random_uuid()), 'PT403', 'feature_off', 'roles: raise_sos refused while hidden');
select throws_ok('select public.remember_this_phone()', 'PT403', 'feature_off', 'roles: remember_this_phone refused while hidden');
select is(public.driver_on_route(), false, 'roles: driver_on_route says no while hidden');
select is((select count(*)::int from public.bus_routes), 0, 'roles: the driver sees no routes while hidden');
select is(jsonb_array_length(public.my_context() -> 'memberships'), 0, 'roles: my_context offers no driver membership while hidden');
select ok(
 
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname in ('start_trip', 'end_trip', 'mark_stop_reached', 'record_rider_event',
                     'raise_sos', 'push_bus_position', 'home_driver', 'driver_roster')
                 and p.prosrc !~ 'require_role_enabled\(''driver''\)'),
  'roles › driver functions refused while hidden');

select tests.login('ministry_nat');
select throws_ok('select public.ministry_schools()', 'PT403', 'feature_off', 'roles: ministry_schools refused while hidden');
select throws_ok($$select public.ministry_enrolment('parish')$$, 'PT403', 'feature_off', 'roles: ministry_enrolment refused while hidden');
select throws_ok($$select public.ministry_attendance('2026-09-01', '2026-12-01', 'parish')$$, 'PT403', 'feature_off', 'roles: ministry_attendance refused while hidden');
select is(rls.ministry_sees_school(tests.uid('school_a')), false, 'roles: the Ministry sees no school while hidden');
select is(jsonb_array_length(public.my_context() -> 'memberships'), 0, 'roles: my_context offers no Ministry membership while hidden');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname in ('ministry_schools', 'ministry_enrolment', 'ministry_attendance')
                 and p.prosrc !~ 'require_role_enabled\(''ministry_viewer''\)'),
  'roles › ministry functions refused while hidden');

-- Switched on again (only on the owner's word), they work as before.
:postgres
update private.role_switches set enabled = true where role in ('driver', 'ministry_viewer');
select tests.login('ministry_nat');
select lives_ok('select public.ministry_schools()', 'roles: the Ministry works again once switched on');
reset role;
:postgres
update private.role_switches set enabled = false where role in ('driver', 'ministry_viewer');
reset role;

-- =====================================================================
-- undo › teachers take back a mistake; every undo is logged
-- =====================================================================
:postgres
insert into public.merit_points (id, school_id, student_id, term_id, points, reason, given_by) values
  (tests.uid('merit_1'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('term_a'), 2, 'big_effort', tests.uid('teacher_a1')),
  (tests.uid('merit_2'), tests.uid('school_a'), tests.uid('student_a1'), tests.uid('term_a'), 1, 'leadership', tests.uid('teacher_a1'));
insert into public.study_lists (id, school_id, class_subject_id, test_on, posted_by) values
  (tests.uid('study_1'), tests.uid('school_a'), tests.uid('cs_7a_math'), current_date + 7, tests.uid('teacher_a1'));
insert into public.study_topics (school_id, list_id, seq, topic) values (tests.uid('school_a'), tests.uid('study_1'), 1, 'Fractions');
insert into public.assessments (id, school_id, class_subject_id, term_id, title, kind, max_score, due_on, created_by) values
  (tests.uid('sba_7a'), tests.uid('school_a'), tests.uid('cs_7a_math'), tests.uid('term_a'), 'Maths SBA', 'sba', 100, current_date + 10, tests.uid('teacher_a1'));
insert into public.sba_stages (id, school_id, assessment_id, seq, title, due_on) values
  (tests.uid('sba_7a_s1'), tests.uid('school_a'), tests.uid('sba_7a'), 1, 'Plan', current_date + 5),
  (tests.uid('sba_7a_s2'), tests.uid('school_a'), tests.uid('sba_7a'), 2, 'Collect data', current_date + 10);
insert into public.sba_stage_done (stage_id, student_id, school_id, ticked_by) values
  (tests.uid('sba_7a_s1'), tests.uid('student_a1'), tests.uid('school_a'), tests.uid('teacher_a1'));

-- Merit points
select tests.login('teacher_a2');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT403', null, 'undo: another teacher cannot take back the points');
select tests.login('parent_a1');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT403', null, 'undo: a parent cannot take back points');
select tests.login('admin_b');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT403', null, 'undo: another school''s admin cannot either');
select tests.login('teacher_a1');
select lives_ok(format('select public.remove_merit(%L, %L)', tests.uid('merit_1'), 'Wrong student'), 'merits › teacher removes own mistake');
select throws_ok(format('select public.remove_merit(%L)', tests.uid('merit_1')), 'PT404', null, 'undo: points taken back once only');
select tests.login('parent_a1');
select is((select count(*)::int from public.merit_points where student_id = tests.uid('student_a1')), 1, 'undo: the family no longer sees the removed points');
select tests.login('admin_a');
select lives_ok(format('select public.remove_merit(%L)', tests.uid('merit_2')), 'undo: the school admin can take back points too');

-- Study list
select tests.login('teacher_a2');
select throws_ok(format('select public.delete_study_list(%L)', tests.uid('study_1')), 'PT403', null, 'undo: a teacher of another class cannot delete the list');
select tests.login('student_a1');
select throws_ok(format('select public.delete_study_list(%L)', tests.uid('study_1')), 'PT403', null, 'undo: a student cannot delete the list');
select tests.login('teacher_a1');
select lives_ok(format('select public.delete_study_list(%L)', tests.uid('study_1')), 'study › teacher deletes list');
select tests.login('student_a1');
select is((select count(*)::int from public.study_lists where id = tests.uid('study_1')), 0, 'undo: the deleted list is gone for the student');

-- SBA stage
select tests.login('teacher_a2');
select throws_ok(format('select public.set_sba_stage_done(%L, %L, false)', tests.uid('sba_7a_s1'), tests.uid('student_a1')), 'PT403', null, 'undo: another teacher cannot untick');
select tests.login('teacher_a1');
select lives_ok(format('select public.set_sba_stage_done(%L, %L, false)', tests.uid('sba_7a_s1'), tests.uid('student_a1')), 'sba › teacher unticks stage');
select is((select count(*)::int from public.sba_stage_done where stage_id = tests.uid('sba_7a_s1')), 0, 'undo: the stage is no longer ticked');
select lives_ok(format('select public.set_sba_stage_done(%L, %L, true)', tests.uid('sba_7a_s1'), tests.uid('student_a1')), 'undo: ticking again still works');

:postgres
select is((select count(*)::int from public.audit_log
            where note like 'Undo:%' and actor_user_id in (tests.uid('teacher_a1'), tests.uid('admin_a'))
              and table_name in ('merit_points', 'study_lists', 'sba_stage_done')), 4,
  'undo › each undo written to the audit log');
select ok(exists (select 1 from public.audit_log where note = 'Undo: merit points taken back (Wrong student)' and table_name = 'merit_points'),
  'undo: the reason is kept in the log');

-- =====================================================================
-- sba › add a stage to an existing SBA (at most 8)
-- =====================================================================
select tests.login('teacher_a2');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Write up', current_date + 20), 'PT403', null, 'sba: another teacher cannot add a stage');
select tests.login('teacher_a1');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Write up', current_date + 2), 'PT400', null, 'sba: a new stage cannot be due before the last one');
select lives_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Write up', current_date + 20), 'sba › teacher adds stage to existing sba');
select is((select seq::int from public.sba_stages where assessment_id = tests.uid('sba_7a') and title = 'Write up'), 3, 'sba: the new stage comes last');
select lives_ok(format('select public.add_sba_stage(%L, %L, %L) from generate_series(1, 5)', tests.uid('sba_7a'), 'More', current_date + 30), 'sba: up to 8 stages');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'Ninth', current_date + 40), 'PT400', 'invalid_input', 'sba: a ninth stage is refused');
select tests.login('student_a1');
select throws_ok(format('select public.add_sba_stage(%L, %L, %L)', tests.uid('sba_7a'), 'X', current_date + 40), 'PT403', null, 'sba: a student cannot add a stage');
reset role;

select * from finish();
rollback;
