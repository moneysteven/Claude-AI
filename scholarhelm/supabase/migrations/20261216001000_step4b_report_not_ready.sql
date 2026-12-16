-- Step 4b, final pass (16 December 2026): a family asking for a term report
-- that is not released yet gets {ready: false, term} with nothing of the
-- report in it, instead of a 404. The report screen asked on every visit, so
-- the browser logged a failed request each time (the screen audit's "no
-- console errors" check found it). Who may read what is unchanged.

create or replace function private.term_report_unlogged(p_student uuid, p_term uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_rc public.report_cards; v_t public.terms; v_staff boolean;
begin
  if p_student is null or not rls.can_read_student(p_student) then perform private.fail('not_allowed'); end if;
  select * into v_t from public.terms where id = p_term and school_id = rls.school_of_student(p_student);
  if v_t.id is null then perform private.fail('not_found'); end if;
  select * into v_rc from public.report_cards where student_id = p_student and term_id = p_term;
  v_staff := rls.teaches_student(p_student) or rls.is_admin(v_t.school_id);
  if not v_staff and (v_rc.id is null or v_rc.status <> 'published') then
    -- Not released yet: say so, with nothing of the report itself.
    return jsonb_build_object('ready', false, 'term', v_t.name);
  end if;
  return jsonb_build_object(
    'ready', true,
    'student', private.student_name(p_student),
    'class', (select c.name from public.students st join public.classes c on c.id = st.class_id where st.id = p_student),
    'school', (select name from public.schools where id = v_t.school_id),
    'term', v_t.name, 'starts_on', v_t.starts_on, 'ends_on', v_t.ends_on,
    'status', coalesce(v_rc.status::text, 'draft'), 'published_at', v_rc.published_at,
    'comment', v_rc.form_teacher_comment, 'principal_comment', v_rc.principal_comment,
    'subjects', coalesce((
      select jsonb_agg(x order by x ->> 'subject') from (
        select jsonb_build_object('subject', sb.name,
                 'percent', round(avg(100.0 * mk.score / a.max_score) filter (where mk.score is not null), 0),
                 'grade', (select b.letter from public.grading_bands b where b.school_id = v_t.school_id
                             and b.min_percent <= round(avg(100.0 * mk.score / a.max_score) filter (where mk.score is not null), 0)
                           order by b.min_percent desc limit 1),
                 'comment', (array_agg(mk.comment order by a.created_at desc) filter (where mk.comment is not null))[1]) as x
          from public.marks mk
          join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.term_id = p_term
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sb on sb.id = cs.subject_id
         where mk.student_id = p_student and (v_staff or rls.assessment_released(a.id))
         group by sb.name) q), '[]'::jsonb),
    'attendance', (select jsonb_build_object('present', count(*) filter (where m.status in ('present', 'late')),
                                             'absent', count(*) filter (where m.status = 'absent'),
                                             'late', count(*) filter (where m.status = 'late'),
                                             'marked', count(*))
                     from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
                    where m.student_id = p_student and r.register_date between v_t.starts_on and v_t.ends_on));
end;
$$;
