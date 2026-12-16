-- ScholarHelm JA - security v3, feature 4: account lockout we build ourselves.
--
-- Owner, 15 December 2026: after 5 wrong passwords in 15 minutes, lock
-- that account for 15 minutes, with a clear message saying when to try
-- again. Supabase's own "password verification attempt" hook would do
-- this inside Supabase Auth, but it is only on paid plans (Teams and
-- Enterprise), so:
--
-- 1. The app signs in with a password through the `sign-in` Edge
--    Function, which asks sign_in_check() first, then Supabase Auth's
--    password sign-in, then sign_in_record(). Failures are counted per
--    email address (a SHA-256 of it), so an address with no account is
--    counted and locked exactly the same way: the answers never tell
--    whether an account exists.
-- 2. The free "custom access token" hook refuses a password sign-in
--    while the account is locked, even when someone skips the app and
--    calls Supabase Auth's /token address directly with the public key.
--    Wrong passwords sent that way are not counted (only the paid hook
--    sees them): Turnstile and Supabase's per-address limits slow them.
-- 3. School admins see their own school's locked accounts and can unlock
--    them (audit-logged). Other schools are refused.
--
-- The tables are in `private`, with row security on and no grants to the
-- browser roles: only these functions can read or change them.

create table private.sign_in_failures (
  id bigint generated always as identity primary key,
  subject bytea not null check (octet_length(subject) = 32),
  user_id uuid references auth.users (id) on delete cascade,
  failed_at timestamptz not null default now()
);
create index sign_in_failures_subject on private.sign_in_failures (subject, failed_at);
create index sign_in_failures_user on private.sign_in_failures (user_id) where user_id is not null;

create table private.account_locks (
  subject bytea primary key check (octet_length(subject) = 32),
  user_id uuid references auth.users (id) on delete cascade,
  locked_at timestamptz not null default now(),
  locked_until timestamptz not null,
  unlocked_at timestamptz,
  unlocked_by uuid references auth.users (id) on delete set null
);
create index account_locks_user on private.account_locks (user_id) where user_id is not null;

alter table private.sign_in_failures enable row level security;
alter table private.account_locks enable row level security;
revoke all on private.sign_in_failures, private.account_locks from public, anon, authenticated;

-- The counting key: SHA-256 of the email as typed, trimmed and in small letters.
create or replace function private.sign_in_subject(p_email text)
returns bytea language sql immutable set search_path = ''
as $$ select extensions.digest(lower(btrim(coalesce(p_email, ''))), 'sha256') $$;
revoke all on function private.sign_in_subject(text) from public, anon, authenticated;

create or replace function private.active_lock(p_subject bytea, p_user uuid default null)
returns timestamptz language sql stable security definer set search_path = ''
as $$
  select max(l.locked_until) from private.account_locks l
   where (l.subject = p_subject or (p_user is not null and l.user_id = p_user))
     and l.locked_until > now() and l.unlocked_at is null
$$;
revoke all on function private.active_lock(bytea, uuid) from public, anon, authenticated;

-- For the `sign-in` Edge Function (service key only): is this address locked?
create or replace function public.sign_in_check(p_email text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_until timestamptz;
begin
  if p_email is null or char_length(p_email) > 320 then perform private.fail('invalid_input'); end if;
  v_until := private.active_lock(private.sign_in_subject(p_email));
  return jsonb_build_object('locked', v_until is not null, 'until', v_until);
end;
$$;

-- For the `sign-in` Edge Function (service key only): one password try.
-- A right password clears the count. The fifth wrong one in 15 minutes
-- locks the address (and its account, if there is one) for 15 minutes.
create or replace function public.sign_in_record(p_email text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_subject bytea;
  v_user uuid;
  v_fails int;
  v_until timestamptz;
begin
  if p_email is null or char_length(p_email) > 320 or p_ok is null then perform private.fail('invalid_input'); end if;
  v_subject := private.sign_in_subject(p_email);
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  delete from private.sign_in_failures where failed_at < now() - interval '1 day';
  if p_ok then
    delete from private.sign_in_failures where subject = v_subject;
    return jsonb_build_object('locked', false, 'failures', 0);
  end if;
  insert into private.sign_in_failures (subject, user_id) values (v_subject, v_user);
  select count(*) into v_fails from private.sign_in_failures
   where subject = v_subject and failed_at > now() - interval '15 minutes';
  if v_fails < 5 then
    return jsonb_build_object('locked', false, 'failures', v_fails);
  end if;
  v_until := now() + interval '15 minutes';
  insert into private.account_locks (subject, user_id, locked_at, locked_until)
  values (v_subject, v_user, now(), v_until)
  on conflict (subject) do update
     set user_id = excluded.user_id, locked_at = excluded.locked_at, locked_until = excluded.locked_until,
         unlocked_at = null, unlocked_by = null;
  delete from private.sign_in_failures where subject = v_subject;
  if v_user is not null then
    insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
    values (v_user, 'service_role', 'security_alert', 'private.account_locks', v_user::text,
            'Account locked for 15 minutes after 5 wrong passwords');
  end if;
  return jsonb_build_object('locked', true, 'until', v_until, 'failures', v_fails);
end;
$$;
revoke all on function public.sign_in_check(text), public.sign_in_record(text, boolean) from public, anon, authenticated;
grant execute on function public.sign_in_check(text), public.sign_in_record(text, boolean) to service_role;

-- Is this person part of this school (staff, family or student)?
create or replace function private.in_school(p_user uuid, p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.memberships m
                  where m.user_id = p_user and m.school_id = p_school and m.active and m.deleted_at is null)
      or exists (select 1 from public.students s where s.user_id = p_user and s.school_id = p_school and s.deleted_at is null)
$$;
revoke all on function private.in_school(uuid, uuid) from public, anon, authenticated;

-- School admins: the locked accounts of their own school, newest first.
create or replace function public.locked_accounts(p_school uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_out jsonb;
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', l.user_id,
           'name', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
           'role', coalesce((select m.role::text from public.memberships m
                              where m.user_id = l.user_id and m.school_id = p_school and m.active and m.deleted_at is null
                              order by m.created_at limit 1), 'student'),
           'locked_at', l.locked_at, 'locked_until', l.locked_until) order by l.locked_at desc), '[]'::jsonb)
    into v_out
    from private.account_locks l
    join public.profiles p on p.id = l.user_id
   where l.locked_until > now() and l.unlocked_at is null and private.in_school(l.user_id, p_school);
  -- Names on a list: logged like every other list (only when there is someone on it).
  if jsonb_array_length(v_out) > 0 then perform private.log_list('locked_accounts', p_school, jsonb_array_length(v_out)); end if;
  return v_out;
end;
$$;

-- School admins: unlock one of their own school's accounts at once.
create or replace function public.unlock_account(p_school uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); n int;
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_user is null or not private.in_school(p_user, p_school) then perform private.fail('not_found'); end if;
  perform private.hit_rate_limit('unlock_account', v_uid::text, 30, interval '1 hour');
  update private.account_locks set unlocked_at = now(), unlocked_by = v_uid
   where user_id = p_user and unlocked_at is null and locked_until > now();
  get diagnostics n = row_count;
  if n = 0 then perform private.fail('not_found', 'This account is not locked.'); end if;
  delete from private.sign_in_failures where user_id = p_user;
  perform private.audit('update', p_school, 'private.account_locks', p_user::text, null, null, 'Account unlocked by a school admin');
  return true;
end;
$$;
revoke all on function public.locked_accounts(uuid), public.unlock_account(uuid, uuid) from public, anon;
grant execute on function public.locked_accounts(uuid), public.unlock_account(uuid, uuid) to authenticated;

-- Supabase Auth's "custom access token" hook (free on every plan): no new
-- password sign-in while the account is locked, by whatever route. Every
-- other token (codes, refresh, reset links, passkeys) is left alone, and
-- the claims are returned unchanged.
create or replace function private.hook_custom_access_token(event jsonb)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid; v_email text;
begin
  if coalesce(event ->> 'authentication_method', '') = 'password' then
    begin
      v_user := (event ->> 'user_id')::uuid;
    exception when others then
      v_user := null;
    end;
    select email into v_email from auth.users where id = v_user;
    if private.active_lock(private.sign_in_subject(v_email), v_user) is not null then
      return jsonb_build_object('error', jsonb_build_object('http_code', 429,
        'message', 'This account is locked for a short time after too many wrong passwords.'));
    end if;
  end if;
  return jsonb_build_object('claims', event -> 'claims');
end;
$$;
revoke execute on function private.hook_custom_access_token(jsonb) from public, anon, authenticated;
do $$
begin
  grant usage on schema private to supabase_auth_admin;
  grant execute on function private.hook_custom_access_token(jsonb) to supabase_auth_admin;
exception when undefined_object then
  raise notice 'supabase_auth_admin not found: grant the hook by hand on the hosted project';
end;
$$;
