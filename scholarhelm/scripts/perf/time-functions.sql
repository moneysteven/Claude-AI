-- ScholarHelm JA - times every list, record and home function, and the
-- table reads the row rules guard, on the large fake school
-- (scripts/perf/big-school.sql). Median of 5 runs, in milliseconds, as
-- the person who would call it. Run by scripts/perf/run.sh. Everything
-- it writes (log entries, counters) is rolled back.
\set ON_ERROR_STOP on
\pset footer off
begin;
create or replace function pg_temp.pid(p text) returns uuid language sql immutable as $$ select md5('perf:' || p)::uuid $$;
update private.list_watch_settings set cap_rows = 100000000, alert_rows = 100000000;
update private.rate_limit_rules set max_hits = 100000000 where fn = 'reads';

set statement_timeout = '60s';
create temp table timings (who text, what text, ms numeric, rows_back int) on commit drop;
grant all on timings to authenticated;

create or replace function pg_temp.as_person(p_who text) returns void language plpgsql as $$
declare v_at bigint := extract(epoch from now())::bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.pid(p_who), 'role', 'authenticated', 'aal', 'aal2',
    'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_at)))::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function pg_temp.time_it(p_who text, p_what text, p_sql text) returns void language plpgsql as $$
declare t0 timestamptz; v numeric[] := '{}'; n int; i int; m text[];
begin
  -- Ids are put in as text first: the person cannot call pg_temp functions.
  for m in select regexp_matches(p_sql, $r$pg_temp\.pid\('([^']*)'\)$r$, 'g') loop
    p_sql := replace(p_sql, format('pg_temp.pid(%L)', m[1]), format('%L::uuid', pg_temp.pid(m[1])));
  end loop;
  for i in 1 .. 5 loop
    perform pg_temp.as_person(p_who);
    t0 := clock_timestamp();
    begin
      execute 'select count(*) from (' || p_sql || ') x' into n;
    exception when query_canceled then
      -- Over 60 s (statement_timeout): recorded as a timeout, not measured again.
      perform set_config('role', 'postgres', true);
      insert into timings values (p_who, p_what || ' (TIMEOUT over 60 s for 5 runs)', 60000, null);
      return;
    end;
    v := v || (extract(epoch from clock_timestamp() - t0) * 1000)::numeric;
    perform set_config('role', 'postgres', true);
  end loop;
  insert into timings values (p_who, p_what, round((select percentile_cont(0.5) within group (order by x) from unnest(v) x)::numeric, 1), n);
end;
$$;

-- Home screens and dashboards
select from pg_temp.time_it('admin', 'home_admin', $$select public.home_admin(pg_temp.pid('school'))$$);
select from pg_temp.time_it('teacher1', 'home_teacher', $$select public.home_teacher(pg_temp.pid('school'))$$);
select from pg_temp.time_it('parent1', 'home_family', $$select public.home_family()$$);
select from pg_temp.time_it('admin', 'early_warning (admin)', $$select public.early_warning(pg_temp.pid('school'))$$);
select from pg_temp.time_it('teacher1', 'early_warning (teacher)', $$select public.early_warning(pg_temp.pid('school'))$$);
select from pg_temp.time_it('admin', 'admin_alerts', $$select public.admin_alerts(pg_temp.pid('school'))$$);
select from pg_temp.time_it('admin', 'school_overview', $$select public.school_overview(pg_temp.pid('school'))$$);
select from pg_temp.time_it('admin', 'merit_totals_by_class', $$select public.merit_totals_by_class(pg_temp.pid('school'))$$);
select from pg_temp.time_it('teacher1', 'merits_teacher', $$select public.merits_teacher(pg_temp.pid('school'))$$);
select from pg_temp.time_it('parent1', 'merits_family', $$select public.merits_family()$$);
select from pg_temp.time_it('teacher1', 'sba_teacher', $$select public.sba_teacher(pg_temp.pid('school'))$$);
select from pg_temp.time_it('parent1', 'sba_family', $$select public.sba_family()$$);
select from pg_temp.time_it('teacher1', 'study_teacher', $$select public.study_teacher(pg_temp.pid('school'))$$);
select from pg_temp.time_it('parent1', 'study_family', $$select public.study_family()$$);
select from pg_temp.time_it('parent1', 'attendance_summary', $$select public.attendance_summary(pg_temp.pid('student1'), date '2026-09-01', date '2026-12-18')$$);
select from pg_temp.time_it('admin', 'fee_overview', $$select public.fee_overview(pg_temp.pid('school'), null)$$);
select from pg_temp.time_it('parent1', 'fee_statement', $$select public.fee_statement(pg_temp.pid('student1'))$$);
select from pg_temp.time_it('parent1', 'message_contacts', $$select public.message_contacts(pg_temp.pid('student1'))$$);
select from pg_temp.time_it('teacher1', 'my_conversations', $$select public.my_conversations()$$);
-- Lists
select from pg_temp.time_it('admin', 'pupil_list (whole school)', $$select * from public.pupil_list(pg_temp.pid('school'))$$);
select from pg_temp.time_it('teacher1', 'pupil_list (all taught)', $$select * from public.pupil_list()$$);
select from pg_temp.time_it('teacher1', 'pupil_list (one class)', $$select * from public.pupil_list(p_class => pg_temp.pid('class1'))$$);
select from pg_temp.time_it('teacher1', 'my_pupils', $$select * from public.my_pupils()$$);
select from pg_temp.time_it('admin', 'people_directory students', $$select * from public.people_directory(pg_temp.pid('school'), 'students')$$);
select from pg_temp.time_it('admin', 'people_directory parents', $$select * from public.people_directory(pg_temp.pid('school'), 'parents')$$);
select from pg_temp.time_it('admin', 'people_directory staff', $$select * from public.people_directory(pg_temp.pid('school'), 'staff')$$);
-- Records
select from pg_temp.time_it('teacher1', 'open_student_record (teacher)', $$select public.open_student_record(pg_temp.pid('student1'))$$);
select from pg_temp.time_it('parent1', 'open_student_record (parent)', $$select public.open_student_record(pg_temp.pid('student1'))$$);
select from pg_temp.time_it('admin', 'open_student_record (admin)', $$select public.open_student_record(pg_temp.pid('student1'))$$);
select from pg_temp.time_it('teacher1', 'register_marks', $$select public.register_marks(pg_temp.pid('reg1:2026-12-10'))$$);
select from pg_temp.time_it('teacher1', 'assessment_marks', $$select public.assessment_marks((select id from public.assessments where class_subject_id = pg_temp.pid('cs1:7') limit 1))$$);
select from pg_temp.time_it('teacher1', 'my_reported_incidents', $$select public.my_reported_incidents(100)$$);
-- Table reads guarded by the row rules (helper functions in every policy)
select from pg_temp.time_it('teacher1', 'table classes', $$select id from public.classes$$);
select from pg_temp.time_it('teacher1', 'table guardian_links', $$select id from public.guardian_links$$);
select from pg_temp.time_it('teacher1', 'table attendance_registers', $$select id from public.attendance_registers$$);
select from pg_temp.time_it('teacher1', 'table assessments', $$select id from public.assessments$$);
select from pg_temp.time_it('teacher1', 'table homework', $$select id from public.homework$$);
select from pg_temp.time_it('teacher1', 'table timetable_slots', $$select id from public.timetable_slots$$);
select from pg_temp.time_it('parent1', 'table attendance_registers', $$select id from public.attendance_registers$$);
select from pg_temp.time_it('parent1', 'table homework', $$select id from public.homework$$);
select from pg_temp.time_it('admin', 'table merit_points', $$select id from public.merit_points$$);
select from pg_temp.time_it('admin', 'table absence_notes', $$select id from public.absence_notes$$);
select from pg_temp.time_it('admin', 'table memberships', $$select id from public.memberships$$);

-- Scale audit (28 December 2026): reads of the tables whose row rules
-- were rewritten, with 49 more fake schools loaded (many-schools.sql).
select from pg_temp.time_it('parent1', 'table notices', $$select id from public.notices order by publish_at desc limit 50$$);
select from pg_temp.time_it('parent1', 'table notifications (latest 50)', $$select id from public.notifications order by created_at desc limit 50$$);
select from pg_temp.time_it('parent1', 'table fee_charges', $$select id from public.fee_charges$$);
select from pg_temp.time_it('parent1', 'table consents', $$select id from public.consents$$);
select from pg_temp.time_it('parent1', 'table calendar_events', $$select id from public.calendar_events$$);
select from pg_temp.time_it('parent1', 'table broadcasts', $$select id from public.broadcasts$$);
select from pg_temp.time_it('teacher1', 'table notices', $$select id from public.notices order by publish_at desc limit 50$$);
select from pg_temp.time_it('admin', 'table attendance_registers (one day)', $$select id from public.attendance_registers where school_id = pg_temp.pid('school') and register_date = date '2026-12-10'$$);
select from pg_temp.time_it('admin', 'table notices', $$select id from public.notices order by publish_at desc limit 50$$);
select from pg_temp.time_it('admin', 'table guardian_links', $$select id from public.guardian_links$$);
select from pg_temp.time_it('admin', 'table broadcast_receipts', $$select broadcast_id from public.broadcast_receipts$$);
select from pg_temp.time_it('admin', 'table fee_charges', $$select id from public.fee_charges$$);
select from pg_temp.time_it('admin', 'table consents', $$select id from public.consents$$);

select who, what, ms, rows_back from timings order by ms desc;
rollback;
