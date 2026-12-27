-- Checkpoint 3 of the owner's final locked design prompt (Sunday 27 December 2026):
-- "SCREEN 1 - PARENT HOME: 'The Living School Day' + live registration".
--
-- public.family_day(p_student, p_date): everything the parent's Home needs for one
-- of their own children on one day, in one call:
--   * the child (first name, grade, class, school name and code),
--   * whether it is a school day (weekend, public holiday, a school holiday on the
--     school calendar, or between terms) and the next school day,
--   * that day's lessons from the timetable (the School Day Arc runs from the first
--     lesson to the last; nothing is invented when the timetable is empty),
--   * that day's register mark (status, minutes late, when the register was taken
--     and when the mark was saved; the app records no gate check-in time),
--   * the latest teacher note (a comment on a released mark, or a primary progress
--     report note) and the child's bus with today's trip status, if they ride one.
-- p_date is the phone's own date in Jamaica, so Home follows the phone's clock.
--
-- public.family_notes(p_student): the child's teacher notes, newest first (the Notes tab).
--
-- Both: signed in, the caller must be a verified guardian of the child (rls.is_guardian_of),
-- counted against the per-person read limit, and logged like every other summary function.

create or replace function private.ck3_teacher_notes(p_student uuid, p_limit int, p_until timestamptz default null)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(n.j order by n.at desc), '[]'::jsonb) from (
    select x.at, jsonb_build_object('teacher', x.teacher, 'subject', x.subject, 'at', x.at, 'text', x.text, 'kind', x.kind) as j
      from (
        select m.updated_at as at, nullif(trim(concat_ws(' ', p.first_name, p.last_name)), '') as teacher,
               sj.name as subject, m.comment as text, 'mark' as kind
          from public.marks m
          join public.assessments a on a.id = m.assessment_id and a.released_at is not null and a.deleted_at is null
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sj on sj.id = cs.subject_id
          left join public.profiles p on p.id = m.updated_by
         where m.student_id = p_student and m.comment is not null and length(trim(m.comment)) > 0
        union all
        select pr.created_at, pr.teacher_name, null, pr.note, 'progress_report'
          from public.progress_reports pr
         where pr.student_id = p_student and pr.note is not null and length(trim(pr.note)) > 0
      ) x
     where p_until is null or x.at < p_until
     order by x.at desc
     limit greatest(1, least(p_limit, 50))
  ) n
$$;
revoke all on function private.ck3_teacher_notes(uuid, int, timestamptz) from public, anon, authenticated;

-- Is p_date a school day for this school? Returns null when it is, else the reason and its name.
create or replace function private.ck3_no_school(p_school uuid, p_date date)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case
    when extract(isodow from p_date) > 5 then jsonb_build_object('reason', 'weekend', 'name', null)
    when exists (select 1 from public.public_holidays h where h.holiday_on = p_date)
      then jsonb_build_object('reason', 'holiday', 'name', (select h.name from public.public_holidays h where h.holiday_on = p_date))
    when exists (select 1 from public.calendar_events e
                  where e.school_id = p_school and e.deleted_at is null and e.kind = 'holiday' and e.audience in ('everyone', 'parents', 'students')
                    and p_date between (e.starts_at at time zone 'America/Jamaica')::date and (e.ends_at at time zone 'America/Jamaica')::date)
      then jsonb_build_object('reason', 'holiday', 'name', (
        select e.title from public.calendar_events e
         where e.school_id = p_school and e.deleted_at is null and e.kind = 'holiday' and e.audience in ('everyone', 'parents', 'students')
           and p_date between (e.starts_at at time zone 'America/Jamaica')::date and (e.ends_at at time zone 'America/Jamaica')::date
         order by e.starts_at limit 1))
    -- Between terms, only when the school has set its terms (no terms = not known, not a holiday).
    when exists (select 1 from public.terms t where t.school_id = p_school)
         and not exists (select 1 from public.terms t where t.school_id = p_school and p_date between t.starts_on and t.ends_on)
      then jsonb_build_object('reason', 'term_break', 'name', null)
    else null end
$$;
revoke all on function private.ck3_no_school(uuid, date) from public, anon, authenticated;

create or replace function public.family_day(p_student uuid, p_date date)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Jamaica')::date;
  v_kid record;
  v_no jsonb;
  v_next date;
  v_out jsonb;
begin
  perform private.require_signed_in();
  if p_student is null or not rls.is_guardian_of(p_student) then perform private.fail('not_allowed'); end if;
  if p_date is null or p_date < v_today - 400 or p_date > v_today + 400 then
    perform private.fail('invalid_input', 'The date must be within a year of today.');
  end if;
  perform private.count_read();

  select s.id, s.school_id, s.class_id, coalesce(s.preferred_name, s.first_name) as first_name, s.last_name,
         c.name as class_name, c.grade_level, sc.name as school_name, sc.short_code
    into v_kid
    from public.students s
    left join public.classes c on c.id = s.class_id and c.deleted_at is null
    join public.schools sc on sc.id = s.school_id
   where s.id = p_student and s.deleted_at is null;

  v_no := private.ck3_no_school(v_kid.school_id, p_date);
  select d::date into v_next
    from generate_series(p_date + 1, p_date + 120, interval '1 day') d
   where private.ck3_no_school(v_kid.school_id, d::date) is null
   order by d limit 1;

  v_out := jsonb_build_object(
    'date', p_date,
    'student', jsonb_build_object('id', v_kid.id, 'first_name', v_kid.first_name, 'last_name', v_kid.last_name,
                                  'class', v_kid.class_name, 'grade', v_kid.grade_level,
                                  'school', v_kid.school_name, 'school_code', v_kid.short_code),
    'school_day', v_no is null,
    'reason', v_no ->> 'reason',
    'reason_name', v_no ->> 'name',
    'next_school_day', v_next,
    'lessons', case when v_no is not null or v_kid.class_id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('starts_at', t.starts_at, 'ends_at', t.ends_at, 'room', t.room, 'subject', sj.name)
                       order by t.starts_at)
        from public.timetable_slots t
        join public.class_subjects cs on cs.id = t.class_subject_id
        join public.subjects sj on sj.id = cs.subject_id
       where cs.class_id = v_kid.class_id and t.weekday = extract(isodow from p_date)::int), '[]'::jsonb) end,
    'mark', (
      select jsonb_build_object('status', m.status, 'minutes_late', m.minutes_late, 'register_at', r.taken_at, 'marked_at', m.updated_at)
        from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
       where m.student_id = p_student and r.register_date = p_date
       order by r.taken_at desc limit 1),
    -- The latest note written by the end of that day (a past day never shows a later note).
    'note', private.ck3_teacher_notes(p_student, 1, ((p_date + 1)::timestamp at time zone 'America/Jamaica')) -> 0,
    'bus', (
      select jsonb_build_object('bus', b.name, 'route', br.name, 'direction', br.direction,
               'departs', coalesce(br.run_starts, (select min(st.planned_time) from public.route_stops st where st.route_id = br.id)),
               'trip_status', tr.status, 'delay_minutes', tr.delay_minutes)
        from public.route_riders rr
        join public.bus_routes br on br.id = rr.route_id and br.active
        join public.buses b on b.id = br.bus_id
        left join public.bus_trips tr on tr.route_id = br.id and tr.service_date = p_date
       where rr.student_id = p_student
       order by (br.direction = 'from_school') desc, br.name
       limit 1)
  );
  perform private.log_list('family_day', v_kid.school_id, 1);
  return v_out;
end;
$$;
revoke all on function public.family_day(uuid, date) from public, anon;
grant execute on function public.family_day(uuid, date) to authenticated;

create or replace function public.family_notes(p_student uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_notes jsonb;
begin
  perform private.require_signed_in();
  if p_student is null or not rls.is_guardian_of(p_student) then perform private.fail('not_allowed'); end if;
  perform private.count_read();
  v_notes := private.ck3_teacher_notes(p_student, 30);
  perform private.log_list('family_notes', rls.school_of_student(p_student), private.jsonb_rows(v_notes));
  return v_notes;
end;
$$;
revoke all on function public.family_notes(uuid) from public, anon;
grant execute on function public.family_notes(uuid) to authenticated;
