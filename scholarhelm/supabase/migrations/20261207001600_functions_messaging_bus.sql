-- ScholarHelm JA - migration 1600: server functions for parent and
-- staff messaging (school hours, rate limit, report, moderation) and
-- for the bus and driver app (minimal roster, trips, live position,
-- check-on and check-off, delays, SOS).

-- ---------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------

-- True when the school's messaging hours are open now (Jamaica time).
-- Closed when the school has not set hours.
create or replace function private.messaging_open(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select ss.messaging_opens is not null
       and extract(isodow from now() at time zone 'America/Jamaica')::smallint = any (ss.messaging_weekdays)
       and (now() at time zone 'America/Jamaica')::time >= ss.messaging_opens
       and (now() at time zone 'America/Jamaica')::time < ss.messaging_closes
      from public.school_settings ss where ss.school_id = p_school), false)
$$;

create or replace function private.require_messaging_open(p_school uuid)
returns void language plpgsql stable security definer set search_path = ''
as $$
declare v_opens time;
begin
  if not private.messaging_open(p_school) then
    select messaging_opens into v_opens from public.school_settings where school_id = p_school;
    perform private.fail('outside_school_hours',
      case when v_opens is null then 'Messaging has not been opened by the school yet.'
           else 'Messages can be sent during school hours, from ' || to_char(v_opens, 'HH12:MI am') || '.' end);
  end if;
end;
$$;

-- Starts a conversation about one child.
-- A parent picks a staff member who teaches the child (or a school admin).
-- A teacher or admin picks one of the child's linked parents.
create or replace function public.start_conversation(
  p_student_id uuid, p_subject text, p_body text,
  p_staff_membership_id uuid default null, p_guardian_user_id uuid default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student_id);
  v_staff uuid; v_guardian uuid; v_id uuid; v_class uuid := rls.class_of_student(p_student_id);
begin
  if v_school is null then perform private.fail('not_allowed'); end if;
  if rls.is_guardian_of(p_student_id) then
    v_guardian := v_uid;
    select m.id into v_staff from public.memberships m
     where m.id = p_staff_membership_id and m.school_id = v_school and m.active and m.deleted_at is null
       and (m.role = 'school_admin'
            or (m.role = 'teacher' and (exists (select 1 from public.classes c where c.id = v_class and c.form_teacher_id = m.id)
                                        or exists (select 1 from public.class_subjects cs where cs.class_id = v_class and cs.teacher_id = m.id))));
    if v_staff is null then perform private.fail('not_allowed', 'Choose one of your child''s teachers.'); end if;
  elsif rls.teaches_student(p_student_id) or rls.is_admin(v_school) then
    v_staff := coalesce(rls.my_membership(v_school, 'teacher'), rls.my_membership(v_school, 'school_admin'));
    if not exists (select 1 from public.guardian_links g where g.student_id = p_student_id
                     and g.guardian_user_id = p_guardian_user_id and g.deleted_at is null) then
      perform private.fail('not_allowed', 'Choose one of this child''s parents.');
    end if;
    v_guardian := p_guardian_user_id;
  else
    perform private.fail('not_allowed');
  end if;
  perform private.require_messaging_open(v_school);
  perform private.hit_rate_limit('message', v_uid::text, 20, interval '1 hour');
  insert into public.conversations (school_id, student_id, guardian_user_id, staff_membership_id, subject)
  values (v_school, p_student_id, v_guardian, v_staff, private.clean_text(p_subject, 'Subject', 1, 120))
  returning id into v_id;
  insert into public.messages (school_id, conversation_id, sender_user_id, body)
  values (v_school, v_id, v_uid, private.clean_text(p_body, 'Message', 1, 2000));
  return v_id;
end;
$$;

create or replace function public.send_message(p_conversation_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_c public.conversations; v_id uuid; v_to uuid;
begin
  select * into v_c from public.conversations where id = p_conversation_id;
  if not found or not rls.in_conversation(p_conversation_id) then perform private.fail('not_allowed'); end if;
  if v_c.closed_at is not null then perform private.fail('not_allowed', 'This conversation is closed.'); end if;
  perform private.require_messaging_open(v_c.school_id);
  perform private.hit_rate_limit('message', v_uid::text, 20, interval '1 hour');
  insert into public.messages (school_id, conversation_id, sender_user_id, body)
  values (v_c.school_id, p_conversation_id, v_uid, private.clean_text(p_body, 'Message', 1, 2000))
  returning id into v_id;
  v_to := case when v_uid = v_c.guardian_user_id
               then (select user_id from public.memberships where id = v_c.staff_membership_id)
               else v_c.guardian_user_id end;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_c.school_id, v_to, 'message', 'New message: ' || left(v_c.subject, 100), null, '/messages/' || p_conversation_id);
  return v_id;
end;
$$;

create or replace function public.report_message(p_message_id uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_m public.messages; v_id uuid;
begin
  select * into v_m from public.messages where id = p_message_id;
  if not found or not rls.in_conversation(v_m.conversation_id) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('report', v_uid::text, 20, interval '1 day');
  insert into public.message_reports (school_id, message_id, reported_by, reason)
  values (v_m.school_id, p_message_id, v_uid, private.clean_text(p_reason, 'Reason', 3, 500))
  on conflict (message_id, reported_by) do nothing
  returning id into v_id;
  if v_id is null then perform private.fail('conflict', 'You already reported this message.'); end if;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_m.school_id, m.user_id, 'message_reported', 'A message was reported', 'Review it in Messages.', '/admin/moderation'
    from public.memberships m
   where m.school_id = v_m.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null;
  return v_id;
end;
$$;

-- Hide or unhide a message. The original text is kept for admins.
create or replace function public.moderate_message(p_message_id uuid, p_hide boolean, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_m public.messages; v_orig text;
begin
  select * into v_m from public.messages where id = p_message_id for update;
  if not found or not rls.is_admin(v_m.school_id) then perform private.fail('not_allowed'); end if;
  perform set_config('app.change_reason', private.clean_text(p_reason, 'Reason', 3, 300), true);
  if p_hide and v_m.hidden_at is null then
    insert into public.hidden_message_bodies (message_id, school_id, original_body, hidden_by)
    values (p_message_id, v_m.school_id, v_m.body, v_uid)
    on conflict (message_id) do update set original_body = excluded.original_body, hidden_at = now(), hidden_by = v_uid;
    update public.messages set body = '[Hidden by the school]', hidden_at = now(), hidden_by = v_uid,
           hidden_reason = left(p_reason, 300) where id = p_message_id;
  elsif not p_hide and v_m.hidden_at is not null then
    select original_body into v_orig from public.hidden_message_bodies where message_id = p_message_id;
    update public.messages set body = v_orig, hidden_at = null, hidden_by = null, hidden_reason = null where id = p_message_id;
  end if;
  update public.message_reports set status = case when p_hide then 'upheld' else 'dismissed' end::public.report_review,
         reviewed_by = v_uid, reviewed_at = now()
   where message_id = p_message_id and status = 'open';
  perform set_config('app.change_reason', '', true);
end;
$$;

-- ---------------------------------------------------------------
-- Bus and driver app
-- ---------------------------------------------------------------

-- The driver's roster: first name, stop and ONE emergency phone.
-- No surname, grades, attendance, health data or address.
create or replace function public.driver_roster(p_trip_id uuid)
returns table (student_id uuid, first_name text, stop_seq smallint, stop_name text,
               emergency_phone text, last_event public.rider_event_kind)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.drives_trip(p_trip_id) then perform private.fail('not_allowed'); end if;
  return query
    select st.id, coalesce(st.preferred_name, st.first_name), rs.seq, rs.name,
           (select p.phone from public.guardian_links g join public.profiles p on p.id = g.guardian_user_id
             where g.student_id = st.id and g.deleted_at is null and p.phone is not null
             order by g.emergency_contact desc, g.is_primary desc limit 1),
           (select e.event from public.trip_rider_events e where e.trip_id = p_trip_id and e.student_id = st.id
             order by e.recorded_at desc limit 1)
      from public.bus_trips t
      join public.route_riders rr on rr.route_id = t.route_id
      join public.students st on st.id = rr.student_id and st.deleted_at is null and st.status = 'enrolled'
      join public.route_stops rs on rs.id = rr.stop_id
     where t.id = p_trip_id
     order by rs.seq, 2;
end;
$$;

create or replace function public.start_trip(p_route_id uuid, p_client_event_id uuid default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_driver uuid; v_trip public.bus_trips;
begin
  select school_id into v_school from public.bus_routes where id = p_route_id and active;
  if v_school is null or not rls.drives_route(p_route_id) then perform private.fail('not_allowed'); end if;
  v_driver := rls.my_membership(v_school, 'driver');
  select * into v_trip from public.bus_trips where route_id = p_route_id and service_date = private.today_jm() for update;
  if found then
    if v_trip.status = 'active' then return v_trip.id; end if;
    if v_trip.status in ('completed', 'cancelled') then perform private.fail('conflict', 'Today''s trip on this route is already finished.'); end if;
    update public.bus_trips set status = 'active', started_at = now(), driver_membership_id = v_driver where id = v_trip.id;
    return v_trip.id;
  end if;
  insert into public.bus_trips (school_id, route_id, driver_membership_id, service_date, status, started_at)
  values (v_school, p_route_id, v_driver, private.today_jm(), 'active', now())
  returning id into v_trip.id;
  return v_trip.id;
end;
$$;

create or replace function private.require_active_trip(p_trip uuid)
returns public.bus_trips language plpgsql stable security definer set search_path = ''
as $$
declare v public.bus_trips;
begin
  select * into v from public.bus_trips where id = p_trip;
  if not found or not rls.drives_trip(p_trip) then perform private.fail('not_allowed'); end if;
  if v.status <> 'active' then perform private.fail('not_allowed', 'Start the trip first.'); end if;
  return v;
end;
$$;

-- Latest bus position only. At most one update every 10 seconds.
create or replace function public.push_bus_position(
  p_trip_id uuid, p_lat numeric, p_lng numeric, p_accuracy_m numeric default null, p_heading_deg numeric default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.bus_trips;
begin
  perform private.require_signed_in();
  v := private.require_active_trip(p_trip_id);
  if p_lat is null or p_lng is null or p_lat not between 17.0 and 19.0 or p_lng not between -79.0 and -75.5 then
    perform private.fail('invalid_input', 'Location is outside Jamaica.');
  end if;
  perform private.hit_rate_limit('bus_position', p_trip_id::text, 1, interval '10 seconds');
  insert into public.bus_positions (trip_id, school_id, lat, lng, accuracy_m, heading_deg, recorded_at)
  values (p_trip_id, v.school_id, p_lat, p_lng, p_accuracy_m,
          case when p_heading_deg >= 0 and p_heading_deg < 360 then p_heading_deg end, now())
  on conflict (trip_id) do update set lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m,
         heading_deg = excluded.heading_deg, recorded_at = excluded.recorded_at;
end;
$$;

create or replace function public.mark_stop_reached(p_trip_id uuid, p_stop_id uuid, p_at timestamptz, p_client_event_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v public.bus_trips; v_id uuid;
begin
  perform private.require_signed_in();
  v := private.require_active_trip(p_trip_id);
  if not exists (select 1 from public.route_stops s where s.id = p_stop_id and s.route_id = v.route_id) then
    perform private.fail('invalid_input', 'That stop is not on this route.');
  end if;
  if p_at is null or p_at not between now() - interval '12 hours' and now() + interval '5 minutes' then
    perform private.fail('invalid_input', 'The time of this tap is not valid.');
  end if;
  insert into public.trip_stop_visits (school_id, trip_id, stop_id, reached_at, client_event_id)
  values (v.school_id, p_trip_id, p_stop_id, p_at, p_client_event_id)
  on conflict (client_event_id) do nothing returning id into v_id;
  return v_id is not null;  -- false = this tap was already received
end;
$$;

create or replace function public.record_rider_event(
  p_trip_id uuid, p_student_id uuid, p_event public.rider_event_kind, p_at timestamptz, p_client_event_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v public.bus_trips; v_id uuid; v_name text;
begin
  v := private.require_active_trip(p_trip_id);
  if not exists (select 1 from public.route_riders rr where rr.route_id = v.route_id and rr.student_id = p_student_id) then
    perform private.fail('not_allowed', 'This child is not on your roster.');
  end if;
  if p_at is null or p_at not between now() - interval '12 hours' and now() + interval '5 minutes' then
    perform private.fail('invalid_input', 'The time of this tap is not valid.');
  end if;
  if p_client_event_id is null then perform private.fail('invalid_input'); end if;
  insert into public.trip_rider_events (school_id, trip_id, student_id, event, recorded_at, recorded_by, client_event_id)
  values (v.school_id, p_trip_id, p_student_id, p_event, p_at, v_uid, p_client_event_id)
  on conflict (client_event_id) do nothing returning id into v_id;
  if v_id is not null and p_event in ('boarded', 'dropped_off', 'not_at_stop') then
    select coalesce(preferred_name, first_name) into v_name from public.students where id = p_student_id;
    perform private.notify_guardians(p_student_id, 'bus_' || p_event::text,
      v_name || case p_event when 'boarded' then ' got on the bus'
                             when 'dropped_off' then ' got off the bus'
                             else ' was not at the bus stop' end,
      'At ' || to_char(p_at at time zone 'America/Jamaica', 'HH12:MI am') || '.', '/bus');
  end if;
  return v_id is not null;
end;
$$;

create or replace function public.report_delay(p_trip_id uuid, p_minutes int, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.bus_trips;
begin
  perform private.require_signed_in();
  v := private.require_active_trip(p_trip_id);
  if p_minutes is null or p_minutes not between 1 and 240 then perform private.fail('invalid_input', 'Delay must be 1 to 240 minutes.'); end if;
  update public.bus_trips set delay_minutes = p_minutes, delay_reason = private.clean_text(p_reason, 'Reason', 0, 200)
   where id = p_trip_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select distinct g.school_id, g.guardian_user_id, 'bus_delay', 'The bus is running about ' || p_minutes || ' minutes late',
         coalesce(nullif(btrim(p_reason), ''), 'The driver reported a delay.'), '/bus'
    from public.route_riders rr join public.guardian_links g on g.student_id = rr.student_id and g.deleted_at is null and g.receives_alerts
   where rr.route_id = v.route_id;
end;
$$;

-- Ends the trip: location sharing stops and the position is deleted.
create or replace function public.end_trip(p_trip_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v public.bus_trips;
begin
  perform private.require_signed_in();
  select * into v from public.bus_trips where id = p_trip_id for update;
  if not found or not (rls.drives_trip(p_trip_id) or rls.is_admin(v.school_id)) then perform private.fail('not_allowed'); end if;
  if v.status <> 'active' then perform private.fail('conflict', 'This trip is not running.'); end if;
  update public.bus_trips set status = 'completed', ended_at = now() where id = p_trip_id;
  delete from public.bus_positions where trip_id = p_trip_id;
end;
$$;

-- SOS: never rate-limited. Alerts every school admin and the parents
-- of every child on this bus.
create or replace function public.raise_sos(p_trip_id uuid, p_lat numeric, p_lng numeric, p_note text, p_client_event_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v public.bus_trips; v_id uuid; v_route text;
begin
  select * into v from public.bus_trips where id = p_trip_id;
  if not found or not rls.drives_trip(p_trip_id) then perform private.fail('not_allowed'); end if;
  insert into public.sos_alerts (school_id, trip_id, raised_by, lat, lng, note, client_event_id)
  values (v.school_id, p_trip_id, v_uid,
          case when p_lat between 17.0 and 19.0 then p_lat end, case when p_lng between -79.0 and -75.5 then p_lng end,
          left(nullif(btrim(p_note), ''), 300), coalesce(p_client_event_id, gen_random_uuid()))
  on conflict (client_event_id) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from public.sos_alerts where client_event_id = p_client_event_id;
    return v_id;
  end if;
  select name into v_route from public.bus_routes where id = v.route_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v.school_id, m.user_id, 'sos', 'SOS from the bus: ' || v_route, coalesce(p_note, 'The driver pressed SOS. Call the driver now.'), '/admin/bus'
    from public.memberships m where m.school_id = v.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select distinct g.school_id, g.guardian_user_id, 'sos', 'Bus emergency: ' || v_route,
         'The driver asked for help. The school is responding and will contact you.', '/bus'
    from public.route_riders rr join public.guardian_links g on g.student_id = rr.student_id and g.deleted_at is null
   where rr.route_id = v.route_id;
  return v_id;
end;
$$;

create or replace function public.resolve_sos(p_sos_id uuid, p_acknowledge_only boolean, p_note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select school_id into v_school from public.sos_alerts where id = p_sos_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  if p_acknowledge_only then
    update public.sos_alerts set acknowledged_at = coalesce(acknowledged_at, now()), acknowledged_by = coalesce(acknowledged_by, v_uid)
     where id = p_sos_id;
  else
    update public.sos_alerts set acknowledged_at = coalesce(acknowledged_at, now()), acknowledged_by = coalesce(acknowledged_by, v_uid),
           resolved_at = now(), resolved_by = v_uid, resolution_note = private.clean_text(p_note, 'Note', 3, 500)
     where id = p_sos_id;
  end if;
end;
$$;

grant execute on function
  public.start_conversation(uuid, text, text, uuid, uuid), public.send_message(uuid, text),
  public.report_message(uuid, text), public.moderate_message(uuid, boolean, text),
  public.driver_roster(uuid), public.start_trip(uuid, uuid),
  public.push_bus_position(uuid, numeric, numeric, numeric, numeric),
  public.mark_stop_reached(uuid, uuid, timestamptz, uuid),
  public.record_rider_event(uuid, uuid, public.rider_event_kind, timestamptz, uuid),
  public.report_delay(uuid, int, text), public.end_trip(uuid),
  public.raise_sos(uuid, numeric, numeric, text, uuid), public.resolve_sos(uuid, boolean, text)
to authenticated;
