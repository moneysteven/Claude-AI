-- Test 38: the N+1 pass (owner, Tuesday 29 December 2026). Performance only.
-- A parent's Attendance, Fees and Welfare screens now ask once for all their
-- children instead of once per child, and the admin's school overview groups
-- its pupils by class once. Checked here: the new functions run as the
-- signed-in person (SECURITY INVOKER), answer exactly what the old one-child
-- functions answered, refuse a child who is not the caller's, keep the same
-- log and record-open entries, and the overview's answer is unchanged.
-- Every view runs with the reader's own row rules (security_invoker).
begin;
\ir _fixture.sql
select * from no_plan();

-- =====================================================================
-- n+1 › shape: run as the person, a read that logs (POST only), not for visitors
-- =====================================================================
select is((select string_agg(proname, ', ' order by proname) from pg_proc
            where pronamespace = 'public'::regnamespace and proname in ('family_attendance_summaries', 'family_attendance_records', 'family_fee_statements', 'family_incident_summaries')
              and not prosecdef and provolatile = 'v' and proconfig @> array['search_path=""']),
  'family_attendance_records, family_attendance_summaries, family_fee_statements, family_incident_summaries',
  'n+1 › shape: the four family functions are SECURITY INVOKER, volatile (they log), with a fixed search_path');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname like 'family\_%s' and proname in ('family_attendance_summaries', 'family_attendance_records', 'family_fee_statements', 'family_incident_summaries')
             and has_function_privilege('anon', oid, 'execute')), 0, 'n+1: a signed-out visitor cannot call them');
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname in ('family_attendance_summaries', 'family_attendance_records', 'family_fee_statements', 'family_incident_summaries')
             and has_function_privilege('authenticated', oid, 'execute')), 4, 'n+1: a signed-in person can');
select is((select string_agg(n.nspname || '.' || c.relname, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where c.relkind = 'v' and n.nspname in ('public', 'private', 'records', 'rls')
              and not coalesce(c.reloptions @> array['security_invoker=true'], false)), null,
  'n+1 › views: every view reads with the reader''s own row rules (security_invoker)');

-- Pam (parent_a1) has a second child for these checks: Sam, also at school A.
insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact)
values (tests.uid('school_a'), tests.uid('student_a2'), tests.uid('parent_a1'), 'mother', false, false);
update private.list_watch_settings set cap_rows = 100000000, alert_rows = 100000000;

-- =====================================================================
-- n+1 › same answers as the one-child functions
-- =====================================================================
:login('parent_a1');
select is(public.family_fee_statements(array[tests.uid('student_a1'), tests.uid('student_a2')]),
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'statement', public.fee_statement(tests.uid('student_a1'))),
                    jsonb_build_object('student_id', tests.uid('student_a2'), 'statement', public.fee_statement(tests.uid('student_a2')))),
  'n+1 › fees: both children''s statements in one call, the same as asking one at a time');
select is(public.family_attendance_summaries(array[tests.uid('student_a1'), tests.uid('student_a2')], current_date - 60, current_date),
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'summary', public.attendance_summary(tests.uid('student_a1'), current_date - 60, current_date)),
                    jsonb_build_object('student_id', tests.uid('student_a2'), 'summary', public.attendance_summary(tests.uid('student_a2'), current_date - 60, current_date))),
  'n+1 › attendance: both children''s summaries in one call, the same as one at a time');
select ok((public.family_attendance_summaries(array[tests.uid('student_a1')], current_date - 60, current_date) -> 0 -> 'summary' ->> 'absent')::int >= 1,
  'n+1: Sasha''s absence in the fixture is counted');
select is(public.family_attendance_records(array[tests.uid('student_a1'), tests.uid('student_a2')]),
  jsonb_build_array(jsonb_build_object('student_id', tests.uid('student_a1'), 'record', public.open_student_record(tests.uid('student_a1'), array['attendance'])),
                    jsonb_build_object('student_id', tests.uid('student_a2'), 'record', public.open_student_record(tests.uid('student_a2'), array['attendance']))),
  'n+1 › days: both children''s attendance records in one call, the same as one at a time');
select results_eq(
  $$select incident_id, category, summary from public.family_incident_summaries(array[tests.uid('student_a1'), tests.uid('student_a2')]) order by occurred_at desc$$,
  $$select incident_id, category, summary from public.parent_incident_summaries(tests.uid('student_a1'))
    union all select incident_id, category, summary from public.parent_incident_summaries(tests.uid('student_a2'))$$,
  'n+1 › welfare: both children''s notes from the school in one call, the same rows as one at a time');
select is((select array_agg(distinct student_id) from public.family_incident_summaries(array[tests.uid('student_a1')])), array[tests.uid('student_a1')],
  'n+1: each note says which child it is about');
select is((select count(*)::int from public.family_incident_summaries(array[tests.uid('student_a1')]) where incident_id = tests.uid('incident_private')), 0,
  'n+1: a note the school did not share with the parent is still not shown');
select is(public.family_fee_statements(array[]::uuid[]), '[]'::jsonb, 'n+1: no children, an empty answer');
select is(public.family_fee_statements(array[tests.uid('student_a1'), tests.uid('student_a1')]) -> 1, null, 'n+1: a child named twice is answered once');

-- =====================================================================
-- n+1 › privacy: only the caller's own children, all or nothing
-- =====================================================================
:login('parent_b');
select throws_ok($$select public.family_fee_statements(array[tests.uid('student_a1')])$$, 'PT403', 'not_allowed', 'n+1 › privacy: another family''s child is refused (fees)');
select throws_ok($$select public.family_attendance_summaries(array[tests.uid('student_b1'), tests.uid('student_a1')], current_date - 60, current_date)$$, 'PT403', 'not_allowed',
  'n+1: one other child in the list refuses the whole call (attendance)');
select throws_ok($$select public.family_attendance_records(array[tests.uid('student_a1')])$$, 'PT403', 'not_allowed', 'n+1: another family''s record is refused');
select throws_ok($$select * from public.family_incident_summaries(array[tests.uid('student_a1')])$$, 'PT403', 'not_allowed', 'n+1: another family''s notes are refused');
:login('teacher_b');
select throws_ok($$select public.family_fee_statements(array[tests.uid('student_a1')])$$, 'PT403', 'not_allowed', 'n+1: another school''s teacher is refused');
:login('outsider');
select throws_ok($$select * from public.family_incident_summaries(array[tests.uid('student_b1')])$$, 'PT403', 'not_allowed', 'n+1: a person with no link to the child is refused');
:anon
select throws_ok($$select public.family_fee_statements(array[tests.uid('student_a1')])$$, '42501', null, 'n+1: a signed-out visitor is refused');
:login('parent_a1');
select throws_ok(format('select public.family_fee_statements(%L::uuid[])', (select array_agg(gen_random_uuid()) from generate_series(1, 21))), 'PT400', 'invalid_input',
  'n+1: at most 20 children in one call');

-- =====================================================================
-- n+1 › the same log and record-open entries as before
-- =====================================================================
:postgres
create temp table before_n on commit drop as
  select (select count(*) from public.audit_log where actor_user_id = tests.uid('parent_a1') and action = 'record_open') as opens,
         (select count(*) from public.audit_log where actor_user_id = tests.uid('parent_a1') and action = 'list_open' and table_name = 'fee_statement') as fee_logs;
grant select on before_n to authenticated;
:login('parent_a1');
select lives_ok($$select public.family_attendance_records(array[tests.uid('student_a1'), tests.uid('student_a2')])$$, 'n+1: Pam opens both children''s days in one call');
select lives_ok($$select public.family_fee_statements(array[tests.uid('student_a1'), tests.uid('student_a2')])$$, 'n+1: and both statements in one call');
:postgres
select is((select count(*) from public.audit_log where actor_user_id = tests.uid('parent_a1') and action = 'record_open') - (select opens from before_n), 2::bigint,
  'n+1 › log: each child''s record opening is still logged, one entry per child');
select is((select count(*) from public.audit_log where actor_user_id = tests.uid('parent_a1') and action = 'list_open' and table_name = 'fee_statement') - (select fee_logs from before_n), 2::bigint,
  'n+1: each child''s statement is still logged as a list read');

-- =====================================================================
-- n+1 › school overview: grouped once per school, the same answer as before
-- =====================================================================
-- The overview as it was before this pass (four look-ups of every pupil for each class),
-- kept here only to compare answers. Rolled back with the test.
create function tests.school_overview_before(p_school uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb; v_from date;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  v_from := coalesce((select t.starts_on from public.terms t
                       where t.school_id = p_school and private.today_jm() between t.starts_on and t.ends_on
                       order by t.starts_on desc limit 1), private.today_jm() - 90);
  with kids as (
    select s.id, s.class_id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name
      from public.students s
     where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
  ), att as (
    -- Each pupil through the student index (scale audit): the cost follows
    -- the size of the school, not the number of schools on the system.
    select k.id as student_id, x.counted, x.here
      from kids k
      cross join lateral (
        select count(*) filter (where m.status <> 'excused') as counted,
               count(*) filter (where m.status in ('present', 'late')) as here
          from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
         where m.student_id = k.id and r.register_date >= v_from) x
  ), subj as (
    select k.id as student_id, x.name, x.percent, x.comment
      from kids k
      cross join lateral (
        select sb.name,
               round(avg(100.0 * mk.score / a.max_score) filter (where mk.score is not null), 0) as percent,
               (array_agg(mk.comment order by a.created_at desc) filter (where mk.comment is not null))[1] as comment
          from public.marks mk
          join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sb on sb.id = cs.subject_id
         where mk.student_id = k.id
         group by sb.name) x
  ), subj_j as (
    select x.student_id,
           jsonb_agg(jsonb_build_object('name', x.name, 'percent', x.percent, 'comment', x.comment) order by x.name) as subjects,
           round(avg(x.percent), 0) as avg_mark
      from subj x group by x.student_id
  ), kid_rows as (
    select k.id, k.class_id, k.name,
           case when coalesce(a.counted, 0) = 0 then null else round(100.0 * a.here / a.counted, 0) end as att,
           coalesce(sj.subjects, '[]'::jsonb) as subjects, sj.avg_mark
      from kids k left join att a on a.student_id = k.id left join subj_j sj on sj.student_id = k.id
  )
  select jsonb_build_object(
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'name', c.name, 'grade_level', c.grade_level,
               'teacher', (select pr.first_name || ' ' || pr.last_name from public.memberships m
                             join public.profiles pr on pr.id = m.user_id where m.id = c.form_teacher_id),
               'children', (select count(*) from kid_rows r where r.class_id = c.id),
               'attendance_percent', (select round(avg(r.att), 0) from kid_rows r where r.class_id = c.id),
               'average_mark', (select round(avg(r.avg_mark), 0) from kid_rows r where r.class_id = c.id),
               'students', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'attendance_percent', r.att,
                                                                         'average_mark', r.avg_mark, 'subjects', r.subjects)
                                                      order by r.name)
                                       from kid_rows r where r.class_id = c.id), '[]'::jsonb))
             order by c.grade_level, c.name)
        from public.classes c
       where c.school_id = p_school and c.deleted_at is null
         and c.academic_year_id = private.current_year(p_school)), '[]'::jsonb),
    'needs_attention', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name,
               'class', (select name from public.classes where id = r.class_id),
               'attendance_percent', r.att, 'average_mark', r.avg_mark) order by r.name)
        from kid_rows r
       where r.att < coalesce((select ss.attendance_alert_percent from public.school_settings ss where ss.school_id = p_school), 85)
          or r.avg_mark < 50), '[]'::jsonb)
  ) into v;
  return v;
end;
$function$

;
grant execute on function tests.school_overview_before(uuid) to authenticated;
-- A third class with no pupils, and a pupil with no marks, so the empty cases are compared too.
insert into public.classes (id, school_id, academic_year_id, name, grade_level)
select tests.uid('class_9z'), c.school_id, c.academic_year_id, '9Z', 9 from public.classes c where c.id = tests.uid('class_7a');
:login('admin_a');
select is(public.school_overview(tests.uid('school_a')), tests.school_overview_before(tests.uid('school_a')),
  'n+1 › overview: school A''s overview is exactly the same as before');
select is((select (c ->> 'children')::int from jsonb_array_elements(public.school_overview(tests.uid('school_a')) -> 'classes') c where c ->> 'name' = '7A'),
  13, 'n+1: 7A''s pupil count is its 13 pupils (the fixture)');
select is((select c -> 'students' from jsonb_array_elements(public.school_overview(tests.uid('school_a')) -> 'classes') c where c ->> 'name' = '9Z'), '[]'::jsonb,
  'n+1: a class with no pupils still shows, with no pupils');
:login('admin_b');
select is(public.school_overview(tests.uid('school_b')), tests.school_overview_before(tests.uid('school_b')),
  'n+1: school B''s overview is exactly the same as before');
select throws_ok($$select public.school_overview(tests.uid('school_a'))$$, 'PT403', 'not_allowed', 'n+1: still only for the school''s own admin');

select * from finish();
rollback;
