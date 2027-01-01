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
     and p.proname in ('admin_alerts', 'attendance_summary', 'broadcast_status', 'early_warning', 'fee_overview',
                       'fee_statement', 'home_admin', 'home_family', 'home_student', 'home_teacher',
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
                           'school_setup_problems', 'messaging_open_now', 'notice_read_count',
                           -- notice_receipts (Stage 2 CP3): counts of readers, never a name, like notice_read_count.
                           'notice_receipts',
                           'my_school_pins', 'my_bus_settings', 'my_remembered_phones', 'my_pin_phones', 'list_my_sessions', 'family_bus_location')$$,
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

-- =====================================================================
-- attack › the attacker pass
-- =====================================================================
-- GraphQL: hosted projects start with it on; the app never uses it.
select hasnt_extension('pg_graphql', 'attack › GraphQL is off (no second way into the tables)');

-- The upload inbox: at most 10 files a day per person that the Edge
-- Function has not taken away yet.
:login('parent_a1');
select lives_ok(format($$insert into storage.objects (bucket_id, name, owner_id)
  select 'inbox', %L || '/' || %L || '/' || gen_random_uuid() || '.bin', %L from generate_series(1, 10)$$,
  tests.uid('school_a'), tests.uid('parent_a1'), tests.uid('parent_a1')),
  'attack: a parent can put files in their inbox folder');
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id)
  values ('inbox', %L || '/' || %L || '/' || gen_random_uuid() || '.bin', %L)$$,
  tests.uid('school_a'), tests.uid('parent_a1'), tests.uid('parent_a1')), '42501', null,
  'attack › the inbox refuses an 11th unchecked file in a day (no filling the storage)');
:login('teacher_a1');
select lives_ok(format($$insert into storage.objects (bucket_id, name, owner_id)
  values ('inbox', %L || '/' || %L || '/' || gen_random_uuid() || '.bin', %L)$$,
  tests.uid('school_a'), tests.uid('teacher_a1'), tests.uid('teacher_a1')),
  'attack: the cap is per person (a teacher can still upload)');
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id)
  values ('inbox', %L || '/' || %L || '/' || gen_random_uuid() || '.bin', %L)$$,
  tests.uid('school_a'), tests.uid('parent_a1'), tests.uid('teacher_a1')), '42501', null,
  'attack: nobody uploads into another person''s inbox folder');
:postgres

-- "Not a number" is greater than every number in PostgreSQL, so "> 0"
-- alone let it through. The tables refuse it now.
insert into public.fee_items (id, school_id, academic_year_id, name, amount_jmd)
values (tests.uid('fee_nan'), tests.uid('school_a'), tests.uid('year_a'), 'Lab fee', 2000);
select throws_ok($$update public.fee_items set amount_jmd = 'NaN' where id = tests.uid('fee_nan')$$, '23514', null,
  'attack › a fee cannot be "not a number"');
select throws_ok($$update public.marks set score = 'NaN' where id = tests.uid('mark_a1')$$, '23514', null,
  'attack › a mark cannot be "not a number"');
select throws_ok($$update public.assessments set max_score = 'NaN' where id = tests.uid('assess_7a')$$, '23514', null,
  'attack: a highest score cannot be "not a number"');
select is_empty($$
  select t.relname || '.' || a.attname from pg_attribute a join pg_class t on t.oid = a.attrelid
   where t.relnamespace = 'public'::regnamespace and t.relkind = 'r' and a.atttypid = 'numeric'::regtype and not a.attisdropped
     and (a.attname like '%amount%' or a.attname in ('score', 'max_score', 'accuracy_m'))
     and not exists (select 1 from pg_constraint k where k.conrelid = t.oid and k.contype = 'c'
                       and pg_get_constraintdef(k.oid) ~ ('\m' || a.attname || '\M.*(''NaN''|<=)'))$$,
  'attack: every money, score and accuracy column refuses "not a number"');

-- Realtime: nothing is published and no channel rule lets anyone listen,
-- except the live bus positions (Checkpoint 4, the owner: "stream updates
-- with Supabase Realtime"). Realtime sends each change only to the people
-- that table's read rule allows: the bus's own school.
select is((select string_agg(tablename::text collate "default", ', ') from pg_publication_tables where pubname = 'supabase_realtime'),
  'bus_positions',
  'attack: only the live bus positions are sent out over realtime');
select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename::text = 'bus_positions'
                    and strpos(qual collate "C", 'sees_school_buses') > 0), 'attack: and they keep their own-school read rule');
select is_empty($$select policyname from pg_policies where schemaname = 'realtime'$$,
  'attack: no realtime channel rule (private channels are closed)');

-- Every write the browser can make goes through a function and is
-- logged: no browser write grants on any public table, and every table
-- except the listed high-volume or system ones has the audit trigger.
select is_empty($$
  select c.relname || ' ' || r.rolname from pg_class c cross join (values ('anon'), ('authenticated')) r(rolname)
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p')
     and (has_table_privilege(r.rolname, c.oid, 'insert') or has_table_privilege(r.rolname, c.oid, 'update')
          or has_table_privilege(r.rolname, c.oid, 'delete') or has_table_privilege(r.rolname, c.oid, 'truncate'))$$,
  'attack: the browser cannot write any table directly');
select is_empty($$
  select c.relname from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     -- bus_zones (Checkpoint 4): a family's private home pin is kept out of the audit log on purpose.
     and c.relname not in ('bus_positions', 'bus_zones', 'notifications', 'parishes', 'public_holidays', 'rate_limit_counters', 'sign_in_attempts')
     and not exists (select 1 from pg_trigger t where t.tgrelid = c.oid and not t.tgisinternal and t.tgfoid::regproc::text ilike '%audit%')$$,
  'attack: every table but the listed high-volume ones writes to the audit log');
select is_empty($$
  select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where p.prosecdef and n.nspname in ('public', 'private', 'rls', 'records', 'api_guard')
     and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')$$,
  'attack: every SECURITY DEFINER function has a fixed search_path');
select is_empty($$
  select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
     and has_function_privilege('anon', p.oid, 'execute') and p.proname not in ('app_status', 'current_privacy_notice')$$,
  'attack: a signed-out visitor can call only the app status and the privacy notice');

select * from finish();
rollback;
