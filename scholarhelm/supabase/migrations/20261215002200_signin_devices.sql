-- ScholarHelm JA - sign-in v2, step C: Devices signed in, and the
-- lost-phone sign-out.
--
-- A "device" is one Supabase sign-in (auth.sessions): it lasts until the
-- person signs out there. Signing a device out deletes that sign-in on
-- the server, which deletes its refresh tokens at once (the refresh
-- token no longer works; the short access token runs out within 15
-- minutes), forgets the device's trusted-device record (so the next
-- sign-in there needs the authenticator code) and deletes its unlock key
-- (so what is saved on the phone can never be opened again).
--
-- Everything runs here, in SECURITY DEFINER functions: the service key
-- never leaves the server. No internet address or place is shown.

-- The trusted device and unlock key that belong to one sign-in.
create or replace function private.forget_device_of_session(p_session uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update private.trusted_phones set revoked_at = now()
   where kind = 'remembered' and revoked_at is null
     and id in (select phone_id from private.trusted_sessions where session_id = p_session);
  update private.trusted_phones set revoked_at = coalesce(revoked_at, now()), wrapping_key = null, pin_hash = null, challenge = null
   where session_id = p_session and kind in ('pin', 'unlock');
end;
$$;
revoke all on function private.forget_device_of_session(uuid) from public, anon, authenticated;

-- The person's devices, newest use first. No internet address.
create or replace function public.my_devices()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', s.id,
             'user_agent', left(s.user_agent, 300),
             'signed_in_at', s.created_at,
             'last_used_at', greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz),
             'this_device', s.id = rls.session_id(),
             'unlock', exists (select 1 from private.trusted_phones p where p.session_id = s.id and p.kind = 'unlock'
                                 and p.revoked_at is null and p.wrapping_key is not null))
           order by (s.id = rls.session_id()) desc, greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz) desc)
      from auth.sessions s where s.user_id = v_uid), '[]'::jsonb);
end;
$$;

-- Sign out one device (one of the person's own sign-ins).
create or replace function public.sign_out_device(p_session uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if p_session is null or not exists (select 1 from auth.sessions where id = p_session and user_id = v_uid) then
    perform private.fail('not_found');
  end if;
  perform private.forget_device_of_session(p_session);
  delete from auth.sessions where id = p_session and user_id = v_uid;
  perform private.audit('sign_out', null, 'auth.sessions', p_session::text, null, null, 'Signed out one device');
end;
$$;

-- The older name does the same.
create or replace function public.end_my_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$ begin perform public.sign_out_device(p_session_id); end; $$;

-- The older list keeps working but no longer gives the internet address.
create or replace function public.list_my_sessions()
returns table (session_id uuid, signed_in_at timestamptz, last_active_at timestamptz,
               device text, ip text, mfa boolean, is_this_device boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  return query
    select s.id, s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at),
           left(s.user_agent, 200), null::text, s.aal::text = 'aal2',
           s.id::text = (auth.jwt() ->> 'session_id')
      from auth.sessions s
     where s.user_id = v_uid
     order by 3 desc;
end;
$$;

-- Sign out of all devices: every sign-in, every trusted device, every
-- unlock key and PIN (the sign-in triggers delete the keys too).
create or replace function public.sign_out_everywhere()
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); n int;
begin
  update private.trusted_phones set revoked_at = coalesce(revoked_at, now()), wrapping_key = null, pin_hash = null, challenge = null
   where user_id = v_uid and (revoked_at is null or wrapping_key is not null);
  delete from private.trusted_sessions where user_id = v_uid;
  delete from auth.sessions where user_id = v_uid;
  get diagnostics n = row_count;
  perform private.audit('sign_out', null, 'auth.sessions', null, null, null, format('Signed out of all devices (%s sign-ins)', n));
  return n;
end;
$$;

-- An admin signs a staff member of their own school out of all devices
-- (a lost or stolen phone). p_membership is the staff row the admin sees
-- in People (people_directory gives it). Families and other schools are
-- refused.
create or replace function public.admin_sign_out_staff(p_membership uuid)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_m public.memberships; n int;
begin
  select * into v_m from public.memberships m where m.id = p_membership and m.deleted_at is null;
  if not found or not rls.has_role(v_m.school_id, array['school_admin']::public.member_role[]) then
    perform private.fail('not_allowed', 'Only this school''s admin can do that.');
  end if;
  if v_m.role not in ('school_admin', 'teacher', 'driver') then
    perform private.fail('not_allowed', 'You can sign out only staff of your own school.');
  end if;
  perform private.hit_rate_limit('admin_sign_out_staff', v_uid::text, 30, interval '1 hour');
  update private.trusted_phones set revoked_at = coalesce(revoked_at, now()), wrapping_key = null, pin_hash = null, challenge = null
   where user_id = v_m.user_id and (revoked_at is null or wrapping_key is not null);
  delete from private.trusted_sessions where user_id = v_m.user_id;
  delete from auth.sessions where user_id = v_m.user_id;
  get diagnostics n = row_count;
  perform private.audit('sign_out', v_m.school_id, 'auth.sessions', v_m.id::text, null, null,
                        format('Admin signed a staff member out of all devices (%s sign-ins)', n));
  return n;
end;
$$;

revoke all on function public.my_devices(), public.sign_out_device(uuid), public.end_my_session(uuid), public.list_my_sessions(),
  public.sign_out_everywhere(), public.admin_sign_out_staff(uuid) from public, anon;
grant execute on function public.my_devices(), public.sign_out_device(uuid), public.end_my_session(uuid), public.list_my_sessions(),
  public.sign_out_everywhere(), public.admin_sign_out_staff(uuid) to authenticated;

insert into private.rate_limit_rules (fn, max_hits, per) values
  ('sign_out_device', 30, interval '1 hour'),
  ('admin_sign_out_staff', 30, interval '1 hour')
on conflict (fn) do nothing;
