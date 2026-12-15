-- ScholarHelm JA - security v3, feature 1: the authenticator app.
--
-- Owner, Tuesday 15 December 2026 (docs/SPEC.md, "five security
-- features", item 1, as changed by "stay signed in"): authenticator app
-- codes with a QR code; 10 one-time backup codes; required for staff,
-- teachers and admins, optional for parents and students; the code only
-- on the first sign-in on a new device; "Remove authenticator" needs the
-- password and a current code, and staff cannot remove their last one.
--
-- Supabase Auth has no backup (recovery) codes, so they are built here:
--   * make_backup_codes() makes 10 random codes (12 letters and digits,
--     60 bits each) after a fresh authenticator code. They are shown once;
--     the server keeps only a SHA-256 of each (salted with the person's
--     id). Making new codes throws the old ones away.
--   * use_backup_code(code), on a sign-in that still needs the code:
--     a right, unused code is used up and THIS sign-in (the session id
--     inside Supabase's signed token) is linked to it, the same way a
--     trusted device is. rls.aal2() then counts the sign-in as confirmed.
--     Nothing in the browser can switch that on.
--   * Wrong codes: the same growing waits as the other codes (1, 2, 4,
--     8 s ... 15 minutes, per account), and every fifth wrong code in a
--     row ends that sign-in on the server (sign in with the password
--     again), like the fifth wrong PIN.
--   * remove_authenticator(factor, password): needs an authenticator code
--     typed in the last 5 minutes and the password (checked here against
--     Supabase's stored hash, with growing waits); staff, teachers,
--     drivers, admins and the Ministry cannot remove their last one.
--   * A guard on auth.mfa_factors refuses Supabase Auth's own "remove
--     factor" for a working authenticator, so nobody can skip the
--     password by calling Supabase Auth directly with only a code.

-- ---------------------------------------------------------------
-- 1. Tables (no browser grants)
-- ---------------------------------------------------------------
create table private.mfa_backup_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash bytea not null check (octet_length(code_hash) = 32),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  used_session uuid,
  unique (user_id, code_hash)
);
create index mfa_backup_codes_user on private.mfa_backup_codes (user_id) where used_at is null;
alter table private.mfa_backup_codes enable row level security;

create table private.backup_code_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  code_id uuid references private.mfa_backup_codes (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table private.backup_code_sessions enable row level security;

revoke all on private.mfa_backup_codes, private.backup_code_sessions from public, anon, authenticated;

-- ---------------------------------------------------------------
-- 2. The checks
-- ---------------------------------------------------------------
-- The person has a working authenticator app.
create or replace function private.has_authenticator(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.mfa_factors f
                  where f.user_id = p_user and f.factor_type = 'totp' and f.status = 'verified')
$$;
revoke all on function private.has_authenticator(uuid) from public, anon, authenticated;

-- The person's role needs the authenticator (the same rule as my_context.needs_mfa).
create or replace function private.needs_authenticator(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.memberships m
                  where m.user_id = p_user and m.active and m.deleted_at is null
                    and (m.role in ('school_admin', 'ministry_viewer', 'teacher', 'driver') or cardinality(m.capabilities) > 0))
$$;
revoke all on function private.needs_authenticator(uuid) from public, anon, authenticated;

-- This sign-in got past the code step with a backup code, and the person
-- still has a working authenticator.
create or replace function rls.backup_code_session()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.backup_code_sessions b
                  where b.session_id = rls.session_id() and b.user_id = auth.uid())
     and private.has_authenticator(auth.uid())
$$;
revoke all on function rls.backup_code_session() from public, anon;
grant execute on function rls.backup_code_session() to authenticated;

-- "Confirmed with the authenticator": the code on this sign-in, a
-- trusted device, or a backup code used on this sign-in.
create or replace function rls.aal2()
returns boolean language sql stable set search_path = ''
as $$ select rls.code_aal2() or rls.on_trusted_phone() or rls.backup_code_session() $$;

-- When a sign-in ends, its links go too.
create or replace function private.forget_session_links()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.trusted_sessions where session_id = old.id;
  delete from private.backup_code_sessions where session_id = old.id;
  return old;
end;
$$;

-- ---------------------------------------------------------------
-- 3. Backup codes
-- ---------------------------------------------------------------
-- 12 characters from 32 (no i, o, 0 or 1), shown as xxxx-xxxx-xxxx.
create or replace function private.new_backup_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare a constant text := 'abcdefghjklmnpqrstuvwxyz23456789'; b bytea := extensions.gen_random_bytes(12); s text := '';
begin
  for i in 0..11 loop
    s := s || substr(a, (get_byte(b, i) & 31) + 1, 1);
  end loop;
  return substr(s, 1, 4) || '-' || substr(s, 5, 4) || '-' || substr(s, 9, 4);
end;
$$;

-- Spaces, dashes and capitals do not matter.
create or replace function private.backup_code_hash(p_user uuid, p_code text)
returns bytea language sql immutable set search_path = ''
as $$
  select extensions.digest(p_user::text || ':' || lower(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256')
$$;
revoke all on function private.new_backup_code(), private.backup_code_hash(uuid, text) from public, anon, authenticated;

create or replace function public.make_backup_codes()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_codes text[] := '{}'; v_code text;
begin
  if not private.has_authenticator(v_uid) then
    perform private.fail('not_allowed', 'Set up the authenticator app first.');
  end if;
  -- Only a sign-in where the code was really typed, in the last 5 minutes.
  if not rls.code_aal2() then perform private.fail('mfa_required', 'Enter the code from your authenticator app first.'); end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('backup_codes_make', v_uid::text, 10, interval '1 day');
  delete from private.mfa_backup_codes where user_id = v_uid;
  while coalesce(array_length(v_codes, 1), 0) < 10 loop
    v_code := private.new_backup_code();
    if not (v_code = any (v_codes)) then
      v_codes := v_codes || v_code;
      insert into private.mfa_backup_codes (user_id, code_hash) values (v_uid, private.backup_code_hash(v_uid, v_code));
    end if;
  end loop;
  perform private.audit('mfa_enrolled', null, 'mfa_backup_codes', v_uid::text, null, null, 'New backup codes made (10)');
  return jsonb_build_object('codes', to_jsonb(v_codes), 'made_at', now());
end;
$$;

create or replace function public.backup_codes_status()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'left', (select count(*) from private.mfa_backup_codes where user_id = auth.uid() and used_at is null),
    'made_at', (select max(created_at) from private.mfa_backup_codes where user_id = auth.uid()),
    'authenticator', private.has_authenticator(auth.uid()),
    'required', private.needs_authenticator(auth.uid()),
    'factors', (select count(*) from auth.mfa_factors f where f.user_id = auth.uid() and f.factor_type = 'totp' and f.status = 'verified'))
   where auth.uid() is not null
$$;

-- A backup code instead of the authenticator code, on this sign-in only.
-- Answers instead of raising, so a wrong try is kept.
create or replace function public.use_backup_code(p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_sid uuid := rls.session_id(); v_wait int; v_id uuid; v_r jsonb; v_left int;
        v_clean text := lower(regexp_replace(coalesce(left(p_code, 100), ''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform private.hit_rate_limit('backup_code_use', v_uid::text, 30, interval '1 hour');
  if v_sid is null then perform private.fail('invalid_input'); end if;
  if not private.has_authenticator(v_uid) then
    return jsonb_build_object('ok', false, 'error', 'no_authenticator');
  end if;
  v_wait := private.code_try_wait('backup_code', v_uid::text);
  if v_wait > 0 then
    return jsonb_build_object('ok', false, 'error', 'wait', 'wait_seconds', v_wait);
  end if;
  if v_clean ~ '^[a-hj-np-z2-9]{12}$' then
    update private.mfa_backup_codes set used_at = now(), used_session = v_sid
     where user_id = v_uid and used_at is null and code_hash = private.backup_code_hash(v_uid, v_clean)
    returning id into v_id;
  end if;
  if v_id is null then
    v_r := private.code_try_failed('backup_code', v_uid::text);
    perform private.audit('sign_in_failed', null, 'mfa_backup_codes', null, null, null, 'Wrong backup code');
    if (v_r ->> 'new_code_needed')::boolean then
      -- Fifth wrong code in a row: this sign-in ends; the password is needed again.
      delete from auth.sessions where id = v_sid and user_id = v_uid;
      return jsonb_build_object('ok', false, 'error', 'signed_out', 'wait_seconds', (v_r ->> 'wait_seconds')::int);
    end if;
    return jsonb_build_object('ok', false, 'error', 'code_wrong', 'wait_seconds', (v_r ->> 'wait_seconds')::int);
  end if;
  perform private.code_try_ok('backup_code', v_uid::text);
  insert into private.backup_code_sessions (session_id, user_id, code_id) values (v_sid, v_uid, v_id)
  on conflict (session_id) do update set code_id = excluded.code_id, user_id = excluded.user_id, created_at = now();
  select count(*) into v_left from private.mfa_backup_codes where user_id = v_uid and used_at is null;
  perform private.audit('sign_in', null, 'mfa_backup_codes', v_id::text, null, null, 'Signed in with a backup code');
  return jsonb_build_object('ok', true, 'codes_left', v_left);
end;
$$;

-- ---------------------------------------------------------------
-- 4. Remove the authenticator: password and a current code
-- ---------------------------------------------------------------
create or replace function public.remove_authenticator(p_factor uuid, p_password text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_wait int; v_r jsonb;
begin
  perform private.hit_rate_limit('remove_authenticator', v_uid::text, 10, interval '1 hour');
  -- A current code: typed on this sign-in in the last 5 minutes.
  if not rls.code_aal2() then perform private.fail('mfa_required', 'Enter the code from your authenticator app first.'); end if;
  perform private.require_fresh_sign_in();
  if p_factor is null or not exists (select 1 from auth.mfa_factors where id = p_factor and user_id = v_uid
                                       and factor_type = 'totp' and status = 'verified') then
    perform private.fail('not_found');
  end if;
  -- Staff keep at least one.
  if private.needs_authenticator(v_uid)
     and (select count(*) from auth.mfa_factors where user_id = v_uid and factor_type = 'totp' and status = 'verified') <= 1 then
    perform private.fail('not_allowed', 'Your role needs the authenticator app, so it cannot be removed.');
  end if;
  -- The password, checked against Supabase Auth's own stored hash.
  v_wait := private.code_try_wait('password_check', v_uid::text);
  if v_wait > 0 then
    return jsonb_build_object('ok', false, 'error', 'wait', 'wait_seconds', v_wait);
  end if;
  if not exists (select 1 from auth.users u where u.id = v_uid and coalesce(u.encrypted_password, '') like '$2%'
                   and u.encrypted_password = extensions.crypt(coalesce(left(p_password, 200), ''), u.encrypted_password)) then
    v_r := private.code_try_failed('password_check', v_uid::text);
    perform private.audit('sign_in_failed', null, 'auth.mfa_factors', p_factor::text, null, null, 'Wrong password when removing the authenticator');
    return jsonb_build_object('ok', false, 'error', 'password_wrong', 'wait_seconds', (v_r ->> 'wait_seconds')::int);
  end if;
  perform private.code_try_ok('password_check', v_uid::text);
  delete from auth.mfa_factors where id = p_factor and user_id = v_uid;
  if not private.has_authenticator(v_uid) then
    -- Nothing left to back up or to trust devices with.
    delete from private.mfa_backup_codes where user_id = v_uid;
    delete from private.backup_code_sessions where user_id = v_uid;
    update private.trusted_phones set revoked_at = now() where user_id = v_uid and kind = 'remembered' and revoked_at is null;
  end if;
  perform private.audit('setting_change', null, 'auth.mfa_factors', p_factor::text, null, null, 'Authenticator app removed');
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------
-- 5. Guard: Supabase Auth's own "remove factor" cannot remove a working
--    authenticator (it needs only a code, not the password, and knows
--    nothing of the staff rule). Our function above runs as its owner
--    and is allowed; so is a whole account being deleted, and the
--    platform team's own SQL. Unfinished set-ups can still be removed.
-- ---------------------------------------------------------------
create or replace function private.factor_delete_refused(p_actor text, p_status text, p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_actor = 'supabase_auth_admin' and p_status = 'verified'
     and exists (select 1 from auth.users where id = p_user)
$$;
revoke all on function private.factor_delete_refused(text, text, uuid) from public, anon, authenticated;

-- Supabase Auth connects as supabase_auth_admin (session_user); the app's
-- requests connect as authenticator, scripts as postgres.
create or replace function private.guard_factor_delete()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if private.factor_delete_refused(session_user::text, old.status::text, old.user_id) then
    raise exception 'authenticator_removal_refused'
      using detail = 'Remove the authenticator in the app (Settings): it needs the password and a current code.',
            errcode = 'P0001';
  end if;
  return old;
end;
$$;

-- GUESS: hosted Supabase allows triggers on auth tables (the sign-in log
-- triggers use the same pattern). If it refuses, the migration goes on
-- and says so; then removing through Supabase Auth directly needs only
-- a current code (docs/THREAT-MODEL.md).
do $$
begin
  create trigger scholarhelm_guard_factor_delete before delete on auth.mfa_factors
    for each row execute function private.guard_factor_delete();
exception when insufficient_privilege then
  raise notice 'ScholarHelm: could not add the authenticator removal guard on auth.mfa_factors (%).', sqlerrm;
end;
$$;

revoke all on function public.make_backup_codes(), public.backup_codes_status(), public.use_backup_code(text),
  public.remove_authenticator(uuid, text) from public, anon;
grant execute on function public.make_backup_codes(), public.backup_codes_status(), public.use_backup_code(text),
  public.remove_authenticator(uuid, text) to authenticated;
