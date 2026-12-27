-- ScholarHelm JA - Checkpoint 4 of the owner's final locked design prompt
-- (Sunday 27 December 2026): "There is no Bus Driver app and no Bus Driver
-- role. Buses will carry hardware GPS trackers (supplied by government/
-- schools) that send live coordinates to the app."
--
-- The driver role was already switched off on the server (step 4,
-- 20261216000100_step4_hidden_roles.sql). This migration removes it:
--   1. Every driver membership is ended (soft-deleted, so the history rows
--      that point at it, such as old trips and the audit log, stay whole),
--      and the database refuses any new driver membership.
--   2. The driver's functions are dropped: trips, roster, check-ons,
--      stop visits, delay reports, the driver's position push, the driver
--      Home and Bus SOS (only a driver could raise one).
--   3. The route-driver table is dropped. Route readiness rule R5 no
--      longer asks for a driver: it asks for a GPS tracker on the route's
--      bus (the tracker table comes in the next migration, so R5 is
--      rewritten there).
--   4. The driver access helpers answer "no" for everyone, so every read
--      rule that mentioned them keeps working unchanged.
-- Old trips, check-on events, stop visits and SOS rows stay as history and
-- can no longer be added to. The member_role type keeps its 'driver' value
-- (Postgres cannot drop an enum value without rebuilding every table that
-- uses the type); a check constraint stops it being used.

-- 1. Driver memberships end, and no new ones.
update public.memberships
   set active = false, deleted_at = coalesce(deleted_at, now())
 where role = 'driver';
alter table public.memberships
  add constraint memberships_no_driver check (role <> 'driver' or deleted_at is not null);
update private.role_switches
   set enabled = false, changed_at = now(),
       note = 'Removed by the owner (Checkpoint 4, 27 December 2026): hardware GPS trackers replace the driver role.'
 where role = 'driver';

-- 2. The driver's functions.
drop function public.driver_roster(uuid);
drop function private.driver_roster_unlogged(uuid);
drop function public.start_trip(uuid, uuid);
drop function public.push_bus_position(uuid, numeric, numeric, numeric, numeric);
drop function public.mark_stop_reached(uuid, uuid, timestamptz, uuid);
drop function public.record_rider_event(uuid, uuid, public.rider_event_kind, timestamptz, uuid);
drop function public.report_delay(uuid, integer, text);
drop function public.end_trip(uuid);
drop function private.require_active_trip(uuid);
drop function public.raise_sos(uuid, numeric, numeric, text, uuid);
drop function public.resolve_sos(uuid, boolean, text);
drop function public.home_driver(uuid);
drop function private.home_driver_unlogged(uuid);
drop function public.driver_on_route();
-- Bus SOS had its own request limit; it goes with the function.
delete from private.rate_limit_rules where fn = 'raise_sos';

-- Trusted devices ("the code only on the first sign-in on a new device",
-- owner, 15 December 2026) are for everyone, not a driver feature. Step 4
-- put the driver switch in front of their three functions because they
-- began as the drivers' remembered phones, which switched trusted devices
-- off for everyone. With the driver role gone, the switch comes out of them.
do $$
declare f regprocedure; v_def text; v_new text;
begin
  foreach f in array array['public.remember_this_phone(text)'::regprocedure, 'public.use_remembered_phone(text)'::regprocedure,
                           'private.remember_this_phone_checked(text)'::regprocedure] loop
    v_def := pg_get_functiondef(f);
    v_new := replace(v_def, E'  perform private.require_role_enabled(''driver'');\n', '');
    if v_new = v_def then raise exception 'ck4: % has changed shape', f; end if;
    execute v_new;
  end loop;
end;
$$;

-- 4. The access helpers: nobody drives a trip, a route or a bus any more.
create or replace function rls.drives_trip(p_trip uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select false $$;
create or replace function rls.drives_route(p_route uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select false $$;
create or replace function rls.drives_bus(p_bus uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select false $$;

-- 3. The route-driver table and its rules.
drop trigger bus_routes_times_changed on public.bus_routes;
drop function private.route_times_changed();
drop table public.route_drivers;
drop function private.route_driver_rules();

-- Route readiness: for the school admin only (it was also for the driver).
create or replace function public.route_readiness(p_route_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare r public.bus_routes; v jsonb;
begin
  perform private.require_signed_in();
  select * into r from public.bus_routes where id = p_route_id;
  if not found or not rls.is_admin(r.school_id) then perform private.fail('not_allowed'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('rule', p.rule, 'message', p.message)), '[]'::jsonb) into v
    from private.route_problems(p_route_id) p;
  return jsonb_build_object(
    'route_id', r.id, 'name', r.name, 'ready', jsonb_array_length(v) = 0,
    'status', case when jsonb_array_length(v) = 0 then 'Ready to drive' else v -> 0 ->> 'message' end,
    'problems', v, 'cross_parish', r.cross_parish and r.cross_parish_approved_by is not null,
    'parishes', private.route_parishes(p_route_id));
end;
$$;
