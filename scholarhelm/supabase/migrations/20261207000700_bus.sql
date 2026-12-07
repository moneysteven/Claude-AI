-- ScholarHelm JA - migration 0700: buses, routes, stops, riders, trips,
-- check-on and check-off events, live bus position and SOS alerts.
-- Only the bus's position is stored (from the driver's phone while a
-- trip is active), never a child's location. Drivers get a minimal
-- roster view in Stage 3: first name, stop, emergency parent contact.

create table public.buses (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  name text not null check (char_length(name) between 1 and 40),
  plate_number text check (plate_number is null or plate_number ~ '^[A-Z0-9 -]{2,12}$'),
  capacity smallint check (capacity between 1 and 120),
  active boolean not null default true,
  unique (school_id, id)
);

create table public.bus_routes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  bus_id uuid not null,
  name text not null check (char_length(name) between 1 and 60),
  direction public.route_direction not null,
  active boolean not null default true,
  unique (school_id, id),
  foreign key (school_id, bus_id) references public.buses(school_id, id)
);

-- Stop coordinates are limited to a box around Jamaica.
create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  route_id uuid not null,
  seq smallint not null check (seq between 1 and 200),
  name text not null check (char_length(name) between 1 and 80),
  lat numeric(9,6) not null check (lat between 17.0 and 19.0),
  lng numeric(9,6) not null check (lng between -79.0 and -75.5),
  planned_time time,
  unique (school_id, id),
  unique (route_id, seq),
  foreign key (school_id, route_id) references public.bus_routes(school_id, id) on delete cascade
);

create table public.route_drivers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  route_id uuid not null,
  driver_membership_id uuid not null,
  starts_on date not null default current_date,
  ends_on date,
  foreign key (school_id, route_id) references public.bus_routes(school_id, id),
  foreign key (school_id, driver_membership_id) references public.memberships(school_id, id),
  check (ends_on is null or ends_on >= starts_on)
);

create table public.route_riders (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  route_id uuid not null,
  student_id uuid not null,
  stop_id uuid not null,
  unique (route_id, student_id),
  foreign key (school_id, route_id) references public.bus_routes(school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  foreign key (school_id, stop_id) references public.route_stops(school_id, id)
);

create table public.bus_trips (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  route_id uuid not null,
  driver_membership_id uuid not null,
  service_date date not null,
  status public.trip_status not null default 'scheduled',
  started_at timestamptz,
  ended_at timestamptz,
  delay_minutes smallint check (delay_minutes between 1 and 240),
  delay_reason text check (delay_reason is null or char_length(delay_reason) <= 200),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (route_id, service_date),
  foreign key (school_id, route_id) references public.bus_routes(school_id, id),
  foreign key (school_id, driver_membership_id) references public.memberships(school_id, id),
  check (status <> 'active' or started_at is not null),
  check (status <> 'completed' or ended_at is not null),
  check (ended_at is null or ended_at >= started_at)
);
create trigger bus_trips_updated_at before update on public.bus_trips
  for each row execute function private.set_updated_at();
create trigger bus_trips_version before update on public.bus_trips
  for each row execute function private.bump_version();

-- client_event_id makes offline replays safe: the same tap sent twice
-- is stored once.
create table public.trip_stop_visits (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  trip_id uuid not null,
  stop_id uuid not null,
  reached_at timestamptz not null,
  client_event_id uuid not null unique,
  foreign key (school_id, trip_id) references public.bus_trips(school_id, id),
  foreign key (school_id, stop_id) references public.route_stops(school_id, id)
);

create table public.trip_rider_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  trip_id uuid not null,
  student_id uuid not null,
  event public.rider_event_kind not null,
  recorded_at timestamptz not null,
  recorded_by uuid not null references public.profiles(id),
  client_event_id uuid not null unique,
  foreign key (school_id, trip_id) references public.bus_trips(school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index trip_rider_events_trip on public.trip_rider_events (trip_id, student_id);

-- Latest bus position only (one row per active trip). Removed when
-- the trip ends; history is not kept.
create table public.bus_positions (
  trip_id uuid primary key,
  school_id uuid not null,
  lat numeric(9,6) not null check (lat between 17.0 and 19.0),
  lng numeric(9,6) not null check (lng between -79.0 and -75.5),
  accuracy_m numeric(7,1) check (accuracy_m >= 0),
  heading_deg numeric(5,1) check (heading_deg >= 0 and heading_deg < 360),
  recorded_at timestamptz not null,
  foreign key (school_id, trip_id) references public.bus_trips(school_id, id) on delete cascade
);

create table public.sos_alerts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  trip_id uuid not null,
  raised_by uuid not null references public.profiles(id),
  raised_at timestamptz not null default now(),
  lat numeric(9,6) check (lat between 17.0 and 19.0),
  lng numeric(9,6) check (lng between -79.0 and -75.5),
  note text check (note is null or char_length(note) <= 300),
  acknowledged_at timestamptz,
  acknowledged_by uuid references public.profiles(id),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500),
  client_event_id uuid not null unique,
  foreign key (school_id, trip_id) references public.bus_trips(school_id, id)
);
