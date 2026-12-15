-- Test 20: the loopholes and bottlenecks round (15 December 2026).
-- Lists and summaries counted, capped and logged; the people-import
-- guard; and the attacker pass fixes.
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- lists › names and class lists only through logged functions
-- =====================================================================
:login('teacher_a1');
select is((select count(*)::int from public.pupil_list(p_class => tests.uid('class_7a'))), 13, 'lists › a teacher lists their class');
select is((select count(*)::int from public.pupil_list(p_class => tests.uid('class_8b'))), 0, 'lists › but not a class they do not teach');
select is((select count(*)::int from public.pupil_list(p_school => tests.uid('school_b'))), 0, 'lists › nor another school');
select is((select count(*)::int from public.pupil_list(p_ids => array[tests.uid('student_a2'), tests.uid('student_b1'), tests.uid('pupil_a1')])), 1,
  'lists › asked by id, only pupils they may see come back');
select throws_ok($$select * from public.pupil_list(p_class => tests.uid('class_7a'), p_ids => array[tests.uid('pupil_a1')])$$, 'PT400', null,
  'lists: one question at a time');
select throws_ok($$select * from public.pupil_list(p_ids => (select array_agg(gen_random_uuid()) from generate_series(1, 501)))$$, 'PT400', null,
  'lists: at most 500 ids');
:postgres
select is((select count(*)::int from public.audit_log where actor_user_id = tests.uid('teacher_a1') and action = 'list_open'
            and table_name = 'pupil_list'), 4, 'lists › every list is written in the log');
select is((select (new_data ->> 'rows')::int from public.audit_log where actor_user_id = tests.uid('teacher_a1') and action = 'list_open'
            order by id limit 1), 13, 'lists › the log says how many rows were listed');

:login('parent_a1');
select is((select count(*)::int from public.pupil_list()), 1, 'lists › a parent lists only their own child');
select is((select count(*)::int from public.students), 1, 'lists: a parent still reads their own child directly');
select is((select count(*)::int from public.profiles), 1, 'lists › a profile row is read directly only by its owner');
:login('student_a1');
select is((select count(*)::int from public.students), 1, 'lists: a student reads only themselves');
select is((select count(*)::int from public.pupil_list()), 1, 'lists: and lists only themselves');

-- Every summary and list function writes a log entry and is POST only (VOLATILE).
:postgres
select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.provolatile <> 'v'
     and p.proname in ('admin_alerts', 'attendance_summary', 'broadcast_status', 'driver_roster', 'early_warning', 'fee_overview',
                       'fee_statement', 'home_admin', 'home_driver', 'home_family', 'home_student', 'home_teacher',
                       'merit_totals_by_class', 'merits_family', 'merits_teacher', 'message_contacts', 'ministry_attendance',
                       'ministry_enrolment', 'ministry_schools', 'my_conversations', 'my_pupils', 'parent_incident_summaries',
                       'people_directory', 'sba_family', 'sba_grid', 'sba_teacher', 'school_overview', 'study_family',
                       'study_teacher', 'pupil_list')$$,
  'summaries › every list and summary function is POST only (a GET cannot read without a log entry)');
select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname like '%\_unlogged'
     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))$$,
  'summaries: the unlogged bodies cannot be called from the browser');
-- No function the browser can call reads a page of pupils without logging:
-- any public function whose answer has a name in it is in the logged list above,
-- a record function, or a one-person function.
select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
     and p.provolatile <> 'v' and p.prosrc ~* '(students|profiles)'
     and p.proname not in ('my_context', 'my_school_kind', 'current_privacy_notice', 'app_status', 'absence_photos_enabled',
                           'absence_photos_status', 'calendar_warnings', 'route_readiness', 'school_route_readiness',
                           'school_setup_problems', 'messaging_open_now', 'notice_read_count', 'driver_on_route',
                           'my_school_pins', 'my_remembered_phones', 'my_pin_phones', 'list_my_sessions', 'family_bus_location')$$,
  'lists › no read-only function that touches names or profiles is left unlogged');

:login('admin_a');
select lives_ok($$select public.home_admin(tests.uid('school_a'))$$, 'summaries: the admin home opens');
select lives_ok($$select public.early_warning(tests.uid('school_a'))$$, 'summaries: early warning opens');
select lives_ok($$select * from public.people_directory(tests.uid('school_a'), 'students')$$, 'summaries: the people list opens');
:login('parent_a1');
select lives_ok($$select public.home_family()$$, 'summaries: the family home opens');
:login('student_a1');
select lives_ok($$select public.home_student()$$, 'summaries: the student home opens');
:postgres
select is((select string_agg(table_name, ',' order by table_name) from public.audit_log
            where action = 'list_open' and actor_user_id in (tests.uid('admin_a'), tests.uid('parent_a1'), tests.uid('student_a1'))
              and table_name in ('home_admin', 'early_warning', 'people_directory', 'home_family', 'home_student')),
          'early_warning,home_admin,home_family,home_student,people_directory', 'summaries › home and dashboard reads are logged');
select is((select new_data ->> 'rows' from public.audit_log where action = 'list_open' and table_name = 'people_directory'
            and actor_user_id = tests.uid('admin_a')), '14', 'summaries: the people list logs its 14 rows');
-- The student home still keeps its row rules (it runs as the reader role, not as the owner).
select is(pg_get_userbyid(p.proowner), 'scholarhelm_record_reader', 'summaries: the student home keeps the row rules')
  from pg_proc p where p.proname = 'home_student_unlogged';

-- Mass listing: alert like mass record opening, then a cap.
update private.list_watch_settings set alert_rows = 20, cap_rows = 40;
:login('teacher_a1');
select lives_ok($$select * from public.pupil_list(p_class => tests.uid('class_7a'))$$, 'lists: 13 more rows');
:postgres
select is((select count(*)::int from public.notifications where kind = 'security_alert' and title = 'Many names and lists opened'
            and user_id = tests.uid('admin_a')), 1, 'lists › mass listing alerts the school admin');
select is((select count(*)::int from private.record_watch_alerts where user_id = tests.uid('teacher_a1') and kind = 'lists'), 1,
  'lists: one alert is recorded');
:login('teacher_a1');
select lives_ok($$select * from public.pupil_list(p_ids => array[tests.uid('pupil_a1')])$$, 'lists: a short list still works');
:postgres
select is((select count(*)::int from private.record_watch_alerts where user_id = tests.uid('teacher_a1') and kind = 'lists'), 1,
  'lists: at most one alert per 10 minutes');
:login('teacher_a1');
select throws_ok($$select * from public.pupil_list(p_class => tests.uid('class_7a'))$$, 'PT429', 'rate_limited',
  'lists › more rows than the hourly cap are refused');
:login('admin_a');
select lives_ok($$select * from public.pupil_list(p_class => tests.uid('class_7a'))$$, 'lists: the cap is per person');
:postgres
update private.list_watch_settings set alert_rows = 3000, cap_rows = 20000;

-- =====================================================================
-- import › a future people import must check a fresh sign-in and formulas
-- =====================================================================
-- No import exists yet. This guard fails the day one is added without
-- private.require_fresh_sign_in() and private.refuse_formula_cell().
create or replace function tests.imports_missing_guards() returns setof text language sql as $$
  select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private', 'records')
     and p.proname ~* '(import|bulk_add|upload_people|load_people|csv)'
     and p.proname not in ('refuse_formula_cell')
     and not (p.prosrc ~ 'require_fresh_sign_in' and p.prosrc ~ 'refuse_formula_cell')
$$;
select is_empty('select * from tests.imports_missing_guards()', 'import › every people-import function needs a fresh sign-in and refuses formulas');
-- The guard really catches one (made here and rolled back).
create function public.import_people_fake(p_rows jsonb) returns int language sql as $$ select 0 $$;
select results_eq('select * from tests.imports_missing_guards()', $$values ('public.import_people_fake')$$,
  'import: the guard catches an import without the checks');
drop function public.import_people_fake(jsonb);
select is(private.refuse_formula_cell('Shanice'), 'Shanice', 'import: a plain name passes');
select throws_ok($$select private.refuse_formula_cell('=HYPERLINK("http://x","y")')$$, 'PT400', null, 'import › a formula cell is refused');
select throws_ok($$select private.refuse_formula_cell('+1876 555 0100')$$, 'PT400', null, 'import: a cell starting with + is refused');
select throws_ok($$select private.refuse_formula_cell(E'\t=1+1')$$, 'PT400', null, 'import: a tab before a formula is refused');
select throws_ok($$select private.refuse_formula_cell('@SUM(A1)')$$, 'PT400', null, 'import: @ is refused');
select throws_ok($$select private.refuse_formula_cell('-2+3')$$, 'PT400', null, 'import: - is refused');


-- =====================================================================
-- perf › the busiest row rules work out the person's facts once
-- =====================================================================
select is_empty($$
  select tablename from pg_policies
   where schemaname = 'public'
     and tablename in ('attendance_registers', 'attendance_marks', 'marks', 'assessments', 'homework', 'study_lists', 'merit_points',
                       'homework_completions', 'sba_stage_done', 'study_ticks', 'guardian_links', 'memberships', 'classes',
                       'class_subjects', 'timetable_slots', 'students', 'incidents', 'absence_notes', 'progress_reports',
                       'academic_years', 'terms', 'subjects', 'grading_bands', 'grading_scales', 'notifications')
     and (qual ~ 'rls\.(is_admin|has_role|is_staff|can_read_student|can_read_class|teaches_student|teaches_class|is_guardian_of|is_student_self|in_class_family|has_cap|class_of_class_subject)\('
          or qual ~ 'records\.register_has_visible_mark'
          or replace(qual, 'SELECT auth.uid()', '') ~ 'auth\.uid\(\)')$$,
  'perf › the busiest row rules work out the person''s facts once (no helper call per row)');
select is_empty($$
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'rls' and p.proname like 'my\_%' and (p.provolatile <> 's' or not p.prosecdef
     or not exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""'))$$,
  'perf: the new helpers are STABLE, run with a fixed empty search_path');
:login('parent_a1');
select is((select count(*)::int from public.attendance_registers), 1, 'perf: a parent still sees exactly the register with their child''s mark');
:postgres

select * from finish();
rollback;
