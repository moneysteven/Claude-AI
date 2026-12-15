-- ScholarHelm JA - Step 3 (locks and keys), part 2 of 4: the phone PIN.
--
-- Design (docs/PHASES.md, step 3, "Phone PIN"):
--   * Setting a PIN needs a fresh sign-in (staff: the authenticator code).
--   * The phone makes a device key that cannot be copied out and sends
--     its public key. The Edge Function `pin` stores the PIN as a scrypt
--     hash together with a random 256-bit wrapping key, here, in the
--     private schema that the browser cannot reach.
--   * To unlock, the phone asks for a one-time challenge, signs it with
--     the device key and sends the PIN. If both are right the wrapping
--     key is returned.
--   * Wrong PINs are counted per phone, with the growing wait of part 1.
--     The fifth wrong PIN deletes the wrapping key and the PIN, and ends
--     that sign-in on the server, so the phone needs the password again.
--
-- Only the Edge Function (service key) can call pin_save, pin_challenge
-- and pin_finish. The browser can call pin_begin (checks) and pin_remove.

alter table private.trusted_phones
  add column public_key text check (public_key is null or (char_length(public_key) between 80 and 400 and public_key ~ '^[A-Za-z0-9+/=_-]+$')),
  add column pin_hash text check (pin_hash is null or pin_hash ~ '^scrypt\$[0-9]+\$[0-9]+\$[0-9]+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$'),
  add column wrapping_key bytea check (wrapping_key is null or octet_length(wrapping_key) = 32),
  add column session_id uuid,
  add column challenge text,
  add column challenge_expires_at timestamptz,
  add column last_used_at timestamptz,
  add constraint trusted_phones_pin_fields check (kind <> 'pin' or (public_key is not null and session_id is not null));
create index trusted_phones_session on private.trusted_phones (session_id) where session_id is not null;

-- Checks before a PIN is set, run with the person's own token.
-- Returns the user and the sign-in (session) the PIN will protect.
create or replace function public.pin_begin()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_session uuid := rls.session_id();
begin
  if v_session is null or not exists (select 1 from auth.sessions where id = v_session and user_id = v_uid) then
    perform private.fail('not_signed_in');
  end if;
  -- Staff prove it is them with the authenticator code.
  if exists (select 1 from public.memberships m
              where m.user_id = v_uid and m.active and m.deleted_at is null
                and m.role in ('school_admin', 'teacher', 'ministry_viewer'))
     and not rls.aal2() then
    perform private.fail('mfa_required', 'Confirm with your authenticator app first.');
  end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('pin_set', v_uid::text, 10, interval '1 day');
  return jsonb_build_object('user_id', v_uid, 'session_id', v_session);
end;
$$;

-- Stores a new PIN for this phone (service key only). Any earlier PIN
-- for the same sign-in is replaced; at most 5 PIN phones per person.
create or replace function public.pin_save(p_user uuid, p_session uuid, p_public_key text, p_pin_hash text, p_label text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_key bytea := extensions.gen_random_bytes(32);
begin
  if not exists (select 1 from auth.sessions where id = p_session and user_id = p_user) then
    perform private.fail('not_signed_in');
  end if;
  update private.trusted_phones set revoked_at = now(), wrapping_key = null, pin_hash = null, challenge = null
   where user_id = p_user and kind = 'pin' and revoked_at is null and (session_id = p_session or public_key = p_public_key);
  insert into private.trusted_phones (user_id, kind, token_hash, label, expires_at, public_key, pin_hash, wrapping_key, session_id)
  values (p_user, 'pin', extensions.digest(p_public_key || ':' || gen_random_uuid()::text, 'sha256'),
          left(nullif(btrim(coalesce(p_label, '')), ''), 200), now() + interval '30 days',
          p_public_key, p_pin_hash, v_key, p_session)
  returning id into v_id;
  update private.trusted_phones set revoked_at = now(), wrapping_key = null, pin_hash = null, challenge = null
   where user_id = p_user and kind = 'pin' and revoked_at is null
     and id not in (select id from private.trusted_phones where user_id = p_user and kind = 'pin' and revoked_at is null
                     order by created_at desc limit 5);
  perform private.code_try_ok('pin', v_id::text);
  insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
  values (p_user, 'service_role', 'mfa_enrolled', 'trusted_phones', v_id::text, 'Phone PIN set');
  return jsonb_build_object('device_id', v_id, 'wrapping_key', encode(v_key, 'base64'));
end;
$$;

-- A one-time challenge for unlocking (service key only). Answers with
-- the stored public key and PIN hash so the Edge Function can check
-- both. While a wait is running, no challenge is given.
create or replace function public.pin_challenge(p_device uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_p private.trusted_phones; v_wait int; v_nonce text;
begin
  select * into v_p from private.trusted_phones
   where id = p_device and kind = 'pin' and revoked_at is null and expires_at > now() and wrapping_key is not null;
  if not found then return jsonb_build_object('error', 'pin_not_set'); end if;
  v_wait := private.code_try_wait('pin', p_device::text);
  if v_wait > 0 then return jsonb_build_object('error', 'wait', 'wait_seconds', v_wait); end if;
  v_nonce := encode(extensions.gen_random_bytes(32), 'hex');
  update private.trusted_phones set challenge = v_nonce, challenge_expires_at = now() + interval '2 minutes' where id = p_device;
  return jsonb_build_object('nonce', v_nonce, 'public_key', v_p.public_key, 'pin_hash', v_p.pin_hash, 'user_id', v_p.user_id);
end;
$$;

-- The result of one unlock try (service key only). The challenge is
-- used up whatever the result, so each try needs a new challenge.
create or replace function public.pin_finish(p_device uuid, p_nonce text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_p private.trusted_phones; v_try jsonb;
begin
  update private.trusted_phones set challenge = null, challenge_expires_at = null
   where id = p_device and kind = 'pin' and revoked_at is null and wrapping_key is not null
     and challenge is not null and challenge = p_nonce and challenge_expires_at > now()
  returning * into v_p;
  if not found then return jsonb_build_object('error', 'challenge_expired'); end if;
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

-- The person removes the PIN of this phone (or every phone).
create or replace function public.pin_remove(p_all boolean default false)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); n int;
begin
  update private.trusted_phones set revoked_at = now(), wrapping_key = null, pin_hash = null, challenge = null
   where user_id = v_uid and kind = 'pin' and revoked_at is null
     and (p_all or session_id = rls.session_id());
  get diagnostics n = row_count;
  if n > 0 then perform private.audit('setting_change', null, 'trusted_phones', null, null, null, 'Phone PIN removed'); end if;
  return n;
end;
$$;

create or replace function public.my_pin_phones()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label, 'created_at', created_at, 'last_used_at', last_used_at,
                                               'this_phone', session_id = rls.session_id()) order by created_at desc), '[]')
    from private.trusted_phones
   where user_id = auth.uid() and kind = 'pin' and revoked_at is null and expires_at > now()
$$;

revoke all on function public.pin_begin(), public.pin_remove(boolean), public.my_pin_phones() from public, anon;
grant execute on function public.pin_begin(), public.pin_remove(boolean), public.my_pin_phones() to authenticated;
revoke all on function public.pin_save(uuid, uuid, text, text, text), public.pin_challenge(uuid), public.pin_finish(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.pin_save(uuid, uuid, text, text, text), public.pin_challenge(uuid), public.pin_finish(uuid, text, boolean)
  to service_role;

-- When a sign-in ends (signed out, or "sign out everywhere"), the PIN
-- of that phone is useless; its wrapping key is deleted at once.
create or replace function private.forget_pin_of_session()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update private.trusted_phones set revoked_at = coalesce(revoked_at, now()), wrapping_key = null, pin_hash = null, challenge = null
   where session_id = old.id and kind = 'pin' and (wrapping_key is not null or revoked_at is null);
  return old;
end;
$$;

do $$
begin
  create trigger scholarhelm_forget_pin after delete on auth.sessions
    for each row execute function private.forget_pin_of_session();
exception when insufficient_privilege then
  raise notice 'ScholarHelm: could not add the PIN clean-up trigger on auth.sessions (%).', sqlerrm;
end;
$$;

insert into private.rate_limit_rules (fn, max_hits, per) values
  ('pin_begin', 10, interval '1 day'),
  ('sign_out_everywhere', 20, interval '1 hour')
on conflict (fn) do nothing;
