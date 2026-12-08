-- Design v2, Stage 3: dates and times in alert text.
--
-- The owner asked for every date to read DD Month YYYY ("8 December 2026")
-- and every time as 12-hour without a leading zero ("9:05 am"). Three
-- functions write a date or time into the text of an alert. Each is copied
-- here unchanged from its original migration, except for the format string
-- passed to to_char():
--   submit_register        'Dy DD Mon'   -> 'FMDD FMMonth YYYY'
--   require_messaging_open 'HH12:MI am'  -> 'FMHH12:MI am'
--   record_rider_event     'HH12:MI am'  -> 'FMHH12:MI am'
-- No checks, permissions or grants change. "create or replace" keeps the
-- existing grants on each function.

create or replace function public.submit_register(
  p_class_id uuid, p_date date, p_exceptions jsonb default '[]'::jsonb,
  p_session public.register_session default 'day',
  p_expected_version int default null, p_client_event_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_school uuid; v_is_admin boolean; v_reg public.attendance_registers; v_today date := private.today_jm();
  v_ex jsonb; v_status public.attendance_status; v_min int; v_reason text;
  v_changed int := 0; v_old public.attendance_status; v_student uuid; v_name text;
begin
  select school_id into v_school from public.classes where id = p_class_id and deleted_at is null;
  v_is_admin := v_school is not null and rls.is_admin(v_school);
  if v_school is null or not (rls.teaches_class(p_class_id) or v_is_admin) then
    perform private.fail('not_allowed');
  end if;
  if p_date is null or p_date > v_today then perform private.fail('invalid_input', 'The register cannot be for a future date.'); end if;
  if not v_is_admin and p_date < v_today - 7 then
    perform private.fail('not_allowed', 'Registers older than 7 days can only be changed by the school office.');
  end if;
  if jsonb_typeof(p_exceptions) <> 'array' or jsonb_array_length(p_exceptions) > 200 then
    perform private.fail('invalid_input', 'The list of students is not valid.');
  end if;

  -- Validate every exception before writing anything.
  for v_ex in select * from jsonb_array_elements(p_exceptions) loop
    begin
      v_student := (v_ex ->> 'student_id')::uuid;
      v_status := (v_ex ->> 'status')::public.attendance_status;
    exception when others then
      perform private.fail('invalid_input', 'Each student needs a valid id and status.');
    end;
    if v_status = 'present' then perform private.fail('invalid_input', 'Send only absent, late or excused students.'); end if;
    if not exists (select 1 from public.students s where s.id = v_student and s.class_id = p_class_id
                     and s.deleted_at is null and s.status = 'enrolled') then
      perform private.fail('not_allowed', 'A student in the list is not in this class.');
    end if;
    v_min := nullif(v_ex ->> 'minutes_late', '')::int;
    if v_min is not null and (v_status <> 'late' or v_min not between 1 and 600) then
      perform private.fail('invalid_input', 'Minutes late must be 1 to 600, and only for late students.');
    end if;
    if char_length(coalesce(v_ex ->> 'reason', '')) > 300 then
      perform private.fail('invalid_input', 'A reason is too long (300 characters at most).');
    end if;
  end loop;
  if (select count(distinct x ->> 'student_id') from jsonb_array_elements(p_exceptions) x) <> jsonb_array_length(p_exceptions) then
    perform private.fail('invalid_input', 'A student appears twice in the list.');
  end if;

  select * into v_reg from public.attendance_registers
   where class_id = p_class_id and register_date = p_date and session = p_session for update;

  if found then
    -- Same offline send again: nothing to do.
    if p_client_event_id is not null and v_reg.last_client_event_id = p_client_event_id then
      return jsonb_build_object('register_id', v_reg.id, 'version', v_reg.version, 'duplicate', true, 'changed', 0);
    end if;
    if p_expected_version is null or p_expected_version <> v_reg.version then
      perform private.fail('conflict', format('Someone else saved this register (version %s). Reload to see their changes.', v_reg.version));
    end if;
    if not v_is_admin and p_date <> v_today then
      perform private.fail('not_allowed', 'Use "Correct a mark" to change an earlier day.');
    end if;
    update public.attendance_registers
       set taken_by = v_uid, taken_at = now(), last_client_event_id = p_client_event_id
     where id = v_reg.id returning * into v_reg;
  else
    if p_expected_version is not null then
      perform private.fail('conflict', 'This register no longer exists. Reload.');
    end if;
    insert into public.attendance_registers (school_id, class_id, register_date, session, taken_by, last_client_event_id)
    values (v_school, p_class_id, p_date, p_session, v_uid, p_client_event_id)
    returning * into v_reg;
  end if;

  -- Write one mark per enrolled student; only changed rows are updated.
  for v_student, v_name in
    select s.id, s.first_name from public.students s
     where s.class_id = p_class_id and s.deleted_at is null and s.status = 'enrolled'
  loop
    select x into v_ex from jsonb_array_elements(p_exceptions) x where (x ->> 'student_id')::uuid = v_student;
    v_status := coalesce((v_ex ->> 'status')::public.attendance_status, 'present');
    v_min := case when v_status = 'late' then nullif(v_ex ->> 'minutes_late', '')::int end;
    v_reason := nullif(btrim(coalesce(v_ex ->> 'reason', '')), '');
    v_ex := null;

    select status into v_old from public.attendance_marks where register_id = v_reg.id and student_id = v_student;
    if not found then
      insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, reason, updated_by)
      values (v_school, v_reg.id, v_student, v_status, v_min, v_reason, v_uid);
      v_old := null;
      v_changed := v_changed + 1;
    else
      update public.attendance_marks
         set status = v_status, minutes_late = v_min, reason = v_reason, updated_by = v_uid
       where register_id = v_reg.id and student_id = v_student
         and (status, minutes_late, reason) is distinct from (v_status, v_min, v_reason);
      if found then v_changed := v_changed + 1; end if;
    end if;

    if v_status in ('absent', 'late') and v_old is distinct from v_status then
      perform private.notify_guardians(v_student, 'attendance_' || v_status::text,
        v_name || case when v_status = 'absent' then ' was marked absent' else ' arrived late' end,
        'Register for ' || to_char(p_date, 'FMDD FMMonth YYYY') || '. Contact the school if this is wrong.',
        '/attendance');
    end if;
  end loop;

  return jsonb_build_object('register_id', v_reg.id, 'version', v_reg.version, 'duplicate', false, 'changed', v_changed);
end;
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
           else 'Messages can be sent during school hours, from ' || to_char(v_opens, 'FMHH12:MI am') || '.' end);
  end if;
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
      'At ' || to_char(p_at at time zone 'America/Jamaica', 'FMHH12:MI am') || '.', '/bus');
  end if;
  return v_id is not null;
end;
$$;

