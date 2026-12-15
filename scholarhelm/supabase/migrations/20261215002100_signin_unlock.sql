-- ScholarHelm JA - sign-in v2, step B: open the app with Face ID,
-- Touch ID, fingerprint or the phone's own screen lock (WebAuthn).
--
-- No face or fingerprint data is ever stored or sent: the phone checks
-- the person itself and only signs a one-time challenge with a passkey
-- that never leaves the phone.
--
-- Design (docs/OWNER-SETUP-SIGNIN.md, "How unlock works"):
--   * When unlock is turned on, the phone makes a platform passkey for
--     this site (userVerification "required") and the app sends its
--     public key. The Edge Function `unlock` stores it here, in
--     private.trusted_phones (kind 'unlock'), with a random 256-bit
--     wrapping key, tied to this sign-in (session).
--   * The app keeps its saved sign-in (the refresh token) on the phone
--     only encrypted with that wrapping key, which is never stored on the
--     phone.
--   * When the app opens, it asks for a one-time challenge, the phone
--     asks for Face ID or fingerprint (or its passcode) and signs the
--     challenge, and the Edge Function checks the signature against the
--     stored public key. Only then is the wrapping key returned, so the
--     saved sign-in can be opened.
--   * When the sign-in ends (Sign out, Devices signed in, Sign out of all
--     devices, an admin's sign-out), the wrapping key is deleted at once,
--     so what is saved on the phone can never be opened again.
--
-- Only the Edge Function (service key) can call unlock_save,
-- unlock_challenge, unlock_lookup and unlock_finish. The browser can call
-- unlock_begin (checks) and unlock_remove.

alter table private.trusted_phones drop constraint trusted_phones_kind_check;
alter table private.trusted_phones add constraint trusted_phones_kind_check check (kind in ('remembered', 'pin', 'unlock'));
alter table private.trusted_phones
  add column credential_id text check (credential_id is null or (char_length(credential_id) between 16 and 1400 and credential_id ~ '^[A-Za-z0-9_-]+$')),
  add column key_alg int check (key_alg is null or key_alg in (-7, -257)),
  add constraint trusted_phones_unlock_fields check (kind <> 'unlock' or (public_key is not null and session_id is not null
                                                                           and credential_id is not null and key_alg is not null));

-- Checks before unlock is turned on, run with the person's own token.
create or replace function public.unlock_begin()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_session uuid := rls.session_id();
begin
  if v_session is null or not exists (select 1 from auth.sessions where id = v_session and user_id = v_uid) then
    perform private.fail('not_signed_in');
  end if;
  perform private.hit_rate_limit('unlock_set', v_uid::text, 20, interval '1 day');
  return jsonb_build_object('user_id', v_uid, 'session_id', v_session);
end;
$$;

-- Stores the passkey's public key for this sign-in (service key only).
-- Any earlier unlock of the same sign-in is replaced; at most 10 per person.
create or replace function public.unlock_save(p_user uuid, p_session uuid, p_credential_id text, p_public_key text,
                                              p_alg int, p_label text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_key bytea := extensions.gen_random_bytes(32);
begin
  if not exists (select 1 from auth.sessions where id = p_session and user_id = p_user) then
    perform private.fail('not_signed_in');
  end if;
  update private.trusted_phones set revoked_at = now(), wrapping_key = null, challenge = null
   where user_id = p_user and kind = 'unlock' and revoked_at is null and session_id = p_session;
  insert into private.trusted_phones (user_id, kind, token_hash, label, expires_at, public_key, credential_id, key_alg,
                                      wrapping_key, session_id, last_used_at)
  values (p_user, 'unlock', extensions.digest(p_credential_id || ':' || gen_random_uuid()::text, 'sha256'),
          left(nullif(btrim(coalesce(p_label, '')), ''), 200), 'infinity',
          p_public_key, p_credential_id, p_alg, v_key, p_session, now())
  returning id into v_id;
  update private.trusted_phones set revoked_at = now(), wrapping_key = null, challenge = null
   where user_id = p_user and kind = 'unlock' and revoked_at is null
     and id not in (select id from private.trusted_phones where user_id = p_user and kind = 'unlock' and revoked_at is null
                     order by created_at desc limit 10);
  perform private.code_try_ok('unlock', v_id::text);
  insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
  values (p_user, 'service_role', 'setting_change', 'trusted_phones', v_id::text, 'Face ID or fingerprint unlock turned on');
  return jsonb_build_object('device_id', v_id, 'wrapping_key', encode(v_key, 'base64'));
end;
$$;

-- A one-time challenge (service key only). While a wait runs, none is given.
create or replace function public.unlock_challenge(p_device uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_wait int; v_nonce text;
begin
  if not exists (select 1 from private.trusted_phones
                  where id = p_device and kind = 'unlock' and revoked_at is null and wrapping_key is not null) then
    return jsonb_build_object('error', 'unlock_off');
  end if;
  v_wait := private.code_try_wait('unlock', p_device::text);
  if v_wait > 0 then return jsonb_build_object('error', 'wait', 'wait_seconds', v_wait); end if;
  v_nonce := encode(extensions.gen_random_bytes(32), 'hex');
  update private.trusted_phones set challenge = v_nonce, challenge_expires_at = now() + interval '2 minutes' where id = p_device;
  return jsonb_build_object('nonce', v_nonce, 'credential_id', (select credential_id from private.trusted_phones where id = p_device));
end;
$$;

-- What the Edge Function needs to check a signature (service key only).
create or replace function public.unlock_lookup(p_device uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('public_key', p.public_key, 'credential_id', p.credential_id, 'alg', p.key_alg)
    from private.trusted_phones p
   where p.id = p_device and p.kind = 'unlock' and p.revoked_at is null and p.wrapping_key is not null
$$;

-- The result of one unlock (service key only). The challenge is used up
-- whatever the result. Ten bad signatures in a row turn unlock off.
create or replace function public.unlock_finish(p_device uuid, p_nonce text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_p private.trusted_phones; v_try jsonb;
begin
  update private.trusted_phones set challenge = null, challenge_expires_at = null
   where id = p_device and kind = 'unlock' and revoked_at is null and wrapping_key is not null
     and challenge is not null and challenge = p_nonce and challenge_expires_at > now()
  returning * into v_p;
  if not found then return jsonb_build_object('error', 'challenge_expired'); end if;
  if p_ok then
    perform private.code_try_ok('unlock', p_device::text);
    update private.trusted_phones set last_used_at = now() where id = p_device;
    return jsonb_build_object('ok', true, 'wrapping_key', encode(v_p.wrapping_key, 'base64'));
  end if;
  v_try := private.code_try_failed('unlock', p_device::text);
  insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
  values (v_p.user_id, 'service_role', 'sign_in_failed', 'trusted_phones', p_device::text, 'Unlock: signature not accepted');
  if (v_try ->> 'failures')::int >= 10 then
    update private.trusted_phones set revoked_at = now(), wrapping_key = null where id = p_device;
    return jsonb_build_object('ok', false, 'error', 'unlock_off');
  end if;
  return jsonb_build_object('ok', false, 'error', 'bad_signature', 'wait_seconds', v_try -> 'wait_seconds');
end;
$$;

-- The person turns unlock off on this device (or on every device).
create or replace function public.unlock_remove(p_all boolean default false)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); n int;
begin
  update private.trusted_phones set revoked_at = now(), wrapping_key = null, challenge = null
   where user_id = v_uid and kind = 'unlock' and revoked_at is null
     and (p_all or session_id = rls.session_id());
  get diagnostics n = row_count;
  if n > 0 then perform private.audit('setting_change', null, 'trusted_phones', null, null, null, 'Face ID or fingerprint unlock turned off'); end if;
  return n;
end;
$$;

revoke all on function public.unlock_begin(), public.unlock_remove(boolean) from public, anon;
grant execute on function public.unlock_begin(), public.unlock_remove(boolean) to authenticated;
revoke all on function public.unlock_save(uuid, uuid, text, text, int, text), public.unlock_challenge(uuid),
  public.unlock_lookup(uuid), public.unlock_finish(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.unlock_save(uuid, uuid, text, text, int, text), public.unlock_challenge(uuid),
  public.unlock_lookup(uuid), public.unlock_finish(uuid, text, boolean)
  to service_role;

-- When a sign-in ends, the PIN and unlock keys of that sign-in are deleted at once.
create or replace function private.forget_pin_of_session()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update private.trusted_phones set revoked_at = coalesce(revoked_at, now()), wrapping_key = null, pin_hash = null, challenge = null
   where session_id = old.id and kind in ('pin', 'unlock') and (wrapping_key is not null or revoked_at is null);
  return old;
end;
$$;

insert into private.rate_limit_rules (fn, max_hits, per) values
  ('unlock_begin', 20, interval '1 day'),
  ('unlock_remove', 30, interval '1 hour')
on conflict (fn) do nothing;
