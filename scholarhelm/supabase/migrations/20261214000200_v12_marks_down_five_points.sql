-- ScholarHelm JA - migration v12: "marks down" means a real drop.
-- Owner decision (14 December 2026, docs/design/V12-MAKEOVER.md):
-- a subject counts as "down" only when the student's latest released
-- mark is 5 percentage points or more below the one before it in the
-- same subject. Smaller changes are normal test-to-test variation.
-- A student is still listed when attendance this term is under 90%, or
-- when they are down in 2 or more subjects. Everything else about
-- early_warning (who sees what, the reasons in plain words) is unchanged.

create or replace function public.early_warning(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_whole boolean; v_me uuid; v_classes uuid[]; v_scope text; v_term public.terms; v_to date;
begin
  perform private.require_signed_in();
  v_whole := rls.is_admin(p_school) or rls.has_cap(p_school, 'counsellor') or rls.has_cap(p_school, 'behaviour_lead');
  if v_whole then
    v_scope := 'school';
    select coalesce(array_agg(c.id), '{}') into v_classes from public.classes c where c.school_id = p_school and c.deleted_at is null;
  else
    v_me := rls.my_membership(p_school, 'teacher');
    if v_me is null then perform private.fail('not_allowed'); end if;
    select coalesce(array_agg(c.id), '{}') into v_classes from public.classes c
     where c.school_id = p_school and c.deleted_at is null and c.form_teacher_id = v_me;
    v_scope := 'form';
    if cardinality(v_classes) = 0 then
      v_scope := 'taught';
      select coalesce(array_agg(distinct c.id), '{}') into v_classes from public.classes c
        join public.class_subjects cs on cs.class_id = c.id
       where c.school_id = p_school and c.deleted_at is null and cs.teacher_id = v_me;
    end if;
  end if;

  select * into v_term from public.terms where id = private.current_term(p_school);
  v_to := least(private.today_jm(), v_term.ends_on);

  return jsonb_build_object(
    'scope', v_scope,
    'term', case when v_term.id is not null then jsonb_build_object('name', v_term.name, 'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on) end,
    'threshold', 90,
    'students', coalesce((
      with pupils as (
        select s.id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name, c.name as class, c.grade_level
          from public.students s join public.classes c on c.id = s.class_id
         where s.class_id = any (v_classes) and s.deleted_at is null and s.status = 'enrolled'
      ),
      att as (
        select p.id,
               count(*) as total,
               count(*) filter (where am.status in ('present', 'late')) as attended,
               count(*) filter (where am.status = 'excused') as excused
          from pupils p
          join public.attendance_marks am on am.student_id = p.id
          join public.attendance_registers r on r.id = am.register_id
         where v_term.id is not null and r.register_date between v_term.starts_on and v_to
         group by p.id
      ),
      pct as (
        select id, round(100.0 * attended / nullif(total - excused, 0), 1) as attendance from att
      ),
      ranked as (
        select p.id, sj.name as subject,
               100.0 * mk.score / a.max_score as exact,
               round(100.0 * mk.score / a.max_score) as pc,
               row_number() over (partition by p.id, a.class_subject_id order by coalesce(a.released_at, a.created_at) desc, a.created_at desc) as rn
          from pupils p
          join public.marks mk on mk.student_id = p.id and mk.score is not null
          join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sj on sj.id = cs.subject_id
      ),
      drops as (
        select l.id, count(*) as n,
               string_agg(l.subject || ' ' || prev.pc || '% to ' || l.pc || '%', ', ' order by l.subject) as detail
          from ranked l join ranked prev on prev.id = l.id and prev.subject = l.subject and prev.rn = 2
         where l.rn = 1 and prev.exact - l.exact >= 5
         group by l.id
      )
      select jsonb_agg(jsonb_build_object(
               'student_id', p.id, 'name', p.name, 'class', p.class,
               'attendance_percent', pc.attendance,
               'subjects_down', coalesce(d.n, 0),
               'reasons', to_jsonb(array_remove(array[
                  case when pc.attendance < 90 then 'Attendance this term is ' || trim(to_char(pc.attendance, 'FM990.0')) || '% (under 90%).' end,
                  case when coalesce(d.n, 0) >= 2 then 'Marks down in ' || d.n || ' subjects: ' || d.detail || '.' end], null)))
             order by p.grade_level, p.class, p.name)
        from pupils p
        left join pct pc on pc.id = p.id
        left join drops d on d.id = p.id
       where pc.attendance < 90 or coalesce(d.n, 0) >= 2), '[]'::jsonb));
end;
$$;

revoke all on function public.early_warning(uuid) from public, anon;
grant execute on function public.early_warning(uuid) to authenticated;
