-- Step 4b: the weekly summary for parents, and the term report card.
--
-- weekly_summary: one card per child for the school week (Monday to
-- Friday) that holds the given day: attendance, homework due and done,
-- new marks the teacher has released, merit points, and anything that
-- needs the parent (an absence with no note, homework past due and not
-- done, a permission slip not answered). Counted and logged.
--
-- Term report: public.report_cards already exists (draft or published,
-- with comments; its read rule shows families only published reports).
-- The form teacher or the admin writes the comments and releases it;
-- term_report puts the subjects, marks, grades, comments and attendance
-- together. Families see a report only once it is released.

create or replace function private.week_start(p_day date)
returns date language sql immutable set search_path = ''
as $$ select p_day - ((extract(isodow from p_day)::int - 1)) $$;

create or replace function private.child_week(p_student uuid, p_monday date)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with att as (
    select count(*) filter (where m.status in ('present', 'late')) as here,
           count(*) filter (where m.status = 'absent') as absent,
           count(*) filter (where m.status = 'late') as late,
           count(*) as marked
      from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
     where m.student_id = p_student and r.register_date between p_monday and p_monday + 4
  ), hw as (
    select h.id, h.title, h.due_on, sb.name as subject,
           exists (select 1 from public.homework_completions c where c.homework_id = h.id and c.student_id = p_student) as done
      from public.homework h
      join public.class_subjects cs on cs.id = h.class_subject_id
      join public.subjects sb on sb.id = cs.subject_id
      join public.students st on st.id = p_student and st.class_id = cs.class_id
     where h.deleted_at is null and h.due_on between p_monday and p_monday + 6
  ), mk as (
    select sb.name as subject, a.title, round(100.0 * mk.score / a.max_score, 0) as percent
      from public.marks mk
      join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null
      join public.class_subjects cs on cs.id = a.class_subject_id
      join public.subjects sb on sb.id = cs.subject_id
     where mk.student_id = p_student and mk.score is not null and rls.assessment_released(a.id)
       and mk.updated_at >= p_monday and mk.updated_at < p_monday + 7
  ), mp as (
    select coalesce(sum(points), 0) as points from public.merit_points
     where student_id = p_student and deleted_at is null and given_at >= p_monday and given_at < p_monday + 7
  ), unexplained as (
    select count(*) as n from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
     where m.student_id = p_student and m.status = 'absent' and r.register_date between p_monday and p_monday + 4
       and not exists (select 1 from public.absence_notes n where n.student_id = p_student and n.deleted_at is null
                         and r.register_date between n.from_date and n.to_date)
  ), slips as (
    select count(*) as n from public.permission_slips s join public.students st on st.id = p_student and st.class_id = s.class_id
     where s.deleted_at is null and s.event_on >= private.today_jm()
       and not exists (select 1 from public.permission_slip_replies r where r.slip_id = s.id and r.student_id = p_student)
  )
  select jsonb_build_object(
    'student_id', st.id, 'name', coalesce(st.preferred_name, st.first_name) || ' ' || st.last_name, 'class', c.name,
    'attendance', (select jsonb_build_object('here', here, 'absent', absent, 'late', late, 'marked', marked) from att),
    'homework', jsonb_build_object('due', (select count(*) from hw), 'done', (select count(*) from hw where done),
                                   'items', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'subject', subject, 'due_on', due_on, 'done', done) order by due_on) from hw), '[]'::jsonb)),
    'marks', coalesce((select jsonb_agg(jsonb_build_object('subject', subject, 'title', title, 'percent', percent) order by subject) from mk), '[]'::jsonb),
    'merits', (select points from mp),
    'attention', to_jsonb(array_remove(array[
        case when (select n from unexplained) > 0 then 'absence_note' end,
        case when exists (select 1 from hw where not done and due_on < private.today_jm()) then 'homework_late' end,
        case when (select n from slips) > 0 then 'slip' end], null)))
    from public.students st left join public.classes c on c.id = st.class_id
   where st.id = p_student
$$;

create or replace function private.weekly_summary_unlogged(p_day date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_monday date := private.week_start(coalesce(p_day, private.today_jm()));
begin
  if v_monday < private.today_jm() - 120 or v_monday > private.today_jm() + 7 then perform private.fail('invalid_input', 'Choose a week this term.'); end if;
  return jsonb_build_object('monday', v_monday, 'friday', v_monday + 4,
    'children', coalesce((select jsonb_agg(private.child_week(st.id, v_monday) order by st.first_name)
                            from public.students st where st.deleted_at is null and rls.is_guardian_of(st.id)), '[]'::jsonb));
end;
$$;

create or replace function public.weekly_summary(p_day date default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.weekly_summary_unlogged(p_day);
  perform private.log_list('weekly_summary', null, jsonb_array_length(v -> 'children'));
  return v;
end;
$$;

-- ---------------------------------------------------------------
-- Term report card
-- ---------------------------------------------------------------
create or replace function public.save_report_card(p_student uuid, p_term uuid, p_comment text, p_release boolean default false)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_class uuid; v_comment text;
begin
  select school_id, class_id into v_school, v_class from public.students where id = p_student and deleted_at is null;
  if v_school is null or not (rls.is_form_teacher(v_class) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed', 'Only the form teacher or the school admin writes the report.');
  end if;
  if not exists (select 1 from public.terms where id = p_term and school_id = v_school) then perform private.fail('not_found'); end if;
  perform private.hit_rate_limit('report_cards', v_uid::text, 200, interval '1 hour');
  v_comment := nullif(btrim(coalesce(p_comment, '')), '');
  if v_comment is not null then v_comment := private.clean_text(v_comment, 'comment', 1, 1000); end if;
  insert into public.report_cards (school_id, student_id, term_id, status, form_teacher_comment, published_at, published_by)
  values (v_school, p_student, p_term, case when p_release then 'published' else 'draft' end::public.report_status, v_comment,
          case when p_release then now() end, case when p_release then v_uid end)
  on conflict (student_id, term_id) do update set
    form_teacher_comment = excluded.form_teacher_comment,
    status = case when p_release then 'published'::public.report_status else public.report_cards.status end,
    published_at = case when p_release and public.report_cards.published_at is null then now() else public.report_cards.published_at end,
    published_by = case when p_release and public.report_cards.published_at is null then v_uid else public.report_cards.published_by end,
    version = public.report_cards.version + 1, updated_at = now();
  if p_release then
    perform private.notify_guardians(p_student, 'term_report', 'Term report ready',
      'The term report for ' || private.student_name(p_student) || ' is ready to read.', '/report');
  end if;
end;
$$;

-- One term report. Families: only when released. Staff: their own pupils.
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
    perform private.fail('not_found', 'This term''s report is not ready yet.');
  end if;
  return jsonb_build_object(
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

create or replace function public.term_report(p_student uuid, p_term uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb; v_term uuid := p_term;
begin
  perform private.require_signed_in();
  perform private.count_read();
  if v_term is null then
    -- The latest term that has started.
    select t.id into v_term from public.terms t where t.school_id = rls.school_of_student(p_student) and t.starts_on <= private.today_jm()
     order by t.starts_on desc limit 1;
  end if;
  v := private.term_report_unlogged(p_student, v_term);
  perform private.log_list('term_report', rls.school_of_student(p_student), 1);
  return v || jsonb_build_object('term_id', v_term);
end;
$$;

-- Staff: the form classes' pupils with each report's state, for one term.
create or replace function private.report_class_list_unlogged(p_class uuid, p_term uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid;
begin
  select school_id into v_school from public.classes where id = p_class and deleted_at is null;
  if v_school is null or not (rls.is_form_teacher(p_class) or rls.is_admin(v_school)) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('student_id', st.id, 'name', private.student_name(st.id),
                     'status', coalesce(rc.status::text, 'none'), 'comment', rc.form_teacher_comment) order by st.last_name, st.first_name)
                     from public.students st left join public.report_cards rc on rc.student_id = st.id and rc.term_id = p_term
                    where st.class_id = p_class and st.deleted_at is null and st.status = 'enrolled'), '[]'::jsonb);
end;
$$;

create or replace function public.report_class_list(p_class uuid, p_term uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.report_class_list_unlogged(p_class, p_term);
  perform private.log_list('report_class_list', (select school_id from public.classes where id = p_class), private.jsonb_rows(v));
  return v;
end;
$$;

-- report_cards already has unique (student_id, term_id), which save_report_card relies on.

revoke all on function public.weekly_summary(date), public.save_report_card(uuid, uuid, text, boolean), public.term_report(uuid, uuid),
  public.report_class_list(uuid, uuid), private.week_start(date), private.child_week(uuid, date), private.weekly_summary_unlogged(date),
  private.term_report_unlogged(uuid, uuid), private.report_class_list_unlogged(uuid, uuid) from public, anon;
grant execute on function public.weekly_summary(date), public.save_report_card(uuid, uuid, text, boolean), public.term_report(uuid, uuid),
  public.report_class_list(uuid, uuid) to authenticated;
