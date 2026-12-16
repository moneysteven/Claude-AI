-- ScholarHelm JA - step 4 (16 December 2026): the hidden roles are
-- switched off on the server, not only hidden in the screens.
--
-- The owner keeps four visible roles: parent, student, teacher and school
-- admin. The driver and Ministry roles were only hidden in the app, so an
-- existing driver or Ministry account could still sign in and call their
-- functions. Now:
--   1. private.role_switches holds one switch per hidden role (off).
--   2. rls.role_enabled(role) reads it; rls.role_verified() (used by every
--      role check: has_role, my_membership, drives_trip, drives_route) is
--      false for a switched-off role, so its rows and functions give
--      nothing.
--   3. Every driver function and every Ministry function refuses first
--      with `feature_off` while the role is off.
--   4. my_context leaves switched-off memberships out, so the app never
--      offers those screens.
-- The data stays. There is no "gate security" role in the database, so
-- nothing is needed for it. The bus stays a map for families.
-- To switch a role on again (only on the owner's word):
--   update private.role_switches set enabled = true where role = 'driver';

create table private.role_switches (
  role public.member_role primary key,
  enabled boolean not null,
  note text,
  changed_at timestamptz not null default now()
);
alter table private.role_switches enable row level security;
insert into private.role_switches (role, enabled, note) values
  ('driver', false, 'Hidden by the owner: the bus is a map only until GPS trackers are fitted.'),
  ('ministry_viewer', false, 'Hidden by the owner: no Ministry access in this release.');

-- True unless the role has been switched off.
create or replace function rls.role_enabled(p_role public.member_role)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select s.enabled from private.role_switches s where s.role = p_role), true) $$;
revoke all on function rls.role_enabled(public.member_role) from public, anon;
grant execute on function rls.role_enabled(public.member_role) to authenticated, service_role;

create or replace function private.require_role_enabled(p_role public.member_role)
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not rls.role_enabled(p_role) then
    perform private.fail('feature_off', 'This part of the app is switched off.');
  end if;
end;
$$;
revoke all on function private.require_role_enabled(public.member_role) from public, anon, authenticated;

-- Every role check: a switched-off role is never verified.
create or replace function rls.role_verified(p_role public.member_role)
returns boolean language sql stable set search_path = ''
as $$
  select rls.role_enabled(p_role) and case
    when p_role in ('school_admin', 'teacher', 'driver', 'ministry_viewer') then rls.aal2()
    else true end
$$;

create or replace function rls.ministry_sees_school(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.role_enabled('ministry_viewer') and rls.aal2() and exists (
    select 1 from public.memberships m
      join public.ministry_scopes ms on ms.membership_id = m.id
      join public.schools s on s.id = p_school and s.deleted_at is null
     where m.user_id = auth.uid() and m.role = 'ministry_viewer' and m.active and m.deleted_at is null
       and (ms.scope_level = 'national'
            or (ms.scope_level = 'region' and ms.region = s.region)
            or (ms.scope_level = 'parish' and ms.parish = s.parish))
  )
$$;

create or replace function private.require_ministry()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  perform private.require_role_enabled('ministry_viewer');
  perform private.require_mfa();
  if not exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'ministry_viewer'
                   and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
end;
$$;

-- Each driver and Ministry function (PL/pgSQL) refuses first. The check
-- is added straight after the function's first BEGIN; the migration
-- stops if any function does not have the expected shape.
do $$
declare
  f record; v_def text; v_new text; v_role text;
begin
  for f in
    select p.oid, n.nspname, p.proname,
           case when p.proname ~ '^ministry_' then 'ministry_viewer' else 'driver' end as role
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where (n.nspname = 'public' and p.proname in ('start_trip', 'end_trip', 'mark_stop_reached', 'record_rider_event',
                                                   'raise_sos', 'push_bus_position', 'home_driver', 'driver_roster',
                                                   'remember_this_phone', 'use_remembered_phone',
                                                   'ministry_attendance', 'ministry_enrolment', 'ministry_schools'))
        or (n.nspname = 'private' and p.proname in ('driver_roster_unlogged', 'ministry_attendance_unlogged',
                                                    'ministry_enrolment_unlogged', 'ministry_schools_unlogged',
                                                    'remember_this_phone_checked'))
  loop
    v_def := pg_get_functiondef(f.oid);
    if v_def !~ 'LANGUAGE plpgsql' then
      raise exception 'step 4 hidden roles: % is not PL/pgSQL', f.proname;
    end if;
    v_new := regexp_replace(v_def, '\mbegin\M',
                            format(E'begin\n  perform private.require_role_enabled(%L);', f.role), 'i');
    if v_new = v_def then
      raise exception 'step 4 hidden roles: no BEGIN found in %', f.proname;
    end if;
    execute v_new;
  end loop;
end;
$$;

-- my_context: switched-off memberships are left out, so the app never
-- offers their screens.
do $$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('public.my_context()'::regprocedure);
  v_new := replace(v_def, 'where m.user_id = v_uid and m.active and m.deleted_at is null',
                          'where m.user_id = v_uid and m.active and m.deleted_at is null and rls.role_enabled(m.role)');
  if v_new = v_def then raise exception 'step 4 hidden roles: my_context has changed shape'; end if;
  execute v_new;
end;
$$;
