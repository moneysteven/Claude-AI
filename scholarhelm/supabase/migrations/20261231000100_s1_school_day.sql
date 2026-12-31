-- Stage 1, Checkpoint 1 (owner's all-in-one prompt, Thursday 31 December 2026), item 2:
-- one shared School Calendar / Term State for every Home screen.
--
-- public.school_day(p_school, p_date): is p_date a school day at this school, and if not,
-- why (weekend, public holiday, a school holiday on the school calendar, or between terms)
-- and when the next school day is. The same rule the parent's Home already uses
-- (private.ck3_no_school, through public.family_day), now open to every member of the
-- school, so the student, teacher and admin Home screens (and the Register) follow the
-- same calendar. A holiday never shows a live class or an untaken register.
--
-- No personal information is returned: only the school's own calendar for one day.
-- The caller must be signed in and belong to the school (parent, student, teacher or
-- school admin; a school admin with the authenticator app, as everywhere), or be a
-- verified guardian of a student there. p_date is the phone's own date in Jamaica
-- (as for family_day), within a year of today.

create or replace function public.school_day(p_school uuid, p_date date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Jamaica')::date;
  v_no jsonb;
  v_next date;
begin
  perform private.require_signed_in();
  if p_school is null
     or not (rls.has_role(p_school, array['parent', 'student', 'teacher', 'school_admin']::public.member_role[])
             or rls.guardian_at_school(p_school)) then
    perform private.fail('not_allowed');
  end if;
  if p_date is null or p_date < v_today - 400 or p_date > v_today + 400 then
    perform private.fail('invalid_input', 'The date must be within a year of today.');
  end if;

  v_no := private.ck3_no_school(p_school, p_date);
  if v_no is not null then
    select d::date into v_next
      from generate_series(p_date + 1, p_date + 120, interval '1 day') d
     where private.ck3_no_school(p_school, d::date) is null
     order by d limit 1;
  end if;

  return jsonb_build_object(
    'date', p_date,
    'school_day', v_no is null,
    'reason', v_no ->> 'reason',
    'reason_name', v_no ->> 'name',
    'next_school_day', v_next
  );
end;
$$;
revoke all on function public.school_day(uuid, date) from public, anon;
grant execute on function public.school_day(uuid, date) to authenticated;

-- The parent's attendance rate on the home summary (public.home_family, which counts and logs,
-- then calls private.home_family_unlogged) counted from the start of the term on now, or the
-- last 30 days when no term was on. During a holiday (between terms) that gave a different
-- number from the term's own summary. Between terms it now counts from the start of the term
-- that has just ended, so both always agree (database test 15, D3, and test 41).
create or replace function private.home_family_unlogged()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with d as (select (now() at time zone 'America/Jamaica')::date as today),
  kids as (
    select s.id, coalesce(s.preferred_name, s.first_name) as first_name, s.last_name, s.class_id, s.school_id
      from public.students s
      join public.guardian_links g on g.student_id = s.id and g.guardian_user_id = auth.uid() and g.deleted_at is null
     where s.deleted_at is null
  ), term as (
    -- The term on now, or between terms (a holiday) the term that has just ended,
    -- so the attendance rate is the same as the term's summary.
    select distinct on (t.school_id) t.school_id, t.starts_on from public.terms t, d
     where t.starts_on <= (select today from d)
     order by t.school_id, t.starts_on desc
  )
  select jsonb_build_object(
    'today', (select today from d),
    'children', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'first_name', k.first_name, 'last_name', k.last_name,
        'class', (select c.name from public.classes c where c.id = k.class_id),
        'school', (select sc.name from public.schools sc where sc.id = k.school_id),
        'attendance_today', (
          select jsonb_build_object('status', m.status, 'minutes_late', m.minutes_late)
            from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
           where m.student_id = k.id and r.register_date = (select today from d)
           order by r.taken_at desc limit 1),
        'attendance_rate', (
          select case when count(*) filter (where m.status <> 'excused') = 0 then null
                      else round(100.0 * count(*) filter (where m.status in ('present', 'late'))
                                 / count(*) filter (where m.status <> 'excused'), 1) end
            from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
           where m.student_id = k.id
             and r.register_date >= coalesce((select starts_on from term where term.school_id = k.school_id), (select today from d) - 30)),
        'alert_percent', (select ss.attendance_alert_percent from public.school_settings ss where ss.school_id = k.school_id),
        'bus', (
          select jsonb_build_object('route', br.name, 'stop', st.name, 'trip_status', tr.status, 'delay_minutes', tr.delay_minutes,
                   'last_event', (select jsonb_build_object('event', e.event, 'at', e.recorded_at)
                                    from public.trip_rider_events e
                                   where e.trip_id = tr.id and e.student_id = k.id
                                   order by e.recorded_at desc limit 1))
            from public.route_riders rr
            join public.bus_routes br on br.id = rr.route_id
            join public.route_stops st on st.id = rr.stop_id
            left join public.bus_trips tr on tr.route_id = br.id and tr.service_date = (select today from d)
           where rr.student_id = k.id and br.active
           order by (tr.status = 'active') desc nulls last, br.direction
           limit 1),
        'consent_given', exists (select 1 from public.consents co where co.student_id = k.id
                                    and co.guardian_user_id = auth.uid() and co.withdrawn_at is null))
        order by k.first_name) from kids k), '[]'::jsonb),
    'unread', (select count(*) from public.notifications n where n.user_id = auth.uid() and n.read_at is null),
    'alerts', coalesce((
      select jsonb_agg(x.a order by x.created_at desc) from (
        select jsonb_build_object('id', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body, 'link', n.link,
                                  'created_at', n.created_at, 'read', n.read_at is not null) as a, n.created_at
          from public.notifications n where n.user_id = auth.uid()
         order by n.created_at desc limit 5) x), '[]'::jsonb)
  )
$$;
alter function private.home_family_unlogged() owner to scholarhelm_record_reader;
revoke all on function private.home_family_unlogged() from public, anon, authenticated;
