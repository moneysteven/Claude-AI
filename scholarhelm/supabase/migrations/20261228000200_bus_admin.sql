-- ScholarHelm JA - Bus settings, and the school admin's screens for buses,
-- GPS trackers and routes (owner's answers 3, 2 and 4, Monday 28 December 2026).
--
--   Answer 4: "add the Bus settings page (so nothing points to a missing
--   screen) and a clean Admin screen to add/remove bus trackers and manage
--   routes".
--   Answer 3: "keep bus_positions hardware-agnostic (standard HTTPS/webhook
--   ingest accepting bus_id, lat, lng, heading, speed)". Decision 237 stays:
--   a tracker is identified by its own id and secret; a bus_id sent with a
--   report is never authority. If it is not the tracker's own bus it is
--   ignored (the position goes to the tracker's bus) and the answer says so.
--   Answer 2 (question 36): no staff downloads of class lists or marks for
--   launch. One switch on the server, off, that a check keeps off until the
--   attorney has reviewed exports; any later export must call
--   private.require_staff_exports() first.
--
-- Nothing here returns or stores any child's name. Stops stay as private as
-- before (staff and the families on that route only).

-- ---------------------------------------------------------------
-- School-wide bus settings (Bus settings page)
-- ---------------------------------------------------------------
-- feature_bus already existed (default on) but nothing read it. From now on
-- it is the school's "Bus tracking" switch: off stops tracker reports, clears
-- the school's bus positions and hides buses from the Map.
-- bus_live_minutes: how old a position may be and still show as "Live"
-- (Checkpoint 4 fixed this at 3 minutes; 3 stays the default).
alter table public.school_settings
  add column bus_live_minutes smallint not null default 3 check (bus_live_minutes in (2, 3, 5, 10));

create or replace function private.school_bus_on(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select feature_bus from public.school_settings where school_id = p_school), true) $$;

create or replace function private.bus_live_minutes(p_school uuid)
returns int language sql stable security definer set search_path = ''
as $$ select coalesce((select bus_live_minutes from public.school_settings where school_id = p_school), 3)::int $$;

create or replace function public.set_school_bus_settings(p_school uuid, p_tracking_on boolean, p_live_minutes integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  perform private.require_mfa();
  if p_tracking_on is null then perform private.fail('invalid_input'); end if;
  if p_live_minutes is null or p_live_minutes not in (2, 3, 5, 10) then
    perform private.fail('invalid_input', 'Choose 2, 3, 5 or 10 minutes.');
  end if;
  insert into public.school_settings (school_id, feature_bus, bus_live_minutes)
  values (p_school, p_tracking_on, p_live_minutes)
  on conflict (school_id) do update set feature_bus = excluded.feature_bus, bus_live_minutes = excluded.bus_live_minutes,
                                        updated_at = now();
  -- Off: the school's buses disappear from every Map at once.
  if not p_tracking_on then delete from public.bus_positions where school_id = p_school; end if;
  return jsonb_build_object('tracking_on', p_tracking_on, 'live_minutes', p_live_minutes);
end;
$$;

-- The Map reads the school's switch and its "Live" time; positions are
-- hidden while the school has tracking off.
do $$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('public.school_buses(uuid, uuid)'::regprocedure);
  v_new := replace(v_def, $a$'tracking_on', private.bus_tracking_on(v_uid),$a$,
    $a$'tracking_on', private.bus_tracking_on(v_uid), 'school_tracking_on', private.school_bus_on(p_school),
    'live_minutes', private.bus_live_minutes(p_school),$a$);
  v_new := replace(v_new, $a$from public.bus_positions p where p.bus_id = b.id),$a$,
    $a$from public.bus_positions p where p.bus_id = b.id and private.school_bus_on(p_school)),$a$);
  if v_new = v_def or strpos(v_new, 'school_tracking_on') = 0 or strpos(v_new, 'b.id and private.school_bus_on') = 0 then
    raise exception 'bus admin: school_buses has changed shape';
  end if;
  execute v_new;

  v_def := pg_get_functiondef('public.family_bus_location(uuid)'::regprocedure);
  v_new := replace(v_def, 'left join public.bus_positions p on p.bus_id = r.bus_id',
    'left join public.bus_positions p on p.bus_id = r.bus_id and private.school_bus_on(r.school_id)');
  if v_new = v_def then raise exception 'bus admin: family_bus_location has changed shape'; end if;
  execute v_new;
end;
$$;

-- ---------------------------------------------------------------
-- Positions: brand-neutral, with the tracker's accuracy when it sends one
-- ---------------------------------------------------------------
-- speed (km/h) has been stored since Checkpoint 4; accuracy is new.
alter table public.bus_positions
  add column accuracy_m numeric(6,1) check (accuracy_m >= 0 and accuracy_m <= 5000 and accuracy_m <> 'NaN');

-- The tracker path. Only the server calls this (the bus-tracker Edge
-- Function, with the service key). Same checks as Checkpoint 4 (secret,
-- 10 wrong secrets in 15 minutes lock the tracker id, one report every 3
-- seconds, on Jamaica, not in the future or more than 10 minutes old), plus:
--   p_bus_id   optional, from trackers that send one. Never authority: the
--              tracker's own registered bus is used; a different value is
--              ignored and the answer has bus_id_ignored = true.
--   p_accuracy optional, metres.
-- and the school's Bus tracking switch (off: tracking_off, nothing stored).
create or replace function public.tracker_report_ingest(
  p_tracker_id uuid, p_secret text, p_lat numeric, p_lng numeric,
  p_heading numeric default null, p_speed numeric default null, p_recorded_at timestamptz default null,
  p_bus_id uuid default null, p_accuracy numeric default null, p_bus_id_sent boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_t public.bus_trackers; v_prev public.bus_positions; v_at timestamptz := coalesce(p_recorded_at, now()); v_route uuid;
        v_ignored boolean;
begin
  if p_tracker_id is null or p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'not_allowed');
  end if;
  if coalesce((select c.hits from public.rate_limit_counters c
                where c.bucket = 'bus_tracker_bad' and c.subject = p_tracker_id::text
                  and c.window_start = to_timestamp(floor(extract(epoch from now()) / 900) * 900)), 0) >= 10 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  select * into v_t from public.bus_trackers where id = p_tracker_id and revoked_at is null;
  if not found or v_t.secret_hash <> extensions.digest(p_secret, 'sha256') then
    perform private.hit_rate_limit('bus_tracker_bad', p_tracker_id::text, 1000000, interval '15 minutes');
    return jsonb_build_object('ok', false, 'error', 'not_allowed');
  end if;
  perform private.hit_rate_limit('bus_tracker', p_tracker_id::text, 1, interval '3 seconds');
  if not private.school_bus_on(v_t.school_id) then
    return jsonb_build_object('ok', false, 'error', 'tracking_off');
  end if;
  -- A bus_id is only ever checked against the tracker's own bus, never used to pick one.
  v_ignored := coalesce(p_bus_id_sent, false) or (p_bus_id is not null and p_bus_id <> v_t.bus_id);
  if p_bus_id is not null and p_bus_id = v_t.bus_id then v_ignored := false; end if;
  if p_lat is null or p_lng is null or not private.on_jamaica(p_lat, p_lng) then
    return jsonb_build_object('ok', false, 'error', 'outside_jamaica');
  end if;
  if p_heading is not null and not (p_heading >= 0 and p_heading < 360) then p_heading := null; end if;
  if p_speed is not null and not (p_speed >= 0 and p_speed <= 150) then p_speed := null; end if;
  if p_accuracy is not null and not (p_accuracy >= 0 and p_accuracy <= 5000) then p_accuracy := null; end if;
  if v_at > now() + interval '30 seconds' or v_at < now() - interval '10 minutes' then
    return jsonb_build_object('ok', false, 'error', 'bad_time');
  end if;
  select * into v_prev from public.bus_positions where bus_id = v_t.bus_id;
  if found and v_prev.updated_at >= v_at then
    return jsonb_build_object('ok', true, 'stored', false, 'bus_id_ignored', v_ignored);
  end if;
  select r.id into v_route from public.bus_routes r
   where r.bus_id = v_t.bus_id and r.active
   order by ((v_at at time zone 'America/Jamaica')::time between coalesce(r.run_starts, '00:00') and coalesce(r.run_ends, '23:59')) desc,
            (r.direction = 'from_school') = ((v_at at time zone 'America/Jamaica')::time >= '12:00') desc, r.name
   limit 1;
  insert into public.bus_positions (bus_id, school_id, route_id, lat, lng, heading, speed, accuracy_m, updated_at, source)
  values (v_t.bus_id, v_t.school_id, v_route, round(p_lat, 6), round(p_lng, 6), round(p_heading, 1), round(p_speed, 1),
          round(p_accuracy, 1), v_at, 'tracker')
  on conflict (bus_id) do update set route_id = excluded.route_id, lat = excluded.lat, lng = excluded.lng, heading = excluded.heading,
                                     speed = excluded.speed, accuracy_m = excluded.accuracy_m, updated_at = excluded.updated_at,
                                     source = 'tracker';
  update public.bus_trackers set last_report_at = now() where id = v_t.id;
  perform private.bus_moved(v_t.bus_id, v_prev.lat, v_prev.lng, p_lat, p_lng, v_at);
  return jsonb_build_object('ok', true, 'stored', true, 'bus_id_ignored', v_ignored);
end;
$$;

-- The Checkpoint 4 function keeps its name and arguments (older callers and
-- tests) and now goes through the same path.
create or replace function public.tracker_report(
  p_tracker_id uuid, p_secret text, p_lat numeric, p_lng numeric,
  p_heading numeric default null, p_speed numeric default null, p_recorded_at timestamptz default null)
returns jsonb language sql security definer set search_path = ''
as $$ select public.tracker_report_ingest(p_tracker_id, p_secret, p_lat, p_lng, p_heading, p_speed, p_recorded_at, null, null, false) $$;

-- The demo feeder respects the school's switch too.
do $$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('public.demo_bus_position(uuid, numeric, numeric, numeric, numeric)'::regprocedure);
  v_new := replace(v_def, $a$if not private.on_jamaica(p_lat, p_lng) then$a$,
    $a$if not private.school_bus_on(v_school) then return; end if;
  if not private.on_jamaica(p_lat, p_lng) then$a$);
  if v_new = v_def then raise exception 'bus admin: demo_bus_position has changed shape'; end if;
  execute v_new;
end;
$$;

-- ---------------------------------------------------------------
-- The admin's bus list: buses, their tracker and their routes
-- ---------------------------------------------------------------
create or replace function private.tracker_locked(p_tracker uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select c.hits from public.rate_limit_counters c
                    where c.bucket = 'bus_tracker_bad' and c.subject = p_tracker::text
                      and c.window_start = to_timestamp(floor(extract(epoch from now()) / 900) * 900)), 0) >= 10
$$;

-- Never a secret, a secret hash, a child's name or which child rides which bus.
create or replace function public.admin_school_bus_list(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'school', (select jsonb_build_object('id', s.id, 'name', s.name, 'parish', s.parish, 'lat', l.lat, 'lng', l.lng)
                 from public.schools s left join public.school_locations l on l.school_id = s.id where s.id = p_school),
    'tracking_on', private.school_bus_on(p_school),
    'live_minutes', private.bus_live_minutes(p_school),
    'buses', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', b.id, 'name', b.name, 'plate_number', b.plate_number, 'capacity', b.capacity, 'active', b.active,
               'tracker', (select jsonb_build_object('id', t.id, 'label', t.label, 'created_at', t.created_at,
                                                     'last_report_at', t.last_report_at, 'locked', private.tracker_locked(t.id))
                             from public.bus_trackers t where t.bus_id = b.id and t.revoked_at is null),
               'position_at', (select p.updated_at from public.bus_positions p where p.bus_id = b.id),
               'routes', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'id', r.id, 'name', r.name, 'direction', r.direction, 'run_starts', r.run_starts, 'run_ends', r.run_ends,
                          'stop_count', (select count(*) from public.route_stops st where st.route_id = r.id),
                          'has_path', r.path is not null) order by (r.direction = 'from_school'), r.name)
                   from public.bus_routes r where r.bus_id = b.id and r.active), '[]'::jsonb))
             order by not b.active, length(b.name), b.name)
        from public.buses b where b.school_id = p_school), '[]'::jsonb));
end;
$$;

-- Add a bus (p_bus_id null) or change one.
create or replace function public.save_bus(p_school uuid, p_bus_id uuid, p_name text, p_plate text default null, p_capacity integer default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_name text; v_plate text; v_id uuid;
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('bus_admin_write', v_uid::text, 300, interval '1 hour');
  v_name := private.clean_text(p_name, 'Bus name', 1, 40);
  v_plate := nullif(upper(btrim(coalesce(p_plate, ''))), '');
  if v_plate is not null and v_plate !~ '^[A-Z0-9 -]{2,12}$' then
    perform private.fail('invalid_input', 'Plate number: 2 to 12 letters, numbers, spaces or dashes.');
  end if;
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 120) then
    perform private.fail('invalid_input', 'Seats: 1 to 120.');
  end if;
  if exists (select 1 from public.buses where school_id = p_school and active and lower(name) = lower(v_name)
               and id is distinct from p_bus_id) then
    perform private.fail('conflict', 'Another bus at this school already has that name.');
  end if;
  if p_bus_id is null then
    insert into public.buses (school_id, name, plate_number, capacity) values (p_school, v_name, v_plate, p_capacity)
    returning id into v_id;
  else
    update public.buses set name = v_name, plate_number = v_plate, capacity = p_capacity
     where id = p_bus_id and school_id = p_school and active returning id into v_id;
    if v_id is null then perform private.fail('not_found'); end if;
  end if;
  return v_id;
end;
$$;

-- Retire a bus: it leaves the Map, its tracker stops working and its routes close.
create or replace function public.retire_bus(p_bus_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.buses where id = p_bus_id and active;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.bus_trackers set revoked_at = now() where bus_id = p_bus_id and revoked_at is null;
  update public.bus_routes set active = false where bus_id = p_bus_id and active;
  delete from public.bus_positions where bus_id = p_bus_id;
  delete from public.bus_leave_alerts where bus_id = p_bus_id and fired_at is null;
  update public.buses set active = false where id = p_bus_id;
end;
$$;

-- A new secret for the same tracker id (shown once; the old one stops at once).
create or replace function public.replace_bus_tracker_secret(p_tracker_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_t public.bus_trackers; v_secret text;
begin
  select * into v_t from public.bus_trackers where id = p_tracker_id and revoked_at is null;
  if v_t.id is null or not rls.is_admin(v_t.school_id) then perform private.fail('not_allowed'); end if;
  perform private.require_mfa();
  perform private.hit_rate_limit('bus_tracker_register', v_uid::text, 20, interval '1 hour');
  v_secret := encode(extensions.gen_random_bytes(32), 'hex');
  perform set_config('app.change_reason', 'Tracker secret replaced', true);
  update public.bus_trackers set secret_hash = extensions.digest(v_secret, 'sha256') where id = p_tracker_id;
  perform set_config('app.change_reason', '', true);
  return jsonb_build_object('tracker_id', v_t.id, 'secret', v_secret, 'bus_id', v_t.bus_id, 'label', v_t.label);
end;
$$;

-- After 10 wrong secrets in 15 minutes a tracker id is locked; the admin can lift it.
create or replace function public.unlock_bus_tracker(p_tracker_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_t public.bus_trackers;
begin
  perform private.require_signed_in();
  select * into v_t from public.bus_trackers where id = p_tracker_id and revoked_at is null;
  if v_t.id is null or not rls.is_admin(v_t.school_id) then perform private.fail('not_allowed'); end if;
  delete from public.rate_limit_counters where bucket = 'bus_tracker_bad' and subject = p_tracker_id::text;
  perform private.audit('update', v_t.school_id, 'bus_trackers', v_t.id::text, null,
                        jsonb_build_object('unlocked', true), 'Tracker unlocked after wrong secrets');
end;
$$;

-- ---------------------------------------------------------------
-- Routes: stops in order, an optional road line, and the run times
-- ---------------------------------------------------------------
create or replace function public.admin_route(p_route_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare r public.bus_routes;
begin
  perform private.require_signed_in();
  select * into r from public.bus_routes where id = p_route_id;
  if r.id is null or not rls.is_admin(r.school_id) then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'id', r.id, 'bus_id', r.bus_id, 'name', r.name, 'direction', r.direction, 'run_starts', r.run_starts, 'run_ends', r.run_ends,
    'active', r.active, 'path', r.path, 'cross_parish', r.cross_parish and r.cross_parish_approved_by is not null,
    'stops', coalesce((select jsonb_agg(jsonb_build_object('id', st.id, 'seq', st.seq, 'name', st.name, 'lat', st.lat, 'lng', st.lng,
                                                           'planned_time', st.planned_time,
                                                           'in_use', exists (select 1 from public.route_riders rr where rr.stop_id = st.id))
                                        order by st.seq)
                         from public.route_stops st where st.route_id = r.id), '[]'::jsonb),
    'readiness', public.route_readiness(r.id));
end;
$$;

-- Create (p_route_id null) or change a route. p_stops: [{id?, name, lat, lng,
-- planned_time?}] in order (1 to 60). p_path: [[lat, lng], ...] or null.
-- A stop that families use can be renamed or moved but not removed.
create or replace function public.save_route(
  p_school uuid, p_route_id uuid, p_bus_id uuid, p_name text, p_direction public.route_direction,
  p_run_starts time, p_run_ends time, p_stops jsonb, p_path jsonb default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_name text; v_id uuid; v_n int; s jsonb; i int := 0;
        v_keep uuid[] := '{}'; v_stop uuid; v_sname text; v_lat numeric; v_lng numeric; v_time time;
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('bus_admin_write', v_uid::text, 300, interval '1 hour');
  if not exists (select 1 from public.buses where id = p_bus_id and school_id = p_school and active) then
    perform private.fail('invalid_input', 'Choose one of this school''s buses.');
  end if;
  v_name := private.clean_text(p_name, 'Route name', 1, 60);
  if p_direction is null then perform private.fail('invalid_input', 'Choose to school or home from school.'); end if;
  if (p_run_starts is null) <> (p_run_ends is null) then
    perform private.fail('invalid_input', 'Give both the departure and the arrival time, or neither.');
  end if;
  if p_run_ends is not null and p_run_ends <= p_run_starts then
    perform private.fail('invalid_input', 'The arrival time must be after the departure time.');
  end if;
  if p_stops is null or jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) not between 1 and 60 then
    perform private.fail('invalid_input', 'A route needs 1 to 60 stops.');
  end if;
  if p_path is not null and (jsonb_typeof(p_path) <> 'array' or jsonb_array_length(p_path) not between 2 and 4000) then
    perform private.fail('invalid_input', 'A road line needs at least 2 points.');
  end if;

  if p_route_id is null then
    insert into public.bus_routes (school_id, bus_id, name, direction, run_starts, run_ends)
    values (p_school, p_bus_id, v_name, p_direction, p_run_starts, p_run_ends) returning id into v_id;
  else
    update public.bus_routes set bus_id = p_bus_id, name = v_name, direction = p_direction,
                                 run_starts = p_run_starts, run_ends = p_run_ends
     where id = p_route_id and school_id = p_school and active returning id into v_id;
    if v_id is null then perform private.fail('not_found'); end if;
    -- Stop numbers move out of the way first (seq is unique per route).
    update public.route_stops set seq = seq + 100 where route_id = v_id;
  end if;

  for s in select value from jsonb_array_elements(p_stops) loop
    i := i + 1;
    v_sname := private.clean_text(s ->> 'name', 'Stop name', 1, 80);
    begin
      v_lat := (s ->> 'lat')::numeric; v_lng := (s ->> 'lng')::numeric;
      v_time := nullif(s ->> 'planned_time', '')::time;
    exception when others then
      perform private.fail('invalid_input', format('Stop %s: check its pin and time.', i));
    end;
    if v_lat is null or v_lng is null or not private.on_jamaica(v_lat, v_lng) then
      perform private.fail('invalid_input', format('Stop %s (%s) must be on the map of Jamaica.', i, v_sname));
    end if;
    v_stop := null;
    if nullif(s ->> 'id', '') is not null then
      update public.route_stops set seq = i, name = v_sname, lat = round(v_lat, 6), lng = round(v_lng, 6), planned_time = v_time
       where id = (s ->> 'id')::uuid and route_id = v_id returning id into v_stop;
      if v_stop is null then perform private.fail('invalid_input', format('Stop %s is not on this route.', i)); end if;
    else
      insert into public.route_stops (school_id, route_id, seq, name, lat, lng, planned_time)
      values (p_school, v_id, i, v_sname, round(v_lat, 6), round(v_lng, 6), v_time) returning id into v_stop;
    end if;
    v_keep := v_keep || v_stop;
  end loop;

  -- Stops left out are removed, unless families use them.
  select count(*) into v_n from public.route_stops st
   where st.route_id = v_id and not (st.id = any (v_keep))
     and exists (select 1 from public.route_riders rr where rr.stop_id = st.id);
  if v_n > 0 then
    perform private.fail('invalid_input', 'Families use a stop you took out, so it can''t be removed. Rename it or move its pin instead.');
  end if;
  delete from public.route_stops st where st.route_id = v_id and not (st.id = any (v_keep));

  begin
    update public.bus_routes set path = p_path where id = v_id;
  exception when check_violation then
    perform private.fail('invalid_input', sqlerrm);
  end;
  return v_id;
end;
$$;

create or replace function public.retire_route(p_route_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.bus_routes where id = p_route_id and active;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.bus_routes set active = false where id = p_route_id;
end;
$$;

-- set_route_path (Checkpoint 4) gives the route rules in plain words too.
create or replace function public.set_route_path(p_route_id uuid, p_path jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.bus_routes where id = p_route_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  begin
    update public.bus_routes set path = p_path where id = p_route_id;
  exception when check_violation then
    perform private.fail('invalid_input', sqlerrm);
  end;
end;
$$;

-- ---------------------------------------------------------------
-- Staff downloads of class lists and marks: off for launch
-- ---------------------------------------------------------------
-- Owner's answer 2, 28 December 2026 (question 36): no for launch, until the
-- attorney has reviewed exports for the Jamaica Data Protection Act. The
-- check keeps the switch off: turning it on needs a new migration after the
-- review. There is no export function today; any future one (class list,
-- gradebook, mark sheet, CSV, Excel or a print-to-file of a whole class)
-- must start with private.require_staff_exports(). The family's own term
-- report PDF (decision 83) is not a class-wide export and is not affected.
alter table public.app_settings
  add column staff_exports_on boolean not null default false,
  add constraint staff_exports_off_until_attorney_review check (not staff_exports_on);

create or replace function private.require_staff_exports()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not coalesce((select staff_exports_on from public.app_settings where id), false) then
    perform private.fail('feature_off', 'Downloads of class lists and marks are switched off until the attorney has reviewed them.');
  end if;
end;
$$;

-- For the app: are staff exports on? (Always false for launch.)
create or replace function public.staff_exports_status()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('on', coalesce((select staff_exports_on from public.app_settings where id), false))
  where auth.uid() is not null
$$;

-- ---------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------
revoke all on function private.school_bus_on(uuid), private.bus_live_minutes(uuid), private.tracker_locked(uuid),
  private.require_staff_exports() from public, anon, authenticated;
revoke all on function public.set_school_bus_settings(uuid, boolean, integer), public.admin_school_bus_list(uuid),
  public.save_bus(uuid, uuid, text, text, integer), public.retire_bus(uuid), public.replace_bus_tracker_secret(uuid),
  public.unlock_bus_tracker(uuid), public.admin_route(uuid),
  public.save_route(uuid, uuid, uuid, text, public.route_direction, time, time, jsonb, jsonb), public.retire_route(uuid),
  public.staff_exports_status(),
  public.tracker_report_ingest(uuid, text, numeric, numeric, numeric, numeric, timestamptz, uuid, numeric, boolean),
  public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz),
  public.set_route_path(uuid, jsonb)
  from public, anon;
grant execute on function public.set_school_bus_settings(uuid, boolean, integer), public.admin_school_bus_list(uuid),
  public.save_bus(uuid, uuid, text, text, integer), public.retire_bus(uuid), public.replace_bus_tracker_secret(uuid),
  public.unlock_bus_tracker(uuid), public.admin_route(uuid),
  public.save_route(uuid, uuid, uuid, text, public.route_direction, time, time, jsonb, jsonb), public.retire_route(uuid),
  public.staff_exports_status(), public.set_route_path(uuid, jsonb)
  to authenticated;
-- Server only: the tracker path.
revoke all on function public.tracker_report_ingest(uuid, text, numeric, numeric, numeric, numeric, timestamptz, uuid, numeric, boolean),
  public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz) from authenticated;
grant execute on function public.tracker_report_ingest(uuid, text, numeric, numeric, numeric, numeric, timestamptz, uuid, numeric, boolean),
  public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz) to service_role;
