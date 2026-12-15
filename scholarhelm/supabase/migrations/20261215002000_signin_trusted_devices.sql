-- ScholarHelm JA - sign-in v2, step A: stay signed in, and the
-- authenticator code only on the first sign-in on a new device.
--
-- Owner, Tuesday 15 December 2026 (docs/SPEC.md, last section): people
-- stay signed in on a device until they tap "Sign out"; no time-box or
-- inactivity sign-out; the authenticator code is asked only the first
-- time someone signs in on a new device.
--
-- Design (docs/OWNER-SETUP-SIGNIN.md, "How a trusted device works"):
--   * After the person types a correct authenticator code on a device
--     (a real aal2 token), the app calls remember_this_phone(). The
--     server makes a 256-bit secret, keeps only its SHA-256 fingerprint
--     in private.trusted_phones (kind 'remembered'), and gives the secret
--     to the app once. The app keeps it in IndexedDB on that device.
--   * On a later sign-in on the same device (password only, so an aal1
--     token), the app sends the secret to use_remembered_phone(). If the
--     server recognises it, it links THIS sign-in (the session id inside
--     the signed token) to the device in private.trusted_sessions.
--   * rls.aal2(), which every read rule and server function already uses
--     for "confirmed with the authenticator", now also answers true for a
--     sign-in linked to a trusted device. So the server decides, from its
--     own records and the signed token; a flag in the browser alone
--     changes nothing.
--   * A trusted device counts only while the person still has a working
--     authenticator, so staff must keep one set up.
--   * Forgetting a device (Devices signed in, Sign out of all devices,
--     Forget my devices) ends the link at once.
--   * Registering a device needs a real, fresh authenticator code, not a
--     trusted-device sign-in.
--
-- The 30-day limit of the driver-only "remembered phone" is replaced by
-- one year after the device was last used for a sign-in.

-- ---------------------------------------------------------------
-- 1. The checks
-- ---------------------------------------------------------------

-- The token itself says the authenticator code was typed (Supabase's aal2).
create or replace function rls.code_aal2()
returns boolean language sql stable set search_path = ''
as $$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$;

-- This sign-in was opened on a device the person confirmed with the
-- authenticator code, the device is still trusted, and the person still
-- has a working authenticator.
create or replace function rls.on_trusted_phone()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.trusted_sessions t
      join private.trusted_phones p on p.id = t.phone_id
     where t.session_id = rls.session_id() and t.user_id = auth.uid()
       and p.user_id = auth.uid() and p.kind = 'remembered'
       and p.revoked_at is null and p.expires_at > now())
  and exists (select 1 from auth.mfa_factors f
               where f.user_id = auth.uid() and f.factor_type = 'totp' and f.status = 'verified')
$$;

-- "Confirmed with the authenticator": the code on this sign-in, or a
-- sign-in on a trusted device. Every rule that asked for aal2 keeps
-- working unchanged.
create or replace function rls.aal2()
returns boolean language sql stable set search_path = ''
as $$ select rls.code_aal2() or rls.on_trusted_phone() $$;

-- Every role that needs the authenticator now uses the same rule.
create or replace function rls.role_verified(p_role public.member_role)
returns boolean language sql stable set search_path = ''
as $$
  select case
    when p_role in ('school_admin', 'teacher', 'driver', 'ministry_viewer') then rls.aal2()
    else true end
$$;

revoke all on function rls.code_aal2() from public, anon;
grant execute on function rls.code_aal2() to authenticated;

-- ---------------------------------------------------------------
-- 2. Trust this device (after a real authenticator code)
-- ---------------------------------------------------------------
alter table private.trusted_phones add column if not exists last_used_at timestamptz;

create or replace function private.remember_this_phone_checked(p_label text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_token text; v_id uuid; v_expires timestamptz := now() + interval '365 days';
begin
  -- Only a sign-in where the code was really typed can trust a device.
  if not rls.code_aal2() then perform private.fail('mfa_required', 'Confirm with your authenticator app first.'); end if;
  perform private.hit_rate_limit('remember_phone', v_uid::text, 10, interval '1 day');
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.trusted_phones (user_id, kind, token_hash, label, expires_at, last_used_at)
  values (v_uid, 'remembered', extensions.digest(v_token, 'sha256'),
          left(coalesce(nullif(btrim(p_label), ''), private.request_device()), 200), v_expires, now())
  returning id into v_id;
  -- Keep the 10 newest trusted devices.
  update private.trusted_phones set revoked_at = now()
   where user_id = v_uid and kind = 'remembered' and revoked_at is null
     and id not in (select id from private.trusted_phones where user_id = v_uid and kind = 'remembered' and revoked_at is null
                     order by created_at desc limit 10);
  if rls.session_id() is not null then
    insert into private.trusted_sessions (session_id, user_id, phone_id) values (rls.session_id(), v_uid, v_id)
    on conflict (session_id) do update set phone_id = excluded.phone_id;
  end if;
  perform private.audit('mfa_enrolled', null, 'trusted_phones', v_id::text, null, null, 'Device trusted after the authenticator code');
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end;
$$;
revoke all on function private.remember_this_phone_checked(text) from public, anon, authenticated;

-- A sign-in on a trusted device. Returns true when the device is still
-- trusted; this sign-in then counts as confirmed, and the device is
-- trusted for another year.
create or replace function public.use_remembered_phone(p_token text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_phone uuid;
begin
  perform private.hit_rate_limit('use_phone', v_uid::text, 10, interval '1 hour');
  if rls.session_id() is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  select p.id into v_phone from private.trusted_phones p
   where p.token_hash = extensions.digest(p_token, 'sha256') and p.user_id = v_uid and p.kind = 'remembered'
     and p.revoked_at is null and p.expires_at > now();
  if v_phone is null then
    perform private.audit('sign_in_failed', null, 'trusted_phones', null, null, null, 'Trusted device not recognised or expired');
    return false;
  end if;
  insert into private.trusted_sessions (session_id, user_id, phone_id) values (rls.session_id(), v_uid, v_phone)
  on conflict (session_id) do update set phone_id = excluded.phone_id;
  update private.trusted_phones set last_used_at = now(), expires_at = now() + interval '365 days' where id = v_phone;
  perform private.audit('sign_in', null, 'trusted_phones', v_phone::text, null, null, 'Signed in on a trusted device');
  return true;
end;
$$;

create or replace function public.my_remembered_phones()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'created_at', created_at, 'last_used_at', last_used_at,
                                               'expires_at', expires_at) order by created_at desc), '[]')
    from private.trusted_phones where user_id = auth.uid() and revoked_at is null and expires_at > now() and kind = 'remembered'
$$;

-- When a sign-in ends, its link to a device goes too (the device itself
-- stays trusted, so signing in again there needs no code).
create or replace function private.forget_session_links()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.trusted_sessions where session_id = old.id;
  return old;
end;
$$;

do $$
begin
  create trigger scholarhelm_forget_session_links after delete on auth.sessions
    for each row execute function private.forget_session_links();
exception when insufficient_privilege then
  raise notice 'ScholarHelm: could not add the session clean-up trigger on auth.sessions (%).', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------
-- 3. my_context: no sign-out times; the code once per new device
-- ---------------------------------------------------------------
create or replace function public.my_context()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_notice uuid;
begin
  select n.id into v_notice from public.privacy_notices n
   where n.published_at is not null and n.published_at <= now() and n.school_id is null
   order by n.published_at desc limit 1;
  return jsonb_build_object(
    'user_id', v_uid,
    'mfa', rls.aal2(),
    -- This sign-in is on a device the server trusts (no code needed here).
    'remembered_phone', rls.on_trusted_phone(),
    'app', public.app_status(),
    'current_privacy_notice_id', v_notice,
    'profile', (select jsonb_build_object('first_name', p.first_name, 'last_name', p.last_name,
                                          'email', p.email, 'phone', p.phone, 'is_demo', p.is_demo,
                                          'privacy_ack_notice_id', p.privacy_ack_notice_id,
                                          'privacy_ack_at', p.privacy_ack_at,
                                          'onboarding_done', to_jsonb(p.onboarding_done))
                  from public.profiles p where p.id = v_uid),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
               'membership_id', m.id, 'role', m.role, 'capabilities', m.capabilities, 'title', m.title,
               'school', case when s.id is null then null else jsonb_build_object(
                  'id', s.id, 'name', s.name, 'short_code', s.short_code, 'parish', s.parish, 'is_demo', s.is_demo,
                  'dpo_name', s.dpo_name, 'dpo_email', s.dpo_email, 'dpo_phone', s.dpo_phone) end,
               'settings', case when ss.school_id is null then null else jsonb_build_object(
                  'messaging_opens', ss.messaging_opens, 'messaging_closes', ss.messaging_closes,
                  'messaging_weekdays', ss.messaging_weekdays, 'feature_bus', ss.feature_bus,
                  'feature_canteen', ss.feature_canteen, 'feature_sms', ss.feature_sms,
                  'feature_online_payments', ss.feature_online_payments,
                  'attendance_alert_percent', ss.attendance_alert_percent) end,
               -- 'once_per_device': staff and drivers type the code on the first sign-in on a new device.
               'needs_mfa', m.role in ('school_admin', 'ministry_viewer', 'teacher', 'driver') or cardinality(m.capabilities) > 0,
               'mfa_rule', case when m.role in ('school_admin', 'ministry_viewer', 'teacher', 'driver') or cardinality(m.capabilities) > 0
                                then 'once_per_device' else 'optional' end)
             order by s.name, m.role)
        from public.memberships m
        left join public.schools s on s.id = m.school_id
        left join public.school_settings ss on ss.school_id = m.school_id
       where m.user_id = v_uid and m.active and m.deleted_at is null
         and (s.id is null or s.deleted_at is null)), '[]'::jsonb));
end;
$$;
