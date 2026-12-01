-- Integration fixes after the screens build.
-- reset_staff_pin follows the project pattern: the privileged body lives in the private "app"
-- schema (not exposed by the API) and public.reset_staff_pin is a thin SECURITY INVOKER wrapper.
-- Behaviour is unchanged (owner only, audited); this clears advisor lint 0029.

alter function public.reset_staff_pin(uuid) set schema app;

create or replace function public.reset_staff_pin(p_staff_id uuid)
returns boolean
language sql volatile security invoker set search_path = '' as $$
  select app.reset_staff_pin(p_staff_id)
$$;

comment on function public.reset_staff_pin(uuid) is
  'Settings > Staff: owner-only counter PIN reset (deletes the bcrypt row, audited). The person sets a new PIN at the counter.';

revoke execute on function app.reset_staff_pin(uuid) from public, anon;
grant execute on function app.reset_staff_pin(uuid) to authenticated;
revoke execute on function public.reset_staff_pin(uuid) from public, anon;
grant execute on function public.reset_staff_pin(uuid) to authenticated;
