-- Stage 4 of the owner's master prompt (Saturday 26 December 2026):
-- "PARISH, SCHOOL AND THE REAL JAMAICA MAP".
--
-- 1. The school picker goes parish -> Primary or High school -> school.
--    school_directory now says each school's level ('primary' for primary,
--    infant, prep, primary & junior high and all-age; 'high' for high and
--    secondary; 'other' when the level is not recorded) and whether the
--    school has a pin (has_pin), so a school with no pin is listed as
--    "Location not confirmed". It still returns only schools in the parish
--    asked for (Kingston and St. Andrew stay separate, as in the data).
-- 2. A pin can be marked approximate (school_locations.is_approx); the map
--    then says "Approximate location". A pin the admin places on the map
--    is exact.
-- 3. my_school_places: the schools the signed-in person belongs to, each
--    with its pin or none. Parents: only their children's schools (one or
--    two); students, staff and drivers: only their own school. A school
--    with no pin comes back with no position; nothing is guessed.
--    my_school_pins stays as it was.

alter table public.school_locations add column if not exists is_approx boolean not null default false;
comment on column public.school_locations.is_approx is
  'Stage 4: the pin is near the school, not on its gate. The map says "Approximate location".';

create or replace function public.school_directory(p_parish public.parish)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'short_code', s.short_code, 'school_type', s.school_type,
                                               'primary', s.school_type in ('primary', 'infant', 'prep'), 'is_demo', s.is_demo,
                                               'level', case when s.school_type in ('primary', 'infant', 'prep', 'primary_junior_high', 'all_age') then 'primary'
                                                             when s.school_type in ('high', 'secondary') then 'high' else 'other' end,
                                               'has_pin', exists (select 1 from public.school_locations l where l.school_id = s.id))
                            order by s.name), '[]'::jsonb)
    from public.schools s where s.parish = p_parish and s.deleted_at is null
$$;
revoke all on function public.school_directory(public.parish) from public, anon, authenticated;
grant execute on function public.school_directory(public.parish) to service_role;

-- The admin places the pin on the map: an exact pin. (public.set_school_pin
-- asks for a fresh sign-in, then calls this; step 3, 15 December 2026.)
create or replace function private.set_school_pin_checked(p_school uuid, p_lat numeric, p_lng numeric, p_label text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_lat is null or p_lng is null or p_lat not between 17.0 and 19.0 or p_lng not between -79.0 and -75.5 then
    perform private.fail('invalid_input', 'The pin must be in Jamaica.');
  end if;
  insert into public.school_locations (school_id, lat, lng, label, updated_by, is_approx)
  values (p_school, round(p_lat, 6), round(p_lng, 6), nullif(btrim(coalesce(p_label, '')), ''), v_uid, false)
  on conflict (school_id) do update set lat = excluded.lat, lng = excluded.lng, label = excluded.label, updated_by = v_uid, is_approx = false;
end;
$$;

create or replace function public.my_school_places()
returns table (school_id uuid, school_name text, parish public.parish, lat numeric, lng numeric, label text, is_demo_pin boolean, is_approx boolean)
language sql stable security invoker set search_path = ''
as $$
  select s.id, s.name, s.parish, l.lat, l.lng, l.label, coalesce(l.is_demo_pin, false), coalesce(l.is_approx, false)
    from public.schools s left join public.school_locations l on l.school_id = s.id
   where s.deleted_at is null
     and (rls.has_role(s.id, '{student,teacher,school_admin,driver}') or rls.guardian_at_school(s.id))
   order by s.name
$$;
revoke all on function public.my_school_places() from public, anon;
grant execute on function public.my_school_places() to authenticated;
