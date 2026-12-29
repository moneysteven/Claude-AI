-- ScholarHelm JA - N+1 pass (29 December 2026). Performance only: the same
-- data, the same checks, the same log entries, in fewer requests.
--
-- 1. A parent's Attendance, Fees and Welfare screens asked the server once
--    per child (Attendance four times per child). These four functions take
--    the children shown on the screen and answer for all of them in one
--    request. They are SECURITY INVOKER: they do nothing the parent could
--    not do themselves. For each child they call the same public function
--    the screen called before, which checks that this is the caller's own
--    child (and fails with not_allowed if not), counts the read and writes
--    the same log or record-open entry as before. At most 20 children.
--
-- 2. The admin's school overview worked out each class's pupil count,
--    averages and pupil list by looking through every pupil of the school
--    four times per class. It now groups the pupils by class once. The
--    answer is identical (checked on the 50-school load-test copy).

create or replace function public.family_attendance_summaries(p_students uuid[], p_from date, p_to date)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare v_id uuid; v_out jsonb := '[]'::jsonb;
begin
  if cardinality(p_students) > 20 then
    raise exception using message = 'invalid_input', detail = 'Ask about 20 children at most.', errcode = 'PT400';
  end if;
  for v_id in select x.id from unnest(coalesce(p_students, '{}')) with ordinality x(id, n)
               where x.id is not null group by x.id order by min(x.n) loop
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'student_id', v_id, 'summary', public.attendance_summary(v_id, p_from, p_to)));
  end loop;
  return v_out;
end;
$$;

create or replace function public.family_attendance_records(p_students uuid[])
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare v_id uuid; v_out jsonb := '[]'::jsonb;
begin
  if cardinality(p_students) > 20 then
    raise exception using message = 'invalid_input', detail = 'Ask about 20 children at most.', errcode = 'PT400';
  end if;
  -- Through open_student_record, which logs each opening (step 3), as before.
  for v_id in select x.id from unnest(coalesce(p_students, '{}')) with ordinality x(id, n)
               where x.id is not null group by x.id order by min(x.n) loop
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'student_id', v_id, 'record', public.open_student_record(v_id, array['attendance'])));
  end loop;
  return v_out;
end;
$$;

create or replace function public.family_fee_statements(p_students uuid[])
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare v_id uuid; v_out jsonb := '[]'::jsonb;
begin
  if cardinality(p_students) > 20 then
    raise exception using message = 'invalid_input', detail = 'Ask about 20 children at most.', errcode = 'PT400';
  end if;
  for v_id in select x.id from unnest(coalesce(p_students, '{}')) with ordinality x(id, n)
               where x.id is not null group by x.id order by min(x.n) loop
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'student_id', v_id, 'statement', public.fee_statement(v_id)));
  end loop;
  return v_out;
end;
$$;

create or replace function public.family_incident_summaries(p_students uuid[])
returns table (student_id uuid, incident_id uuid, occurred_at timestamptz, category text, summary text, status public.incident_status)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare v_id uuid;
begin
  if cardinality(p_students) > 20 then
    raise exception using message = 'invalid_input', detail = 'Ask about 20 children at most.', errcode = 'PT400';
  end if;
  for v_id in select x.id from unnest(coalesce(p_students, '{}')) with ordinality x(id, n)
               where x.id is not null group by x.id order by min(x.n) loop
    return query select v_id, s.incident_id, s.occurred_at, s.category, s.summary, s.status
                   from public.parent_incident_summaries(v_id) s;
  end loop;
end;
$$;

revoke all on function public.family_attendance_summaries(uuid[], date, date) from public, anon;
revoke all on function public.family_attendance_records(uuid[]) from public, anon;
revoke all on function public.family_fee_statements(uuid[]) from public, anon;
revoke all on function public.family_incident_summaries(uuid[]) from public, anon;
grant execute on function public.family_attendance_summaries(uuid[], date, date) to authenticated;
grant execute on function public.family_attendance_records(uuid[]) to authenticated;
grant execute on function public.family_fee_statements(uuid[]) to authenticated;
grant execute on function public.family_incident_summaries(uuid[]) to authenticated;

create or replace function private.school_overview_unlogged(p_school uuid)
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
  , per_class as (
    -- One grouped pass over the pupils (N+1 pass, 29 December 2026), instead
    -- of four look-ups of the whole school's pupils for every class.
    select r.class_id, count(*) as children,
           round(avg(r.att), 0) as attendance_percent,
           round(avg(r.avg_mark), 0) as average_mark,
           jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'attendance_percent', r.att,
                                        'average_mark', r.avg_mark, 'subjects', r.subjects)
                     order by r.name) as students
      from kid_rows r group by r.class_id
  )
  select jsonb_build_object(
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'name', c.name, 'grade_level', c.grade_level,
               'teacher', pr.first_name || ' ' || pr.last_name,
               'children', coalesce(pc.children, 0),
               'attendance_percent', pc.attendance_percent,
               'average_mark', pc.average_mark,
               'students', coalesce(pc.students, '[]'::jsonb))
             order by c.grade_level, c.name)
        from public.classes c
        left join public.memberships m on m.id = c.form_teacher_id
        left join public.profiles pr on pr.id = m.user_id
        left join per_class pc on pc.class_id = c.id
       where c.school_id = p_school and c.deleted_at is null
         and c.academic_year_id = private.current_year(p_school)), '[]'::jsonb),
    'needs_attention', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name,
               'class', c.name,
               'attendance_percent', r.att, 'average_mark', r.avg_mark) order by r.name)
        from kid_rows r
        left join public.classes c on c.id = r.class_id
       where r.att < coalesce((select ss.attendance_alert_percent from public.school_settings ss where ss.school_id = p_school), 85)
          or r.avg_mark < 50), '[]'::jsonb)
  ) into v;
  return v;
end;
$function$

;

-- 3. The one view that still read with its owner's rights. Only the database
--    owner can read it (no grants), so nothing changes for anyone; it now
--    follows the rule that every view reads with the reader's own row rules.
alter view private.directory_problems set (security_invoker = true);
