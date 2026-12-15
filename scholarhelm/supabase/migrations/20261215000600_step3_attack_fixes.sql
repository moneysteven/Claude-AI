-- ScholarHelm JA - step 3: fixes from the attacker pass (2026-12-15).
--
-- 1. pin_finish counted a request signed with the WRONG device key as a
--    wrong PIN. Anyone who learnt a phone's device id could send five
--    such requests and wipe that person's PIN and end their sign-in,
--    without the phone. A bad device signature now uses up the challenge
--    but does not count as a PIN try (without the phone's private key no
--    PIN guess can ever succeed, so nothing is lost by not counting it).

drop function if exists public.pin_finish(uuid, text, boolean);

create or replace function public.pin_finish(p_device uuid, p_nonce text, p_ok boolean, p_device_ok boolean default true)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_p private.trusted_phones; v_try jsonb;
begin
  update private.trusted_phones set challenge = null, challenge_expires_at = null
   where id = p_device and kind = 'pin' and revoked_at is null and wrapping_key is not null
     and challenge is not null and challenge = p_nonce and challenge_expires_at > now()
  returning * into v_p;
  if not found then return jsonb_build_object('error', 'challenge_expired'); end if;
  if not coalesce(p_device_ok, false) then
    insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
    values (v_p.user_id, 'service_role', 'sign_in_failed', 'trusted_phones', p_device::text, 'Phone PIN: wrong device key');
    return jsonb_build_object('ok', false, 'error', 'bad_device');
  end if;
  if p_ok then
    perform private.code_try_ok('pin', p_device::text);
    update private.trusted_phones set last_used_at = now(), expires_at = now() + interval '30 days' where id = p_device;
    return jsonb_build_object('ok', true, 'wrapping_key', encode(v_p.wrapping_key, 'base64'), 'session_id', v_p.session_id);
  end if;
  v_try := private.code_try_failed('pin', p_device::text);
  if (v_try ->> 'failures')::int >= 5 then
    -- Fifth wrong PIN: forget the key and the PIN, end the sign-in.
    update private.trusted_phones set revoked_at = now(), wrapping_key = null, pin_hash = null where id = p_device;
    delete from auth.sessions where id = v_p.session_id and user_id = v_p.user_id;
    insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
    values (v_p.user_id, 'service_role', 'sign_out', 'trusted_phones', p_device::text, 'Fifth wrong PIN: PIN removed and sign-in ended');
    return jsonb_build_object('ok', false, 'error', 'pin_reset', 'tries_left', 0);
  end if;
  insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
  values (v_p.user_id, 'service_role', 'sign_in_failed', 'trusted_phones', p_device::text, 'Wrong phone PIN');
  return jsonb_build_object('ok', false, 'error', 'pin_wrong', 'tries_left', 5 - (v_try ->> 'failures')::int,
                            'wait_seconds', v_try -> 'wait_seconds');
end;
$$;

revoke all on function public.pin_finish(uuid, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.pin_finish(uuid, text, boolean, boolean) to service_role;
