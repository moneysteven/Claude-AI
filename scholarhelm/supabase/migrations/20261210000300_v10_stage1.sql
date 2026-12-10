-- ScholarHelm JA - migration v10 (3): Stage 1 critical fixes, database side.
-- (Owner's v10 master prompt, Part 6 A, B, C, D, E and the 10 December
-- addendum.) Every rule here is enforced by the database, so it holds
-- for every screen, every server function and every admin.
--
--   A5  School types and grade ranges; student sign-ins only for grades 7-13.
--   A6  One account per phone number; school-issued link codes; unlinking.
--   R1-R8  Routes, parishes, stops, drivers and "Ready to drive".
--   D1/D2  No timetable clashes (teacher, room, class).
--   D3  Attendance from the register only.
--   D4  Public holidays and calendar warnings.
--   D6  A mark is never below 0 or above the assessment's maximum (0-100 %).
--   F1  Sequential receipt numbers per school and a balance view.
--   Addendum: a person only ever receives their own school's map pin.

-- =====================================================================
-- A5. School types and grade ranges
-- =====================================================================
-- Grade 0 means infant / kindergarten.
alter table public.classes drop constraint classes_grade_level_check;
alter table public.classes add constraint classes_grade_level_check check (grade_level between 0 and 13);

alter table public.schools
  add column grade_from smallint check (grade_from between 0 and 13),
  add column grade_to smallint check (grade_to between 0 and 13),
  -- A school whose pin is just across a parish line keeps its listed
  -- parish only when someone has checked it (R, "Directory problems").
  add column directory_verified boolean not null default false,
  add column directory_note text check (directory_note is null or char_length(directory_note) <= 300),
  add constraint schools_grade_range check (grade_to >= grade_from);

-- Default grade range for each school type. The admin can change it.
-- primary 1-6 and high 7-13 follow the existing app; the others are GUESS.
-- [Owner to fill in: grade ranges for all-age, prep and infant schools; CSEC and CAPE years]
create or replace function private.default_grades(p_type public.school_type)
returns int4range language sql immutable set search_path = ''
as $$
  select case p_type::text
    when 'primary' then int4range(1, 6, '[]')
    when 'prep' then int4range(1, 6, '[]')                 -- GUESS
    when 'infant' then int4range(0, 0, '[]')               -- GUESS
    when 'all_age' then int4range(1, 9, '[]')              -- GUESS
    when 'primary_junior_high' then int4range(1, 9, '[]')  -- GUESS
    when 'high' then int4range(7, 13, '[]')
    when 'secondary' then int4range(7, 13, '[]')
    else int4range(1, 13, '[]') end
$$;

create or replace function private.school_grade_defaults()
returns trigger language plpgsql set search_path = ''
as $$
declare r int4range := private.default_grades(new.school_type);
begin
  if tg_op = 'UPDATE' and new.school_type is distinct from old.school_type
     and new.grade_from is not distinct from old.grade_from and new.grade_to is not distinct from old.grade_to then
    new.grade_from := lower(r); new.grade_to := upper(r) - 1;
  end if;
  new.grade_from := coalesce(new.grade_from, lower(r));
  new.grade_to := coalesce(new.grade_to, upper(r) - 1);
  return new;
end;
$$;
create trigger schools_grade_defaults before insert or update of school_type, grade_from, grade_to on public.schools
  for each row execute function private.school_grade_defaults();

update public.schools set grade_from = null, grade_to = null;  -- fills the defaults through the trigger
alter table public.schools alter column grade_from set not null, alter column grade_to set not null;

-- "No student sign-ins here": the school's range stops below grade 7,
-- or it is a primary, prep or infant school.
create or replace function private.is_primary(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.schools s where s.id = p_school
                  and (s.grade_to < 7 or s.school_type::text in ('primary', 'prep', 'infant')))
$$;

-- Why this child may NOT have a sign-in (null = allowed).
create or replace function private.student_login_problem(p_school uuid, p_class uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when private.is_primary(p_school) then 'Primary school children do not sign in. Their parent or guardian uses the app.'
    when c.id is null then 'A student sign-in needs a class in grades 7 to 13.'
    when c.grade_level not between 7 and 13 or c.grade_level not between s.grade_from and s.grade_to
      then 'Student sign-ins are only for grades 7 to 13. Younger children use the app through their parent or guardian.'
  end
  from public.schools s left join public.classes c on c.id = p_class and c.school_id = s.id
  where s.id = p_school
$$;

-- Replaces the primary-only check of migration 2600 (same trigger).
create or replace function private.no_primary_student_login()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v text;
begin
  if new.user_id is not null then
    v := private.student_login_problem(new.school_id, new.class_id);
    if v is not null then raise exception '%', v using errcode = 'check_violation'; end if;
  end if;
  return new;
end;
$$;
drop trigger students_no_primary_login on public.students;
create trigger students_no_primary_login before insert or update of user_id, school_id, class_id on public.students
  for each row execute function private.no_primary_student_login();

-- A class or school change may not leave a younger child with a sign-in.
create or replace function private.recheck_student_logins()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v text;
begin
  select private.student_login_problem(st.school_id, st.class_id) into v
    from public.students st
   where st.user_id is not null and st.deleted_at is null
     and (case when tg_table_name = 'classes' then st.class_id = new.id else st.school_id = new.id end)
     and private.student_login_problem(st.school_id, st.class_id) is not null
   limit 1;
  if v is not null then
    raise exception 'Some children here have their own sign-in, which this change does not allow. %', v
      using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
create trigger classes_recheck_student_logins after update of grade_level on public.classes
  for each row execute function private.recheck_student_logins();
create trigger schools_recheck_student_logins after update of school_type, grade_from, grade_to on public.schools
  for each row execute function private.recheck_student_logins();

-- A class's grade must be inside the school's range.
create or replace function private.class_grade_in_range()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare s public.schools;
begin
  select * into s from public.schools where id = new.school_id;
  if new.grade_level not between s.grade_from and s.grade_to then
    raise exception 'Grades at % are % to %.', s.name, s.grade_from, s.grade_to using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger classes_grade_in_range before insert or update of grade_level, school_id on public.classes
  for each row execute function private.class_grade_in_range();

-- add_class uses the school's own range (was: 1 to 6 or 1 to 13).
create or replace function public.add_class(p_school uuid, p_name text, p_grade_level int)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_year uuid; v_name text := btrim(coalesce(p_name, '')); s public.schools;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if char_length(v_name) not between 1 and 20 then perform private.fail('invalid_input', 'A class name is 1 to 20 characters, like 1 Blue.'); end if;
  select * into s from public.schools where id = p_school;
  if p_grade_level is null or p_grade_level not between s.grade_from and s.grade_to then
    perform private.fail('invalid_input', case when s.school_type = 'primary' and s.grade_from = 1 and s.grade_to = 6
                                               then 'Primary school grades are 1 to 6.'
                                               else format('Grades at this school are %s to %s.', s.grade_from, s.grade_to) end);
  end if;
  v_year := private.current_year(p_school);
  if v_year is null then perform private.fail('invalid_input', 'Set up this school year first.'); end if;
  begin
    insert into public.classes (school_id, academic_year_id, name, grade_level)
    values (p_school, v_year, v_name, p_grade_level) returning id into v_id;
  exception when unique_violation then
    perform private.fail('invalid_input', 'Another class already has that name.');
  end;
  return v_id;
end;
$$;

-- =====================================================================
-- Addendum and R6: each school's map pin, seen only by its own people
-- =====================================================================
create table public.school_locations (
  school_id uuid primary key references public.schools(id) on delete cascade,
  lat numeric(9,6) not null check (lat between 17.0 and 19.0),
  lng numeric(9,6) not null check (lng between -79.0 and -75.5),
  label text check (label is null or char_length(label) <= 80),
  is_demo_pin boolean not null default false,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create trigger school_locations_updated_at before update on public.school_locations
  for each row execute function private.set_updated_at();
create trigger zz_audit after insert or update or delete on public.school_locations
  for each row execute function private.write_audit();

-- Caller is a linked parent or guardian of a child at this school.
create or replace function rls.guardian_at_school(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.students st where st.school_id = p_school and st.deleted_at is null and rls.is_guardian_of(st.id))
$$;

-- Parents: only the schools their own children attend. Students,
-- teachers, admins and drivers: only their own school. Nobody else.
alter table public.school_locations enable row level security;
create policy school_locations_read on public.school_locations for select to authenticated
  using (rls.has_role(school_id, '{student,teacher,school_admin,driver}') or rls.guardian_at_school(school_id));
grant select on public.school_locations to authenticated;

-- The pins a map may show for the signed-in person (read rules apply).
create or replace function public.my_school_pins()
returns table (school_id uuid, school_name text, lat numeric, lng numeric, label text, is_demo_pin boolean)
language sql stable security invoker set search_path = ''
as $$
  select l.school_id, s.name, l.lat, l.lng, l.label, l.is_demo_pin
    from public.school_locations l join public.schools s on s.id = l.school_id
   order by s.name
$$;

create or replace function private.point(p_lat numeric, p_lng numeric)
returns extensions.geometry language sql immutable set search_path = ''
as $$ select extensions.st_setsrid(extensions.st_makepoint(p_lng::float8, p_lat::float8), 4326) $$;

-- R2: the parish a point is in, from the parish outlines (null = none).
create or replace function private.parish_at(p_lat numeric, p_lng numeric)
returns public.parish language sql stable security definer set search_path = ''
as $$
  select p.code from public.parishes p
   where extensions.st_contains(p.boundary, private.point(p_lat, p_lng))
   order by p.code limit 1
$$;

create or replace function private.parish_name(p public.parish)
returns text language sql stable security definer set search_path = ''
as $$ select coalesce((select name from public.parishes where code = p), initcap(replace(p::text, '_', ' '))) $$;

create or replace function private.distance_m(p_lat1 numeric, p_lng1 numeric, p_lat2 numeric, p_lng2 numeric)
returns float8 language sql immutable set search_path = ''
as $$
  select extensions.st_distance(private.point(p_lat1, p_lng1)::extensions.geography,
                                private.point(p_lat2, p_lng2)::extensions.geography)
$$;

create or replace function private.words_distance(p_m float8)
returns text language sql immutable set search_path = ''
as $$ select case when p_m < 1000 then round(p_m)::int || ' m' else to_char(p_m / 1000.0, 'FM999990.0') || ' km' end $$;

-- The admin sets the school's pin.
create or replace function public.set_school_pin(p_school uuid, p_lat numeric, p_lng numeric, p_label text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_lat is null or p_lng is null or p_lat not between 17.0 and 19.0 or p_lng not between -79.0 and -75.5 then
    perform private.fail('invalid_input', 'The pin must be in Jamaica.');
  end if;
  insert into public.school_locations (school_id, lat, lng, label, updated_by)
  values (p_school, round(p_lat, 6), round(p_lng, 6), nullif(btrim(coalesce(p_label, '')), ''), v_uid)
  on conflict (school_id) do update set lat = excluded.lat, lng = excluded.lng, label = excluded.label, updated_by = v_uid;
end;
$$;

-- Directory problems for the admin to correct (never fixed silently):
-- a name that says "High" or "College" on a school typed primary, prep
-- or infant; a pin outside the school's listed parish (unless checked).
create or replace view private.directory_problems as
  select s.id as school_id, s.name, 'type' as kind,
         format('%s is typed %s but its name says it teaches older grades. Check its type and grades.',
                s.name, replace(s.school_type::text, '_', ' ')) as problem
    from public.schools s
   where s.deleted_at is null and s.school_type::text in ('primary', 'prep', 'infant')
     and s.name ~* '\m(high|college)\M'
  union all
  select s.id, s.name, 'parish',
         format('The pin for %s is in %s, but the school is listed in %s. Move the pin, or mark the parish as checked with a note.',
                s.name, coalesce(private.parish_name(private.parish_at(l.lat, l.lng)), 'no parish'), private.parish_name(s.parish))
    from public.schools s join public.school_locations l on l.school_id = s.id
   where s.deleted_at is null and not s.directory_verified
     and private.parish_at(l.lat, l.lng) is distinct from s.parish;

create or replace function public.school_setup_problems(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('kind', d.kind, 'problem', d.problem) order by d.kind)
                     from private.directory_problems d where d.school_id = p_school), '[]'::jsonb);
end;
$$;

-- =====================================================================
-- R1-R8. Routes, stops and drivers
-- =====================================================================
-- R1: bus_routes.school_id is NOT NULL with a foreign key (since 0700).
alter table public.bus_routes
  add column cross_parish boolean not null default false,
  add column cross_parish_approved_by uuid references public.profiles(id),
  add column cross_parish_approved_at timestamptz,
  -- When the run happens (for R5). Unset = it may need the driver all day.
  add column run_starts time,
  add column run_ends time,
  add constraint bus_routes_cross_parish_approval check (cross_parish or cross_parish_approved_by is null),
  add constraint bus_routes_approval_pair check ((cross_parish_approved_by is null) = (cross_parish_approved_at is null)),
  add constraint bus_routes_run_times check ((run_starts is null) = (run_ends is null) and (run_ends is null or run_ends > run_starts));

-- R2: a stop's parish is worked out from its pin. It is never typed:
-- whatever is sent is replaced.
alter table public.route_stops add column parish public.parish;
create or replace function private.stop_parish()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.parish := private.parish_at(new.lat, new.lng);
  return new;
end;
$$;
create trigger route_stops_parish before insert or update on public.route_stops
  for each row execute function private.stop_parish();
update public.route_stops set lat = lat;

-- R4: a rider's stop must be on the rider's route. The route and the
-- child must already be at the same school (composite keys since 0700).
alter table public.route_stops add constraint route_stops_route_id_id unique (route_id, id);
alter table public.route_riders add constraint route_riders_stop_on_route
  foreign key (route_id, stop_id) references public.route_stops(route_id, id);

-- R5: only a driver of this school, and never two overlapping runs.
create or replace function private.minutes_of(p time)
returns int language sql immutable set search_path = ''
as $$ select (extract(hour from p) * 60 + extract(minute from p))::int $$;

alter table public.route_drivers add column run_window int4range not null default int4range(0, 1440);

create or replace function private.route_driver_rules()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare r public.bus_routes;
begin
  if not exists (select 1 from public.memberships m where m.id = new.driver_membership_id and m.school_id = new.school_id
                   and m.role = 'driver' and m.deleted_at is null) then
    raise exception 'Only a bus driver of this school can be put on its routes.' using errcode = 'check_violation';
  end if;
  select * into r from public.bus_routes where id = new.route_id;
  new.run_window := case when r.run_starts is null then int4range(0, 1440)
                         else int4range(private.minutes_of(r.run_starts), private.minutes_of(r.run_ends)) end;
  return new;
end;
$$;
create trigger route_drivers_rules before insert or update on public.route_drivers
  for each row execute function private.route_driver_rules();
update public.route_drivers set starts_on = starts_on;

alter table public.route_drivers add constraint route_drivers_no_overlap exclude using gist (
  driver_membership_id with =,
  daterange(starts_on, ends_on, '[]') with &&,
  run_window with &&);

create or replace function private.route_times_changed()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.route_drivers set starts_on = starts_on where route_id = new.id;  -- recomputes run_window (and re-checks overlaps)
  return null;
end;
$$;
create trigger bus_routes_times_changed after update of run_starts, run_ends on public.bus_routes
  for each row execute function private.route_times_changed();

-- The parishes a route serves, in stop order: "St. Catherine → St. Andrew".
create or replace function private.route_parishes(p_route uuid)
returns text language sql stable security definer set search_path = ''
as $$
  with seq as (
    select rs.seq, rs.parish, lag(rs.parish) over (order by rs.seq) as prev
      from public.route_stops rs where rs.route_id = p_route and rs.parish is not null
  )
  select string_agg(private.parish_name(parish), ' → ' order by seq) from seq where prev is distinct from parish
$$;

-- Every rule a route breaks, first one first, in plain words.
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
  -- R5
  if not exists (select 1 from public.route_drivers rd where rd.route_id = p_route and rd.starts_on <= private.today_jm()
                   and (rd.ends_on is null or rd.ends_on >= private.today_jm())) then
    rule := 'R5'; message := 'No driver is assigned to this route today.'; return next;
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

-- R8: "Ready to drive" only when every rule passes; otherwise the first
-- failing rule in plain words. For the school admin and the route's driver.
create or replace function public.route_readiness(p_route_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare r public.bus_routes; v jsonb;
begin
  perform private.require_signed_in();
  select * into r from public.bus_routes where id = p_route_id;
  if not found or not (rls.is_admin(r.school_id) or rls.drives_route(p_route_id)) then perform private.fail('not_allowed'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('rule', p.rule, 'message', p.message)), '[]'::jsonb) into v
    from private.route_problems(p_route_id) p;
  return jsonb_build_object(
    'route_id', r.id, 'name', r.name, 'ready', jsonb_array_length(v) = 0,
    'status', case when jsonb_array_length(v) = 0 then 'Ready to drive' else v -> 0 ->> 'message' end,
    'problems', v, 'cross_parish', r.cross_parish and r.cross_parish_approved_by is not null,
    'parishes', private.route_parishes(p_route_id));
end;
$$;

create or replace function public.school_route_readiness(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(public.route_readiness(br.id) order by br.name)
                     from public.bus_routes br where br.school_id = p_school and br.active), '[]'::jsonb);
end;
$$;

-- R3: the admin marks a route as cross-parish (and is recorded as approving it).
create or replace function public.set_route_cross_parish(p_route_id uuid, p_cross_parish boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select school_id into v_school from public.bus_routes where id = p_route_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  update public.bus_routes
     set cross_parish = coalesce(p_cross_parish, false),
         cross_parish_approved_by = case when p_cross_parish then v_uid end,
         cross_parish_approved_at = case when p_cross_parish then now() end
   where id = p_route_id;
end;
$$;

-- R8 is enforced, not just shown: a trip cannot start on a route that is
-- not ready to drive.
create or replace function private.trip_needs_ready_route()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v text;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    select p.message into v from private.route_problems(new.route_id) p limit 1;
    if v is not null then perform private.fail('not_ready', v); end if;
  end if;
  return new;
end;
$$;
create trigger bus_trips_ready_route before insert or update of status on public.bus_trips
  for each row execute function private.trip_needs_ready_route();

-- =====================================================================
-- D1/D2. Timetable: no teacher, room or class in two places at once.
-- Teachers are memberships of one school; class_subjects already refuses
-- a teacher from another school (composite key since 0300).
-- =====================================================================
alter table public.timetable_slots
  add column class_id uuid,
  add column teacher_id uuid,
  add column period_range int4range generated always as (
    int4range((extract(hour from starts_at) * 60 + extract(minute from starts_at))::int,
              (extract(hour from ends_at) * 60 + extract(minute from ends_at))::int)) stored;

create or replace function private.timetable_slot_people()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select cs.class_id, cs.teacher_id into new.class_id, new.teacher_id
    from public.class_subjects cs where cs.id = new.class_subject_id;
  return new;
end;
$$;
create trigger timetable_slots_people before insert or update of class_subject_id on public.timetable_slots
  for each row execute function private.timetable_slot_people();
update public.timetable_slots set class_subject_id = class_subject_id;
alter table public.timetable_slots alter column class_id set not null;

create or replace function private.class_subject_teacher_changed()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.timetable_slots set teacher_id = new.teacher_id where class_subject_id = new.id;
  return null;
end;
$$;
create trigger class_subjects_teacher_changed after update of teacher_id on public.class_subjects
  for each row execute function private.class_subject_teacher_changed();

alter table public.timetable_slots
  add constraint timetable_no_teacher_clash exclude using gist
    (teacher_id with =, weekday with =, period_range with &&) where (teacher_id is not null),
  add constraint timetable_no_room_clash exclude using gist
    (school_id with =, (lower(room)) with =, weekday with =, period_range with &&) where (room is not null),
  add constraint timetable_no_class_clash exclude using gist
    (class_id with =, weekday with =, period_range with &&);

-- =====================================================================
-- D3. Attendance from the register only. Present and late both count as
-- present; late is also shown on its own. Excused days are left out of
-- the school days, as everywhere else in the app (home screens, report
-- summaries, Ministry totals).
-- [Owner to fill in: should excused absences count as school days?]
-- =====================================================================
create view public.attendance_summary with (security_invoker = true) as
  select m.student_id, r.school_id, t.id as term_id, t.name as term_name,
         (private_today.today between t.starts_on and t.ends_on) as current_term,
         count(*) filter (where m.status <> 'excused')::int as school_days,
         count(*) filter (where m.status in ('present', 'late'))::int as days_present,
         count(*) filter (where m.status = 'late')::int as days_late,
         count(*) filter (where m.status = 'absent')::int as days_absent,
         count(*) filter (where m.status = 'excused')::int as days_excused,
         round(100.0 * count(*) filter (where m.status in ('present', 'late'))
               / nullif(count(*) filter (where m.status <> 'excused'), 0), 1) as attendance_percent
    from public.attendance_marks m
    join public.attendance_registers r on r.id = m.register_id
    join public.terms t on t.school_id = r.school_id and r.register_date between t.starts_on and t.ends_on
    cross join (select (now() at time zone 'America/Jamaica')::date as today) private_today
   where r.register_date <= private_today.today
   group by m.student_id, r.school_id, t.id, t.name, t.starts_on, t.ends_on, private_today.today;
grant select on public.attendance_summary to authenticated;

-- =====================================================================
-- D4. Public holidays and calendar warnings
-- =====================================================================
-- GUESS list for 2026-27 so the warning works. NOT confirmed: the owner
-- must check every date (and the rule for a holiday that falls on a
-- Sunday) against the official list.
-- [Owner to fill in: confirm 2026-27 public holiday dates against the official Jamaican list]
create table public.public_holidays (
  holiday_on date primary key,
  name text not null check (char_length(name) between 3 and 60),
  confirmed boolean not null default false,
  note text check (note is null or char_length(note) <= 200)
);
alter table public.public_holidays enable row level security;
create policy public_holidays_read on public.public_holidays for select to authenticated using (true);
grant select on public.public_holidays to authenticated;
insert into public.public_holidays (holiday_on, name, note) values
  ('2026-10-19', 'National Heroes Day', 'GUESS: third Monday of October'),
  ('2026-12-25', 'Christmas Day', 'GUESS'),
  ('2026-12-26', 'Boxing Day', 'GUESS: falls on a Saturday; check the day it is kept'),
  ('2027-01-01', 'New Year''s Day', 'GUESS'),
  ('2027-02-10', 'Ash Wednesday', 'GUESS: depends on the date of Easter'),
  ('2027-03-26', 'Good Friday', 'GUESS: depends on the date of Easter'),
  ('2027-03-29', 'Easter Monday', 'GUESS: depends on the date of Easter'),
  ('2027-05-23', 'Labour Day', 'GUESS: falls on a Sunday; check the day it is kept'),
  ('2027-08-01', 'Emancipation Day', 'GUESS: falls on a Sunday; check the day it is kept'),
  ('2027-08-06', 'Independence Day', 'GUESS');

-- Events on a weekend, a public holiday or between terms, for the admin.
create or replace function public.calendar_warnings(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('event_id', e.id, 'title', e.title, 'date', e.d, 'warning', e.w) order by e.d)
      from (
        select ev.id, ev.title, d.d,
               case
                 when h.holiday_on is not null then format('''%s'' is on %s, %s (a public holiday).', ev.title, to_char(d.d, 'FMDay FMDD FMMonth YYYY'), h.name)
                 when extract(isodow from d.d) > 5 then format('''%s'' is on %s, a weekend.', ev.title, to_char(d.d, 'FMDay FMDD FMMonth YYYY'))
                 when not exists (select 1 from public.terms t where t.school_id = p_school and d.d between t.starts_on and t.ends_on)
                   then format('''%s'' is on %s, in the school holidays (between terms).', ev.title, to_char(d.d, 'FMDay FMDD FMMonth YYYY'))
               end as w
          from public.calendar_events ev
          cross join lateral (select (ev.starts_at at time zone 'America/Jamaica')::date as d) d
          left join public.public_holidays h on h.holiday_on = d.d
         where ev.school_id = p_school and ev.deleted_at is null
      ) e
     where e.w is not null), '[]'::jsonb);
end;
$$;

-- =====================================================================
-- D6. A mark is between 0 and the assessment's maximum, so its
-- percentage is always 0-100. (Release to families and its audit entry
-- are in migration 2400.)
-- =====================================================================
create or replace function private.mark_in_range()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_max numeric;
begin
  if new.score is not null then
    select max_score into v_max from public.assessments where id = new.assessment_id;
    if new.score < 0 or new.score > v_max then
      raise exception 'Scores must be between 0 and %.', v_max using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
create trigger marks_in_range before insert or update of score, assessment_id on public.marks
  for each row execute function private.mark_in_range();

-- =====================================================================
-- A6. One account per phone number; link codes; unlinking
-- =====================================================================
-- One guardian per phone: no two live accounts share a phone number.
create unique index profiles_phone_unique on public.profiles (phone) where phone is not null and deleted_at is null;

-- The school office issues a single-use code for one child. Only a hash
-- of the code is stored; the code itself is shown once.
-- [Owner to fill in: link code lifetime; guardian verification and unlinking rules, attorney input]
create or replace function public.create_guardian_invite(
  p_student_id uuid, p_relationship public.guardian_relationship, p_contact_phone text default null, p_contact_email text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student_id);
        v_alpha text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; v_bytes bytea := extensions.gen_random_bytes(10);
        v_code text := ''; v_id uuid; v_expires timestamptz := now() + interval '7 days'; -- GUESS lifetime
begin
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  if p_contact_phone is null and p_contact_email is null then
    perform private.fail('invalid_input', 'Add the parent''s phone number or email.');
  end if;
  perform private.hit_rate_limit('guardian_invite', v_uid::text, 100, interval '1 hour');
  for i in 0..9 loop v_code := v_code || substr(v_alpha, 1 + get_byte(v_bytes, i) % 31, 1); end loop;
  insert into public.guardian_invites (school_id, student_id, relationship, contact_email, contact_phone, code_hash, expires_at, created_by)
  values (v_school, p_student_id, p_relationship, p_contact_email, p_contact_phone,
          encode(extensions.digest(v_code, 'sha256'), 'hex'), v_expires, v_uid)
  returning id into v_id;
  return jsonb_build_object('invite_id', v_id, 'code', substr(v_code, 1, 5) || '-' || substr(v_code, 6, 5), 'expires_at', v_expires);
end;
$$;

-- A parent types the code. A wrong, used, expired or cancelled code
-- always gives the same answer, which never says whether a child exists.
-- Tries are limited per account (5 every 15 minutes, GUESS). Wrong codes
-- return an answer instead of an error, so the try is still counted.
create or replace function public.accept_guardian_invite(p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_inv public.guardian_invites; v_name text;
        v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform private.hit_rate_limit('guardian_link_code', v_uid::text, 5, interval '15 minutes');
  select * into v_inv from public.guardian_invites
   where code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')
     and accepted_at is null and revoked_at is null and expires_at > now()
   for update;
  if not found then
    return jsonb_build_object('linked', false,
      'message', 'That code did not work. Check it and try again, or ask the school office for a new code.');
  end if;
  if not exists (select 1 from public.memberships where user_id = v_uid and school_id = v_inv.school_id and role = 'parent' and deleted_at is null) then
    insert into public.memberships (user_id, school_id, role) values (v_uid, v_inv.school_id, 'parent');
  end if;
  if not exists (select 1 from public.guardian_links where student_id = v_inv.student_id and guardian_user_id = v_uid and deleted_at is null) then
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, verified_by)
    values (v_inv.school_id, v_inv.student_id, v_uid, v_inv.relationship, now(), v_inv.created_by);
  end if;
  update public.guardian_invites set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;
  select coalesce(preferred_name, first_name) into v_name from public.students where id = v_inv.student_id;
  return jsonb_build_object('linked', true, 'student_id', v_inv.student_id, 'first_name', v_name);
end;
$$;

-- The admin unlinks a parent from a child, with a reason that is logged.
create or replace function public.unlink_guardian(p_link_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_l public.guardian_links; v_reason text;
begin
  perform private.require_signed_in();
  select * into v_l from public.guardian_links where id = p_link_id and deleted_at is null for update;
  if not found or not rls.is_admin(v_l.school_id) then perform private.fail('not_allowed'); end if;
  v_reason := private.clean_text(p_reason, 'Reason', 3, 300);
  -- The audit trigger logs the change with this reason as its note.
  perform set_config('app.change_reason', 'Unlinked: ' || v_reason, true);
  update public.guardian_links set deleted_at = now() where id = p_link_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

-- =====================================================================
-- F1. Fees: due dates, sequential receipts, balances
-- =====================================================================
alter table public.fee_items add column due_on date;

-- Every payment gets the next number in its school's sequence. If the
-- office leaves the receipt number blank, the receipt is that number
-- with the school's code, for example DHS-000001.
alter table public.payments add column receipt_seq integer;
create or replace function private.number_receipt()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_code text;
begin
  perform pg_advisory_xact_lock(hashtextextended('receipt:' || new.school_id::text, 0));
  select coalesce(max(receipt_seq), 0) + 1 into new.receipt_seq from public.payments where school_id = new.school_id;
  if new.receipt_number is null or btrim(new.receipt_number) = '' then
    select short_code into v_code from public.schools where id = new.school_id;
    new.receipt_number := v_code || '-' || lpad(new.receipt_seq::text, 6, '0');
  end if;
  return new;
end;
$$;
create trigger payments_number_receipt before insert on public.payments
  for each row execute function private.number_receipt();
update public.payments p set receipt_seq = n.seq
  from (select id, row_number() over (partition by school_id order by recorded_at, id) as seq from public.payments) n
 where n.id = p.id;
alter table public.payments alter column receipt_seq set not null,
  add constraint payments_receipt_seq unique (school_id, receipt_seq);

-- Card or online payments are not taken in the app. [Owner to fill in: payment provider]
create or replace function public.record_payment(
  p_student_id uuid, p_amount_jmd numeric, p_method public.payment_method, p_receipt_number text, p_received_on date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student_id);
        v_id uuid; v_receipt text := nullif(upper(btrim(coalesce(p_receipt_number, ''))), '');
begin
  if not private.can_handle_fees(v_school) then perform private.fail('not_allowed'); end if;
  if p_method = 'online' then
    perform private.fail('feature_off', 'Online payments are switched off. Record cash, bank transfer, cheque or card at the office.');
  end if;
  if p_amount_jmd is null or p_amount_jmd <= 0 or p_amount_jmd > 1000000 then
    perform private.fail('invalid_input', 'Enter an amount between J$1 and J$1,000,000.');
  end if;
  if v_receipt is not null and v_receipt !~ '^[A-Z0-9-]{3,30}$' then
    perform private.fail('invalid_input', 'Receipt number: 3 to 30 letters, numbers or dashes, or leave it blank to number it in order.');
  end if;
  if p_received_on is null or p_received_on > private.today_jm() or p_received_on < private.today_jm() - 365 then
    perform private.fail('invalid_input', 'Choose the day it was paid (not in the future, within the last year).');
  end if;
  perform private.hit_rate_limit('payment', v_uid::text, 300, interval '1 hour');
  begin
    insert into public.payments (school_id, student_id, amount_jmd, method, receipt_number, received_on, recorded_by)
    values (v_school, p_student_id, round(p_amount_jmd, 2), p_method, v_receipt, p_received_on, v_uid)
    returning id, receipt_number into v_id, v_receipt;
  exception when unique_violation then
    perform private.fail('conflict', 'That receipt number is already used.');
  end;
  perform private.notify_guardians(p_student_id, 'payment_recorded', 'Payment recorded',
    'J$' || to_char(round(p_amount_jmd, 2), 'FM999,999,990.00') || ', receipt ' || v_receipt || '.', '/fees');
  return v_id;
end;
$$;

-- A new fee item keeps its due date on the item too (who it applies to:
-- every pupil, or one grade).
create or replace function public.create_fee_item(
  p_school uuid, p_name text, p_amount_jmd numeric, p_grade_level smallint default null, p_due_on date default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_year uuid; v_id uuid; v_count int;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_amount_jmd is null or p_amount_jmd <= 0 or p_amount_jmd > 1000000 then
    perform private.fail('invalid_input', 'Enter an amount between J$1 and J$1,000,000.');
  end if;
  if p_grade_level is not null and p_grade_level not between 1 and 13 then
    perform private.fail('invalid_input', 'Choose a grade from 1 to 13.');
  end if;
  if p_due_on is not null and (p_due_on < private.today_jm() - 30 or p_due_on > private.today_jm() + 400) then
    perform private.fail('invalid_input', 'Choose a due date within the next year.');
  end if;
  v_year := private.current_year(p_school);
  if v_year is null then perform private.fail('invalid_input', 'Set up the current school year first.'); end if;
  perform private.hit_rate_limit('fee_item', p_school::text, 20, interval '1 hour');

  insert into public.fee_items (school_id, academic_year_id, name, amount_jmd, grade_level, due_on)
  values (p_school, v_year, private.clean_text(p_name, 'Name', 1, 80), round(p_amount_jmd, 2), p_grade_level, p_due_on)
  returning id into v_id;

  insert into public.fee_charges (school_id, student_id, fee_item_id, amount_jmd, due_on, created_by)
  select p_school, s.id, v_id, round(p_amount_jmd, 2), p_due_on, v_uid
    from public.students s left join public.classes c on c.id = s.class_id
   where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
     and (p_grade_level is null or c.grade_level = p_grade_level);
  get diagnostics v_count = row_count;
  return jsonb_build_object('fee_item_id', v_id, 'charged', v_count);
end;
$$;

-- Balance = fees due - payments, per child. Read rules apply: parents
-- see only their own children; the admin and fees clerk their school.
create view public.fee_balances with (security_invoker = true) as
  select s.id as student_id, s.school_id,
         coalesce(c.charged, 0)::numeric(12,2) as charged_jmd,
         coalesce(p.paid, 0)::numeric(12,2) as paid_jmd,
         (coalesce(c.charged, 0) - coalesce(p.paid, 0))::numeric(12,2) as balance_jmd,
         c.next_due_on
    from public.students s
    left join (select fc.student_id, sum(fc.amount_jmd) as charged,
                      min(fc.due_on) filter (where fc.due_on >= (now() at time zone 'America/Jamaica')::date) as next_due_on
                 from public.fee_charges fc where fc.voided_at is null group by fc.student_id) c on c.student_id = s.id
    left join (select pm.student_id, sum(pm.amount_jmd) as paid
                 from public.payments pm where pm.voided_at is null group by pm.student_id) p on p.student_id = s.id
   where s.deleted_at is null
     and (rls.is_guardian_of(s.id) or rls.is_admin(s.school_id) or rls.has_cap(s.school_id, 'fees_clerk'));
grant select on public.fee_balances to authenticated;

-- =====================================================================
-- Who may run what
-- =====================================================================
revoke all on function
  private.default_grades(public.school_type), private.school_grade_defaults(), private.is_primary(uuid),
  private.student_login_problem(uuid, uuid), private.no_primary_student_login(), private.recheck_student_logins(),
  private.class_grade_in_range(), private.point(numeric, numeric), private.parish_at(numeric, numeric),
  private.parish_name(public.parish), private.distance_m(numeric, numeric, numeric, numeric), private.words_distance(float8),
  private.stop_parish(), private.minutes_of(time), private.route_driver_rules(), private.route_times_changed(),
  private.route_parishes(uuid), private.route_problems(uuid), private.trip_needs_ready_route(),
  private.timetable_slot_people(), private.class_subject_teacher_changed(), private.mark_in_range(),
  private.number_receipt()
  from public, anon, authenticated;
revoke all on private.directory_problems from public, anon, authenticated;

revoke all on function rls.guardian_at_school(uuid) from public, anon;
grant execute on function rls.guardian_at_school(uuid) to authenticated;

revoke all on function
  public.add_class(uuid, text, int), public.my_school_pins(), public.set_school_pin(uuid, numeric, numeric, text),
  public.school_setup_problems(uuid), public.route_readiness(uuid), public.school_route_readiness(uuid),
  public.set_route_cross_parish(uuid, boolean), public.calendar_warnings(uuid),
  public.create_guardian_invite(uuid, public.guardian_relationship, text, text), public.accept_guardian_invite(text),
  public.unlink_guardian(uuid, text),
  public.record_payment(uuid, numeric, public.payment_method, text, date)
  from public, anon;
grant execute on function
  public.add_class(uuid, text, int), public.my_school_pins(), public.set_school_pin(uuid, numeric, numeric, text),
  public.school_setup_problems(uuid), public.route_readiness(uuid), public.school_route_readiness(uuid),
  public.set_route_cross_parish(uuid, boolean), public.calendar_warnings(uuid),
  public.create_guardian_invite(uuid, public.guardian_relationship, text, text), public.accept_guardian_invite(text),
  public.unlink_guardian(uuid, text),
  public.record_payment(uuid, numeric, public.payment_method, text, date)
  to authenticated;
