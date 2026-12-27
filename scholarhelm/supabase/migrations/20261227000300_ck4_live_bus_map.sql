-- ScholarHelm JA - Checkpoint 4 of the owner's final locked design prompt
-- (Sunday 27 December 2026): "SCREEN 2 - LIVE MAP: flight-tracker style
-- school buses (NO separate Bus Driver app)".
--
-- Owner decision, 27 December 2026 ("Own school's buses"): a family sees
-- every active bus of their child's own school, and no other school's
-- buses. Staff see their own school's buses. A parent with children at two
-- schools sees the buses of the school picked in the switcher. This is
-- enforced here, not only in the screens.
--
--   bus_trackers      one hardware GPS tracker per bus, registered by the
--                     school admin. The tracker's secret is shown once and
--                     kept only as a SHA-256 hash.
--   bus_positions     the latest position of each bus (bus, route, latitude,
--                     longitude, heading, speed, updated_at). Replaces the old
--                     table keyed by a driver's trip. Streamed to the app with
--                     Supabase Realtime; the read rule is the school rule above.
--   bus_routes.path   the route's line along the roads, so the map can draw
--                     the route ribbon. It must end at the school's pin and
--                     stay in the school's parish (unless the admin approved
--                     a cross-parish route).
--   bus_zones         My Bus Zone: one private pin and radius per account.
--                     Only that account can read or change it.
--   bus_prefs         the Settings switch "School Bus Tracking & Zone Alerts".
--   bus_leave_alerts  "Notify me when Bus 9 leaves", for that account and day.
--
-- Trackers write only through public.tracker_report, which only the server
-- (the bus-tracker Edge Function, with the service key) can call. It checks
-- the tracker's secret, allows one report every 3 seconds per tracker,
-- refuses points that are not on or next to the island, and raises the
-- zone and "bus has left" alerts. Nothing about any child is stored or
-- returned by any of this.

-- ---------------------------------------------------------------
-- Who may see a school's buses
-- ---------------------------------------------------------------
create or replace function rls.sees_school_buses(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_school is not null
     and (rls.has_role(p_school, '{student,teacher,school_admin}') or rls.guardian_at_school(p_school))
$$;
revoke all on function rls.sees_school_buses(uuid) from public, anon;
grant execute on function rls.sees_school_buses(uuid) to authenticated, service_role;

-- Inside a box around Jamaica (a little sea around the coast).
create or replace function private.in_jamaica_box(p_lat numeric, p_lng numeric)
returns boolean language sql immutable set search_path = ''
as $$ select p_lat between 17.60 and 18.60 and p_lng between -78.45 and -76.15 $$;

-- On the island, or within 300 m of its coast (coast roads, bridges, the Palisadoes).
create or replace function private.on_jamaica(p_lat numeric, p_lng numeric)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.in_jamaica_box(p_lat, p_lng) and (
    private.parish_at(p_lat, p_lng) is not null
    or exists (select 1 from public.parishes p
                where extensions.st_dwithin(p.boundary::extensions.geography,
                                            private.point(p_lat, p_lng)::extensions.geography, 300)))
$$;

-- ---------------------------------------------------------------
-- Trackers
-- ---------------------------------------------------------------
create table public.bus_trackers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  bus_id uuid not null,
  label text not null check (char_length(label) between 1 and 60),
  secret_hash bytea not null check (octet_length(secret_hash) = 32),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_report_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, bus_id) references public.buses(school_id, id)
);
-- One working tracker per bus at a time.
create unique index bus_trackers_one_live on public.bus_trackers (bus_id) where revoked_at is null;
alter table public.bus_trackers enable row level security;
-- No browser access to the table at all; the admin lists trackers with school_trackers().

-- ---------------------------------------------------------------
-- Live positions, per bus (replaces the driver-trip table)
-- ---------------------------------------------------------------
drop table public.bus_positions;
create table public.bus_positions (
  bus_id uuid primary key,
  school_id uuid not null,
  route_id uuid,
  lat numeric(9,6) not null check (lat between 17.60 and 18.60),
  lng numeric(9,6) not null check (lng between -78.45 and -76.15),
  heading numeric(5,1) check (heading >= 0 and heading < 360 and heading <> 'NaN'),
  speed numeric(5,1) check (speed >= 0 and speed <= 150 and speed <> 'NaN'),  -- km/h
  updated_at timestamptz not null,
  source text not null default 'tracker' check (source in ('tracker', 'demo')),
  foreign key (school_id, bus_id) references public.buses(school_id, id) on delete cascade,
  foreign key (school_id, route_id) references public.bus_routes(school_id, id) on delete set null (route_id)
);
create index bus_positions_school on public.bus_positions (school_id);
alter table public.bus_positions enable row level security;
create policy bus_positions_read on public.bus_positions for select to authenticated
  using (rls.sees_school_buses(school_id));
grant select on public.bus_positions to authenticated;
-- Realtime sends each change to the signed-in people this read rule allows.
alter table public.bus_positions replica identity full;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    execute 'alter publication supabase_realtime add table public.bus_positions';
  end if;
end;
$$;

-- ---------------------------------------------------------------
-- Route lines along the roads
-- ---------------------------------------------------------------
alter table public.bus_routes add column path jsonb
  check (path is null or (jsonb_typeof(path) = 'array' and jsonb_array_length(path) between 2 and 4000));

-- Every point is [lat, lng] in Jamaica; the school end is within 300 m of the
-- school's pin; every point is in the school's parish unless the admin
-- approved the route as cross-parish.
create or replace function private.route_path_rules()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_pin public.school_locations; v_parish public.parish; v_end jsonb; v_bad int; v_out int;
begin
  if new.path is null then return new; end if;
  select count(*) into v_bad from jsonb_array_elements(new.path) p
   where jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 2
      or jsonb_typeof(p -> 0) <> 'number' or jsonb_typeof(p -> 1) <> 'number'
      or not private.in_jamaica_box((p ->> 0)::numeric, (p ->> 1)::numeric);
  if v_bad > 0 then
    raise exception 'Every point of a route line must be [latitude, longitude] in Jamaica.' using errcode = 'check_violation';
  end if;
  select * into v_pin from public.school_locations where school_id = new.school_id;
  if not found then
    raise exception 'The school has no map pin, so its route line cannot be checked.' using errcode = 'check_violation';
  end if;
  v_end := case when new.direction = 'from_school' then new.path -> 0 else new.path -> (jsonb_array_length(new.path) - 1) end;
  if private.distance_m((v_end ->> 0)::numeric, (v_end ->> 1)::numeric, v_pin.lat, v_pin.lng) > 300 then
    raise exception 'A route line must end at the school (within 300 m of its pin).' using errcode = 'check_violation';
  end if;
  if not (new.cross_parish and new.cross_parish_approved_by is not null) then
    select s.parish into v_parish from public.schools s where s.id = new.school_id;
    select count(*) into v_out from jsonb_array_elements(new.path) with ordinality p(pt, i)
     where i % 5 = 1 and private.parish_at((pt ->> 0)::numeric, (pt ->> 1)::numeric) is distinct from v_parish
       and not exists (select 1 from public.parishes pa where pa.code = v_parish
                         and extensions.st_dwithin(pa.boundary::extensions.geography,
                                                   private.point((pt ->> 0)::numeric, (pt ->> 1)::numeric)::extensions.geography, 150));
    if v_out > 0 then
      raise exception 'A route line must stay in the school''s parish, unless the admin approves it as cross-parish.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
create trigger bus_routes_path_rules before insert or update of path, direction, cross_parish on public.bus_routes
  for each row execute function private.route_path_rules();

-- The school admin sets a route's line.
create or replace function public.set_route_path(p_route_id uuid, p_path jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.bus_routes where id = p_route_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.bus_routes set path = p_path where id = p_route_id;
end;
$$;

-- R5 now asks for a GPS tracker on the route's bus (it asked for a driver).
create or replace function private.route_problems(p_route uuid)
returns table (rule text, message text)
language plpgsql stable security definer set search_path = ''
as $$
declare r record; st record; v_pin public.school_locations; v_end public.route_stops; v_dist float8;
begin
  select br.*, s.name as school_name, s.parish as school_parish into r
    from public.bus_routes br join public.schools s on s.id = br.school_id where br.id = p_route;
  if not found then return; end if;

  if not exists (select 1 from public.route_stops where route_id = p_route) then
    rule := 'R2'; message := format('Route ''%s'' has no stops yet. Add its stops first.', r.name); return next;
  end if;
  -- R2
  for st in select * from public.route_stops where route_id = p_route and parish is null order by seq loop
    rule := 'R2'; message := format('Stop ''%s'' is not inside any parish. Check where its pin is.', st.name); return next;
  end loop;
  -- R3
  if r.cross_parish and r.cross_parish_approved_by is null then
    rule := 'R3'; message := 'This route is marked cross-parish, but no admin has approved it yet.'; return next;
  end if;
  if not (r.cross_parish and r.cross_parish_approved_by is not null) then
    for st in select * from public.route_stops where route_id = p_route and parish is not null and parish <> r.school_parish order by seq loop
      rule := 'R3';
      message := format('Stop ''%s'' is in %s. Mark this route as cross-parish or move the stop.', st.name, private.parish_name(st.parish));
      return next;
    end loop;
  end if;
  -- R5: a working GPS tracker on the bus (Checkpoint 4: trackers replace drivers).
  if not exists (select 1 from public.bus_trackers t where t.bus_id = r.bus_id and t.revoked_at is null) then
    rule := 'R5'; message := 'This route''s bus has no GPS tracker yet. The school admin registers one in Bus settings.'; return next;
  end if;
  -- R6
  select * into v_pin from public.school_locations where school_id = r.school_id;
  if not found then
    rule := 'R6'; message := format('%s has no map pin. Add the school''s pin first.', r.school_name); return next;
    return;
  end if;
  -- R7: the school end of the route (last stop going to school, first stop coming home).
  select * into v_end from public.route_stops where route_id = p_route
   order by case when r.direction = 'to_school' then -seq else seq end limit 1;
  if found then
    v_dist := private.distance_m(v_end.lat, v_end.lng, v_pin.lat, v_pin.lng);
    if v_dist > 300 then
      rule := 'R7';
      message := format('The route ends %s from the school. Its %s stop must be within 300 m of the school pin.',
                        private.words_distance(v_dist), case when r.direction = 'to_school' then 'last' else 'first' end);
      return next;
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------
-- My Bus Zone, the Settings switch and "Notify me when it leaves"
-- ---------------------------------------------------------------
create table public.bus_zones (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  lat numeric(9,6) not null check (lat between 17.60 and 18.60),
  lng numeric(9,6) not null check (lng between -78.45 and -76.15),
  radius_m integer not null check (radius_m in (500, 1000, 2000, 3000)),
  bus_id uuid references public.buses(id) on delete set null,
  inside boolean,  -- was the bus inside at its last report (for the entry alert)
  updated_at timestamptz not null default now()
);
alter table public.bus_zones enable row level security;
create policy bus_zones_own on public.bus_zones for select to authenticated using (user_id = auth.uid());
grant select (user_id, lat, lng, radius_m, bus_id, updated_at) on public.bus_zones to authenticated;

create table public.bus_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tracking_on boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.bus_prefs enable row level security;
create policy bus_prefs_own on public.bus_prefs for select to authenticated using (user_id = auth.uid());
grant select on public.bus_prefs to authenticated;

create table public.bus_leave_alerts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  bus_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  service_date date not null,
  created_at timestamptz not null default now(),
  fired_at timestamptz,
  unique (bus_id, user_id, service_date),
  foreign key (school_id, bus_id) references public.buses(school_id, id) on delete cascade
);
alter table public.bus_leave_alerts enable row level security;
create policy bus_leave_alerts_own on public.bus_leave_alerts for select to authenticated using (user_id = auth.uid());
grant select on public.bus_leave_alerts to authenticated;

create or replace function private.bus_tracking_on(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select tracking_on from public.bus_prefs where user_id = p_user), true) $$;

-- The caller may set a zone or a leave alert for this bus: a parent or a
-- student who can see the bus's school.
create or replace function private.require_family_bus(p_bus uuid)
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid;
begin
  select school_id into v_school from public.buses where id = p_bus and active;
  if v_school is null or not (rls.has_role(v_school, '{student}') or rls.guardian_at_school(v_school)) then
    perform private.fail('not_allowed');
  end if;
  return v_school;
end;
$$;

create or replace function public.set_my_bus_zone(p_lat numeric, p_lng numeric, p_radius_m integer, p_bus_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  perform private.hit_rate_limit('bus_zone', v_uid::text, 60, interval '10 minutes');
  if p_lat is null or p_lng is null or not private.on_jamaica(p_lat, p_lng) then
    perform private.fail('invalid_input', 'Put your zone on the map of Jamaica.');
  end if;
  if p_radius_m is null or p_radius_m not in (500, 1000, 2000, 3000) then
    perform private.fail('invalid_input', 'Choose 500 m, 1 km, 2 km or 3 km.');
  end if;
  if p_bus_id is not null then perform private.require_family_bus(p_bus_id);
  elsif not exists (select 1 from public.memberships m where m.user_id = v_uid and m.role in ('parent', 'student')
                      and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
  insert into public.bus_zones (user_id, lat, lng, radius_m, bus_id, inside, updated_at)
  values (v_uid, round(p_lat, 6), round(p_lng, 6), p_radius_m, p_bus_id, null, now())
  on conflict (user_id) do update set lat = excluded.lat, lng = excluded.lng, radius_m = excluded.radius_m,
                                      bus_id = excluded.bus_id, inside = null, updated_at = now();
  return (select jsonb_build_object('lat', z.lat, 'lng', z.lng, 'radius_m', z.radius_m, 'bus_id', z.bus_id)
            from public.bus_zones z where z.user_id = v_uid);
end;
$$;

create or replace function public.clear_my_bus_zone()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.bus_zones where user_id = private.require_signed_in();
end;
$$;

create or replace function public.set_bus_tracking(p_on boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if p_on is null then perform private.fail('invalid_input'); end if;
  insert into public.bus_prefs (user_id, tracking_on, updated_at) values (v_uid, p_on, now())
  on conflict (user_id) do update set tracking_on = excluded.tracking_on, updated_at = now();
  -- Off also stops today's pending "Notify me" requests.
  if not p_on then
    delete from public.bus_leave_alerts where user_id = v_uid and fired_at is null;
  end if;
  return jsonb_build_object('tracking_on', p_on);
end;
$$;

create or replace function public.request_bus_leave_alert(p_bus_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_row public.bus_leave_alerts;
begin
  v_school := private.require_family_bus(p_bus_id);
  if not private.bus_tracking_on(v_uid) then
    perform private.fail('feature_off', 'School Bus Tracking is switched off in your Settings.');
  end if;
  perform private.hit_rate_limit('bus_leave_alert', v_uid::text, 30, interval '1 hour');
  insert into public.bus_leave_alerts (school_id, bus_id, user_id, service_date)
  values (v_school, p_bus_id, v_uid, private.today_jm())
  on conflict (bus_id, user_id, service_date) do update set fired_at = null, created_at = now()
  returning * into v_row;
  return jsonb_build_object('bus_id', v_row.bus_id, 'service_date', v_row.service_date, 'requested_at', v_row.created_at);
end;
$$;

create or replace function public.cancel_bus_leave_alert(p_bus_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.bus_leave_alerts
   where user_id = private.require_signed_in() and bus_id = p_bus_id and service_date = private.today_jm();
end;
$$;

-- ---------------------------------------------------------------
-- What the Map tab reads: the school's own buses
-- ---------------------------------------------------------------
-- p_school: the school (the child's school, picked in the switcher, or the
-- caller's own). p_student: optional, one of the caller's own children (or
-- the student themself), to mark that child's bus and stop.
-- Returns, for each active bus of the school: its number, its route (line,
-- direction and times) and its latest position. Stops are returned only to
-- families on that route and to staff, as before (Stage 3 read rule).
-- Never any child's name or which child rides which bus.
create or replace function public.school_buses(p_school uuid, p_student uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_staff boolean; v_out jsonb; v_kid uuid;
begin
  if not rls.sees_school_buses(p_school) then perform private.fail('not_allowed'); end if;
  if p_student is not null and not (rls.is_guardian_of(p_student) or rls.is_student_self(p_student)) then
    perform private.fail('not_allowed');
  end if;
  if p_student is not null and rls.school_of_student(p_student) <> p_school then perform private.fail('not_allowed'); end if;
  perform private.count_read();
  v_staff := rls.has_role(p_school, '{teacher,school_admin}');
  v_kid := p_student;
  select jsonb_build_object(
    'school', (select jsonb_build_object('id', s.id, 'name', s.name, 'parish', s.parish, 'is_demo', s.is_demo,
                                         'lat', l.lat, 'lng', l.lng, 'is_demo_pin', l.is_demo_pin)
                 from public.schools s left join public.school_locations l on l.school_id = s.id where s.id = p_school),
    'tracking_on', private.bus_tracking_on(v_uid),
    'buses', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', b.id, 'number', b.name,
               'mine', exists (select 1 from public.route_riders rr join public.bus_routes r2 on r2.id = rr.route_id
                                where r2.bus_id = b.id and r2.active
                                  and (rls.is_guardian_of(rr.student_id) or rls.is_student_self(rr.student_id))
                                  and (v_kid is null or rr.student_id = v_kid)),
               'routes', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'id', r.id, 'name', r.name, 'direction', r.direction, 'path', r.path,
                          'run_starts', r.run_starts, 'run_ends', r.run_ends,
                          'stops', case when v_staff or rls.family_on_route(r.id) then coalesce((
                                     select jsonb_agg(jsonb_build_object('id', st.id, 'seq', st.seq, 'name', st.name,
                                                      'lat', st.lat, 'lng', st.lng, 'planned_time', st.planned_time) order by st.seq)
                                       from public.route_stops st where st.route_id = r.id), '[]'::jsonb)
                                   else null end,
                          'my_stop', (select jsonb_build_object('id', st.id, 'name', st.name, 'lat', st.lat, 'lng', st.lng,
                                                                'planned_time', st.planned_time)
                                        from public.route_riders rr join public.route_stops st on st.id = rr.stop_id
                                       where rr.route_id = r.id
                                         and (rls.is_guardian_of(rr.student_id) or rls.is_student_self(rr.student_id))
                                         and (v_kid is null or rr.student_id = v_kid)
                                       order by st.seq limit 1))
                          order by (r.direction = 'from_school') desc, r.name)
                   from public.bus_routes r where r.bus_id = b.id and r.active), '[]'::jsonb),
               'position', (select jsonb_build_object('lat', p.lat, 'lng', p.lng, 'heading', p.heading, 'speed', p.speed,
                                                      'updated_at', p.updated_at, 'route_id', p.route_id, 'source', p.source)
                              from public.bus_positions p where p.bus_id = b.id),
               'leave_alert', exists (select 1 from public.bus_leave_alerts a where a.bus_id = b.id and a.user_id = v_uid
                                       and a.service_date = private.today_jm() and a.fired_at is null))
             order by length(b.name), b.name)
        from public.buses b where b.school_id = p_school and b.active), '[]'::jsonb)
  ) into v_out;
  perform private.log_list('school_buses', p_school, private.jsonb_rows(v_out -> 'buses'));
  return v_out;
end;
$$;

-- The caller's own zone and switch (also readable from the tables).
create or replace function public.my_bus_settings()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'tracking_on', private.bus_tracking_on(auth.uid()),
    'zone', (select jsonb_build_object('lat', z.lat, 'lng', z.lng, 'radius_m', z.radius_m, 'bus_id', z.bus_id)
               from public.bus_zones z where z.user_id = auth.uid()))
  where auth.uid() is not null
$$;

-- ---------------------------------------------------------------
-- Tracker registration (school admin) and reports (server only)
-- ---------------------------------------------------------------
-- Registers a tracker for one bus and returns its secret ONCE. Any earlier
-- tracker on that bus stops working.
create or replace function public.register_bus_tracker(p_bus_id uuid, p_label text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_secret text; v_id uuid; v_label text;
begin
  select school_id into v_school from public.buses where id = p_bus_id and active;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  perform private.require_mfa();
  v_label := private.clean_text(p_label, 'Tracker name', 1, 60);
  perform private.hit_rate_limit('bus_tracker_register', v_uid::text, 20, interval '1 hour');
  update public.bus_trackers set revoked_at = now() where bus_id = p_bus_id and revoked_at is null;
  v_secret := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.bus_trackers (school_id, bus_id, label, secret_hash, created_by)
  values (v_school, p_bus_id, v_label, extensions.digest(v_secret, 'sha256'), v_uid)
  returning id into v_id;
  return jsonb_build_object('tracker_id', v_id, 'secret', v_secret, 'bus_id', p_bus_id, 'label', v_label);
end;
$$;

create or replace function public.revoke_bus_tracker(p_tracker_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.bus_trackers where id = p_tracker_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.bus_trackers set revoked_at = coalesce(revoked_at, now()) where id = p_tracker_id;
end;
$$;

create or replace function public.school_trackers(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'bus_id', t.bus_id, 'bus', b.name, 'label', t.label,
                                                       'created_at', t.created_at, 'revoked_at', t.revoked_at,
                                                       'last_report_at', t.last_report_at) order by b.name, t.created_at desc)
                     from public.bus_trackers t join public.buses b on b.id = t.bus_id where t.school_id = p_school), '[]'::jsonb);
end;
$$;

-- After a new position: the "bus has left school" and zone alerts.
-- p_prev_lat/lng: the position before this one (null for the first).
create or replace function private.bus_moved(p_bus uuid, p_prev_lat numeric, p_prev_lng numeric, p_lat numeric, p_lng numeric, p_at timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_bus public.buses; v_pin public.school_locations; v_school text; v_was float8; v_now float8; z record; v_in boolean;
begin
  select * into v_bus from public.buses where id = p_bus;
  select * into v_pin from public.school_locations where school_id = v_bus.school_id;
  select name into v_school from public.schools where id = v_bus.school_id;
  -- Left school: was within 150 m of the school pin, now further away.
  if v_pin.school_id is not null and p_prev_lat is not null then
    v_was := private.distance_m(p_prev_lat, p_prev_lng, v_pin.lat, v_pin.lng);
    v_now := private.distance_m(p_lat, p_lng, v_pin.lat, v_pin.lng);
    if v_was <= 150 and v_now > 150 then
      insert into public.notifications (school_id, user_id, kind, title, body, link)
      select a.school_id, a.user_id, 'bus_left', v_bus.name || ' has left ' || v_school,
             'It left at ' || ltrim(to_char(p_at at time zone 'America/Jamaica', 'HH12:MI AM'), '0') || '.', '/bus'
        from public.bus_leave_alerts a
       where a.bus_id = p_bus and a.service_date = private.today_jm() and a.fired_at is null
         and private.bus_tracking_on(a.user_id);
      update public.bus_leave_alerts set fired_at = now()
       where bus_id = p_bus and service_date = private.today_jm() and fired_at is null;
    end if;
  end if;
  -- Zones watching this bus: an alert the moment it enters.
  for z in select * from public.bus_zones where bus_id = p_bus loop
    v_in := private.distance_m(p_lat, p_lng, z.lat, z.lng) <= z.radius_m;
    if v_in and z.inside is false and private.bus_tracking_on(z.user_id) then
      insert into public.notifications (school_id, user_id, kind, title, body, link)
      values (v_bus.school_id, z.user_id, 'bus_zone', v_bus.name || ' just entered your zone', 'Time to head out.', '/bus');
    end if;
    if z.inside is distinct from v_in then update public.bus_zones set inside = v_in where user_id = z.user_id; end if;
  end loop;
end;
$$;

-- A tracker's report. Only the server calls this (the bus-tracker Edge
-- Function, with the service key). Returns {ok, stored} or {ok:false, error}.
create or replace function public.tracker_report(
  p_tracker_id uuid, p_secret text, p_lat numeric, p_lng numeric,
  p_heading numeric default null, p_speed numeric default null, p_recorded_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_t public.bus_trackers; v_prev public.bus_positions; v_at timestamptz := coalesce(p_recorded_at, now()); v_route uuid;
begin
  if p_tracker_id is null or p_secret is null or p_secret !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'not_allowed');
  end if;
  -- Too many wrong secrets for this tracker: wait (10 in 15 minutes).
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
  -- One report every 3 seconds per tracker.
  perform private.hit_rate_limit('bus_tracker', p_tracker_id::text, 1, interval '3 seconds');
  if p_lat is null or p_lng is null or not private.on_jamaica(p_lat, p_lng) then
    return jsonb_build_object('ok', false, 'error', 'outside_jamaica');
  end if;
  if p_heading is not null and not (p_heading >= 0 and p_heading < 360) then p_heading := null; end if;
  if p_speed is not null and not (p_speed >= 0 and p_speed <= 150) then p_speed := null; end if;
  if v_at > now() + interval '30 seconds' or v_at < now() - interval '10 minutes' then
    return jsonb_build_object('ok', false, 'error', 'bad_time');
  end if;
  select * into v_prev from public.bus_positions where bus_id = v_t.bus_id;
  if found and v_prev.updated_at >= v_at then
    return jsonb_build_object('ok', true, 'stored', false);  -- an older report arriving late
  end if;
  -- The route the bus is running now: the route whose run times include this time, else its only route.
  select r.id into v_route from public.bus_routes r
   where r.bus_id = v_t.bus_id and r.active
   order by ((v_at at time zone 'America/Jamaica')::time between coalesce(r.run_starts, '00:00') and coalesce(r.run_ends, '23:59')) desc,
            (r.direction = 'from_school') = ((v_at at time zone 'America/Jamaica')::time >= '12:00') desc, r.name
   limit 1;
  insert into public.bus_positions (bus_id, school_id, route_id, lat, lng, heading, speed, updated_at, source)
  values (v_t.bus_id, v_t.school_id, v_route, round(p_lat, 6), round(p_lng, 6), round(p_heading, 1), round(p_speed, 1), v_at, 'tracker')
  on conflict (bus_id) do update set route_id = excluded.route_id, lat = excluded.lat, lng = excluded.lng, heading = excluded.heading,
                                     speed = excluded.speed, updated_at = excluded.updated_at, source = 'tracker';
  update public.bus_trackers set last_report_at = now() where id = v_t.id;
  perform private.bus_moved(v_t.bus_id, v_prev.lat, v_prev.lng, p_lat, p_lng, v_at);
  return jsonb_build_object('ok', true, 'stored', true);
end;
$$;

-- DEMO ONLY: positions for the invented demo school's buses (scripts/demo-buses.mjs).
-- Refuses any school that is not a demo school, and refuses in live mode.
create or replace function public.demo_bus_position(p_bus_id uuid, p_lat numeric, p_lng numeric, p_heading numeric, p_speed numeric)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid; v_prev public.bus_positions; v_route uuid;
begin
  if (select live_mode from public.app_settings where id) then perform private.fail('not_allowed', 'Demo buses never run in live mode.'); end if;
  select b.school_id into v_school from public.buses b join public.schools s on s.id = b.school_id and s.is_demo where b.id = p_bus_id;
  if v_school is null then perform private.fail('not_allowed', 'Only the demo school''s buses can be moved by the demo.'); end if;
  if not private.on_jamaica(p_lat, p_lng) then perform private.fail('invalid_input', 'Outside Jamaica.'); end if;
  select * into v_prev from public.bus_positions where bus_id = p_bus_id;
  select r.id into v_route from public.bus_routes r where r.bus_id = p_bus_id and r.active and r.path is not null
   order by (r.direction = 'from_school') desc limit 1;
  insert into public.bus_positions (bus_id, school_id, route_id, lat, lng, heading, speed, updated_at, source)
  values (p_bus_id, v_school, v_route, round(p_lat, 6), round(p_lng, 6), round(p_heading, 1), round(p_speed, 1), now(), 'demo')
  on conflict (bus_id) do update set route_id = excluded.route_id, lat = excluded.lat, lng = excluded.lng, heading = excluded.heading,
                                     speed = excluded.speed, updated_at = excluded.updated_at, source = 'demo';
  perform private.bus_moved(p_bus_id, v_prev.lat, v_prev.lng, p_lat, p_lng, now());
end;
$$;

-- The family bus location (Stage 3) reads the new per-bus positions.
create or replace function public.family_bus_location(p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  select jsonb_build_object(
           'route', r.name,
           'bus', case when p.bus_id is null then null else jsonb_build_object(
                    'lat', p.lat, 'lng', p.lng, 'heading', p.heading, 'speed', p.speed, 'updated_at', p.updated_at) end,
           'stop', jsonb_build_object('name', rs.name, 'lat', rs.lat, 'lng', rs.lng))
    into v
    from public.route_riders rr
    join public.bus_routes r on r.id = rr.route_id and r.active
    join public.route_stops rs on rs.id = rr.stop_id
    left join public.bus_positions p on p.bus_id = r.bus_id
   where rr.student_id = p_student_id
   order by (r.direction = 'from_school') desc, r.name
   limit 1;
  return v;
end;
$$;

-- Retention: old positions are removed (they were tied to finished trips).
do $$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('private.run_retention_cleanup()'::regprocedure);
  v_new := replace(v_def,
    E'delete from public.bus_positions p using public.bus_trips t\n         where t.id = p.trip_id and p.school_id = r.school_id and t.status <> ''active'';',
    E'delete from public.bus_positions p\n         where p.school_id = r.school_id and p.updated_at < now() - interval ''1 day'';');
  if v_new = v_def then raise exception 'ck4: run_retention_cleanup has changed shape'; end if;
  execute v_new;
end;
$$;

-- ---------------------------------------------------------------
-- Audit log: trackers, the switch and the leave alerts are logged; the
-- tracker's secret hash is never written to the log. My Bus Zone is kept
-- out of the audit log on purpose: it is a family's private home pin.
-- ---------------------------------------------------------------
do $$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('private.write_audit()'::regprocedure);
  v_new := replace(v_def, $a$'p256dh', 'original_body']$a$, $a$'p256dh', 'original_body', 'secret_hash']$a$);
  if v_new = v_def then raise exception 'ck4: write_audit has changed shape'; end if;
  execute v_new;
end;
$$;
create trigger zz_audit after insert or update or delete on public.bus_trackers
  for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.bus_prefs
  for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.bus_leave_alerts
  for each row execute function private.write_audit();

-- ---------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------
revoke all on function private.in_jamaica_box(numeric, numeric), private.on_jamaica(numeric, numeric),
  private.route_path_rules(), private.bus_tracking_on(uuid), private.require_family_bus(uuid),
  private.bus_moved(uuid, numeric, numeric, numeric, numeric, timestamptz)
  from public, anon, authenticated;
revoke all on function public.set_route_path(uuid, jsonb), public.set_my_bus_zone(numeric, numeric, integer, uuid),
  public.clear_my_bus_zone(), public.set_bus_tracking(boolean), public.request_bus_leave_alert(uuid),
  public.cancel_bus_leave_alert(uuid), public.school_buses(uuid, uuid), public.my_bus_settings(),
  public.register_bus_tracker(uuid, text), public.revoke_bus_tracker(uuid), public.school_trackers(uuid),
  public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz),
  public.demo_bus_position(uuid, numeric, numeric, numeric, numeric), public.family_bus_location(uuid)
  from public, anon;
grant execute on function public.set_route_path(uuid, jsonb), public.set_my_bus_zone(numeric, numeric, integer, uuid),
  public.clear_my_bus_zone(), public.set_bus_tracking(boolean), public.request_bus_leave_alert(uuid),
  public.cancel_bus_leave_alert(uuid), public.school_buses(uuid, uuid), public.my_bus_settings(),
  public.register_bus_tracker(uuid, text), public.revoke_bus_tracker(uuid), public.school_trackers(uuid),
  public.family_bus_location(uuid)
  to authenticated;
-- Server only: the tracker path and the demo feeder.
revoke all on function public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz),
  public.demo_bus_position(uuid, numeric, numeric, numeric, numeric) from authenticated;
grant execute on function public.tracker_report(uuid, text, numeric, numeric, numeric, numeric, timestamptz),
  public.demo_bus_position(uuid, numeric, numeric, numeric, numeric) to service_role;
