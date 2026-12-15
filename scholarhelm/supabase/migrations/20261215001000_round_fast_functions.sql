-- ScholarHelm JA - loopholes round (15 December 2026), part 4: the
-- slowest functions on the large FAKE school, rewritten to work on
-- whole sets instead of one pupil at a time. Same answers, same rights.
--
--   school_overview   9.3 s -> see docs/CHANGES-2026-12-15.md (it ran
--                     the per-child progress query 1,500 times)
--   pupil_list        2.2-2.7 s (a rights check per pupil)
--   my_pupils         0.9 s, merits_teacher 0.8 s (the same)

-- Pupils the caller may list: the person's facts once, then a plain
-- filter (same rule as can_read_student plus the three staff powers).
create or replace function private.pupil_list_unlogged(p_school uuid, p_class uuid, p_ids uuid[], p_assessment uuid)
returns table (id uuid, first_name text, last_name text, preferred_name text, student_number text, class_id uuid, class_name text)
language plpgsql stable security definer set search_path = ''
as $$
declare v_class uuid := p_class; v_students uuid[]; v_schools uuid[];
begin
  perform private.require_signed_in();
  if (p_class is not null)::int + (p_ids is not null)::int + (p_assessment is not null)::int > 1 then
    perform private.fail('invalid_input', 'Ask for one class, one assessment or a list of pupils.');
  end if;
  if p_ids is not null and cardinality(p_ids) > 500 then perform private.fail('invalid_input', 'At most 500 pupils at a time.'); end if;
  if p_assessment is not null then
    v_class := rls.class_of_assessment(p_assessment);
    if v_class is null then perform private.fail('not_found'); end if;
  end if;
  v_students := rls.my_visible_students();
  v_schools := rls.my_admin_schools() || rls.my_cap_schools('counsellor') || rls.my_cap_schools('behaviour_lead')
               || rls.my_cap_schools('fees_clerk');
  return query
    select s.id, s.first_name, s.last_name, s.preferred_name, s.student_number, s.class_id, c.name
      from public.students s left join public.classes c on c.id = s.class_id
     where s.deleted_at is null
       and (p_ids is not null or s.status = 'enrolled')
       and (v_class is null or s.class_id = v_class)
       and (p_ids is null or s.id = any (p_ids))
       and (p_school is null or s.school_id = p_school)
       and (s.id = any (v_students) or s.school_id = any (v_schools))
     order by s.last_name, s.first_name, s.id
     limit 2000;
end;
$$;

create or replace function private.my_pupils_unlogged()
returns table (student_id uuid, name text, class text)
language sql stable security definer set search_path = ''
as $$
  select s.id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name, c.name
    from public.students s join public.classes c on c.id = s.class_id
   where s.deleted_at is null and s.status = 'enrolled' and s.id = any ((select rls.my_taught_students())::uuid[])
   order by c.name, s.last_name, s.first_name
   limit 500
$$;

create or replace function private.merits_teacher_unlogged(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_term uuid; v_taught uuid[];
begin
  perform private.require_signed_in();
  if rls.my_membership(p_school, 'teacher') is null then perform private.fail('not_allowed'); end if;
  v_term := private.current_term(p_school);
  v_taught := rls.my_taught_students();
  return jsonb_build_object(
    'term', (select t.name from public.terms t where t.id = v_term),
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name,
                                          'class', c.name, 'total', coalesce(t.total, 0))
                       order by c.name, s.last_name, s.first_name)
        from public.students s join public.classes c on c.id = s.class_id
        left join (select mp.student_id, sum(mp.points) as total from public.merit_points mp
                    where mp.term_id = v_term and mp.deleted_at is null and mp.student_id = any (v_taught)
                    group by mp.student_id) t on t.student_id = s.id
       where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled' and s.id = any (v_taught)), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(x order by x ->> 'given_at' desc) from (
        select jsonb_build_object('id', mp.id, 'student', private.student_name(mp.student_id), 'points', mp.points,
                                  'reason_label', private.merit_label(mp.reason), 'given_at', mp.given_at) as x
          from public.merit_points mp
         where mp.school_id = p_school and mp.given_by = auth.uid() and mp.deleted_at is null
         order by mp.given_at desc limit 20) q), '[]'::jsonb));
end;
$$;

-- The whole-school overview: the same figures as private.child_progress
-- for every pupil, worked out in three grouped queries.
create or replace function private.school_overview_unlogged(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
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
    select m.student_id,
           count(*) filter (where m.status <> 'excused') as counted,
           count(*) filter (where m.status in ('present', 'late')) as here
      from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
     where m.school_id = p_school and r.register_date >= v_from
     group by m.student_id
  ), subj as (
    select mk.student_id, sb.name,
           round(avg(100.0 * mk.score / a.max_score) filter (where mk.score is not null), 0) as percent,
           (array_agg(mk.comment order by a.created_at desc) filter (where mk.comment is not null))[1] as comment
      from public.marks mk
      join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
      join public.class_subjects cs on cs.id = a.class_subject_id
      join public.subjects sb on sb.id = cs.subject_id
     where mk.school_id = p_school
     group by mk.student_id, sb.name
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
$$;

-- The family screens (SBA, study lists, merits) start from this list; it
-- checked every pupil of every school one by one (about 115 ms with
-- 1,500 pupils). Same rule, the person's facts worked out once.
create or replace function private.my_family_students()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select st.id from public.students st
   where st.deleted_at is null and st.status = 'enrolled'
     and st.id = any ((select rls.my_family_students())::uuid[])
$$;
