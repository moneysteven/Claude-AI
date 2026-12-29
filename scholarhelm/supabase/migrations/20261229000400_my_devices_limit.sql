-- ScholarHelm JA - "Devices signed in" lists at most the 50 most recent devices (29 December 2026).
-- The list had no limit: every sign-in that was never signed out stayed on it, so an account used
-- often (the demo parent had 328) got a very long page. This device first, then the most recently
-- used. "Sign out of all devices" still signs out every one of them.
create or replace function public.my_devices()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', d.id,
             'user_agent', left(d.user_agent, 300),
             'signed_in_at', d.created_at,
             'last_used_at', d.last_used,
             'this_device', d.this_device,
             'unlock', exists (select 1 from private.trusted_phones p where p.session_id = d.id and p.kind = 'unlock'
                                 and p.revoked_at is null and p.wrapping_key is not null))
           order by d.this_device desc, d.last_used desc)
      from (select s.id, s.user_agent, s.created_at, s.id = rls.session_id() as this_device,
                   greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz) as last_used
              from auth.sessions s where s.user_id = v_uid
             order by (s.id = rls.session_id()) desc, greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz) desc
             limit 50) d), '[]'::jsonb);
end;
$$;
