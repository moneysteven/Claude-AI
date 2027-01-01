-- Stage 1, Checkpoint 2, item 2 (Friday 1 January 2027): the school picker can be searched by
-- school name from its first step, before a parish or Primary/High is chosen.
--
-- The directory (school names, codes, parish, level) is public reference information, served to
-- people who are not signed in by the `set-up` Edge Function, exactly like public.school_directory.
-- So this function is NOT callable from the browser: only the server (service_role) may run it,
-- and it returns at most 20 schools for a search of 2 to 60 characters.
create or replace function public.school_search(p_q text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with q as (select btrim(coalesce(p_q, '')) as v)
  select coalesce((
    select jsonb_agg(x.j order by x.starts desc, x.name)
      from (
        select s.name,
               (lower(s.name) like lower(replace(replace(replace(q.v, '\', '\\'), '%', '\%'), '_', '\_')) || '%') as starts,
               jsonb_build_object('name', s.name, 'short_code', s.short_code, 'school_type', s.school_type,
                                  'primary', s.school_type in ('primary', 'infant', 'prep'), 'is_demo', s.is_demo,
                                  'parish', s.parish,
                                  'level', case when s.school_type in ('primary', 'infant', 'prep', 'primary_junior_high', 'all_age') then 'primary'
                                                when s.school_type in ('high', 'secondary') then 'high' else 'other' end,
                                  'has_pin', exists (select 1 from public.school_locations l where l.school_id = s.id)) as j
          from public.schools s, q
         where s.deleted_at is null
           and char_length(q.v) between 2 and 60
           and s.name ilike '%' || replace(replace(replace(q.v, '\', '\\'), '%', '\%'), '_', '\_') || '%'
         order by (lower(s.name) like lower(q.v) || '%') desc, s.name
         limit 20
      ) x), '[]'::jsonb)
$$;
revoke all on function public.school_search(text) from public, anon, authenticated;
grant execute on function public.school_search(text) to service_role;
