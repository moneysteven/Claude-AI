-- ScholarHelm JA - Step 3 (locks and keys), part 1 of 4.
--
-- 1. New error codes: reauth_required (403) and wait (429).
-- 2. "Fresh sign-in" check: sensitive functions need a sign-in (or, for
--    staff, an authenticator code) from the last 5 minutes. It reads the
--    `amr` claim Supabase puts in every access token: a list of
--    {method, timestamp} for each way the person proved who they are in
--    this sign-in. A token refresh keeps the old list, so an old sign-in
--    cannot be made fresh by refreshing.
-- 3. Growing waits after wrong codes, per account (our own code checks:
--    phone PIN, emailed reset code, guardian codes, and the set-up codes
--    of step 4): 1, 2, 4, 8 seconds and so on, up to 15 minutes. After
--    every fifth wrong try the code itself stops working and a new one is
--    needed. Never a hard lock: the wait always ends.
-- 4. "Sign out everywhere" on the server: every sign-in of the person is
--    ended (their refresh tokens stop working at once) and every phone PIN
--    and remembered phone is forgotten.

-- ---------------------------------------------------------------
-- 1. Error codes
-- ---------------------------------------------------------------
create or replace function private.fail(p_code text, p_detail text default null)
returns void language plpgsql set search_path = ''
as $$
begin
  raise exception using
    message = p_code,
    detail = coalesce(p_detail, ''),
    errcode = case p_code
      when 'not_signed_in' then 'PT401'
      when 'not_allowed' then 'PT403'
      when 'mfa_required' then 'PT403'
      when 'reauth_required' then 'PT403'
      when 'outside_school_hours' then 'PT403'
      when 'feature_off' then 'PT403'
      when 'not_found' then 'PT404'
      when 'conflict' then 'PT409'
      when 'rate_limited' then 'PT429'
      when 'wait' then 'PT429'
      else 'PT400'
    end;
end;
$$;

-- New kinds of entry in the append-only log (used by part 3).
alter type public.audit_action add value if not exists 'record_open';
alter type public.audit_action add value if not exists 'security_alert';

-- ---------------------------------------------------------------
-- 2. Fresh sign-in
-- ---------------------------------------------------------------
-- When this sign-in was last proved: the newest timestamp in `amr`.
-- For a token with the authenticator code (aal2), only the code counts,
-- because staff confirm sensitive actions with the code.
create or replace function private.last_proof_at()
returns timestamptz language plpgsql stable set search_path = ''
as $$
declare v_amr jsonb := auth.jwt() -> 'amr'; v_aal2 boolean := coalesce(auth.jwt() ->> 'aal', '') = 'aal2'; v_at bigint;
begin
  if v_amr is null or jsonb_typeof(v_amr) <> 'array' then return null; end if;
  select max((e ->> 'timestamp')::bigint) into v_at
    from jsonb_array_elements(v_amr) e
   where jsonb_typeof(e) = 'object'
     and (e ->> 'timestamp') ~ '^[0-9]{1,12}$'
     and (not v_aal2 or e ->> 'method' = 'totp');
  return case when v_at is null then null else to_timestamp(v_at) end;
exception when others then
  return null;
end;
$$;

create or replace function private.require_fresh_sign_in(p_minutes int default 5)
returns void language plpgsql stable set search_path = ''
as $$
declare v_at timestamptz := private.last_proof_at();
begin
  perform private.require_signed_in();
  -- A timestamp in the future is not trusted either (clock games).
  if v_at is null or v_at < now() - make_interval(mins => p_minutes) or v_at > now() + interval '1 minute' then
    perform private.fail('reauth_required', 'For your safety, confirm it is you again, then try once more.');
  end if;
end;
$$;

-- The school settings, set-up and sign-in method functions now check
-- for a fresh sign-in first. The checked bodies move to private (the
-- browser cannot call them) and a small public wrapper adds the check.
-- Names and arguments stay the same, so the app does not change.
alter function public.set_grading_scale(uuid, jsonb) set schema private;
alter function private.set_grading_scale(uuid, jsonb) rename to set_grading_scale_checked;
create or replace function public.set_grading_scale(p_school uuid, p_bands jsonb)
returns int language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_fresh_sign_in();
  return private.set_grading_scale_checked(p_school, p_bands);
end;
$$;

alter function public.set_incident_categories(uuid, text[]) set schema private;
alter function private.set_incident_categories(uuid, text[]) rename to set_incident_categories_checked;
create or replace function public.set_incident_categories(p_school uuid, p_names text[])
returns int language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_fresh_sign_in();
  return private.set_incident_categories_checked(p_school, p_names);
end;
$$;

alter function public.set_absence_photos(uuid, boolean) set schema private;
alter function private.set_absence_photos(uuid, boolean) rename to set_absence_photos_checked;
create or replace function public.set_absence_photos(p_school uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_fresh_sign_in();
  return private.set_absence_photos_checked(p_school, p_on);
end;
$$;

alter function public.set_school_pin(uuid, numeric, numeric, text) set schema private;
alter function private.set_school_pin(uuid, numeric, numeric, text) rename to set_school_pin_checked;
create or replace function public.set_school_pin(p_school uuid, p_lat numeric, p_lng numeric, p_label text default null)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_fresh_sign_in();
  perform private.set_school_pin_checked(p_school, p_lat, p_lng, p_label);
end;
$$;

alter function public.remember_this_phone(text) set schema private;
alter function private.remember_this_phone(text) rename to remember_this_phone_checked;
create or replace function public.remember_this_phone(p_label text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_fresh_sign_in();
  return private.remember_this_phone_checked(p_label);
end;
$$;

revoke all on function private.set_grading_scale_checked(uuid, jsonb), private.set_incident_categories_checked(uuid, text[]),
  private.set_absence_photos_checked(uuid, boolean), private.set_school_pin_checked(uuid, numeric, numeric, text),
  private.remember_this_phone_checked(text)
  from public, anon, authenticated;
revoke all on function public.set_grading_scale(uuid, jsonb), public.set_incident_categories(uuid, text[]),
  public.set_absence_photos(uuid, boolean), public.set_school_pin(uuid, numeric, numeric, text),
  public.remember_this_phone(text)
  from public, anon;
grant execute on function public.set_grading_scale(uuid, jsonb), public.set_incident_categories(uuid, text[]),
  public.set_absence_photos(uuid, boolean), public.set_school_pin(uuid, numeric, numeric, text),
  public.remember_this_phone(text)
  to authenticated;

-- ---------------------------------------------------------------
-- 3. Growing waits after wrong codes (per account, never a hard lock)
-- ---------------------------------------------------------------
create table private.code_tries (
  kind text not null check (kind ~ '^[a-z_]{2,30}$'),
  subject text not null check (char_length(subject) between 1 and 200),
  failures int not null default 0 check (failures >= 0),
  wait_until timestamptz,
  last_failure_at timestamptz,
  primary key (kind, subject)
);
alter table private.code_tries enable row level security;

-- How long, in whole seconds, before the next try is allowed (0 = now).
-- Wrong tries are forgotten a day after the last one.
create or replace function private.code_try_wait(p_kind text, p_subject text)
returns int language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select greatest(0, ceil(extract(epoch from (c.wait_until - now()))))::int
      from private.code_tries c
     where c.kind = p_kind and c.subject = p_subject
       and c.last_failure_at > now() - interval '1 day'), 0)
$$;

-- Records one wrong try. The wait doubles each time: 1, 2, 4, 8 ... s,
-- never more than 15 minutes. `new_code_needed` is true on every fifth
-- wrong try: the caller must then make the code itself stop working.
create or replace function private.code_try_failed(p_kind text, p_subject text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_failures int; v_wait int;
begin
  insert into private.code_tries as c (kind, subject, failures, last_failure_at)
  values (p_kind, p_subject, 1, now())
  on conflict (kind, subject) do update
     set failures = case when c.last_failure_at is null or c.last_failure_at < now() - interval '1 day' then 1 else c.failures + 1 end,
         last_failure_at = now()
  returning failures into v_failures;
  v_wait := least(900, power(2, least(v_failures - 1, 20))::int);
  update private.code_tries set wait_until = now() + make_interval(secs => v_wait)
   where kind = p_kind and subject = p_subject;
  return jsonb_build_object('failures', v_failures, 'wait_seconds', v_wait, 'new_code_needed', v_failures % 5 = 0);
end;
$$;

create or replace function private.code_try_ok(p_kind text, p_subject text)
returns void language sql security definer set search_path = ''
as $$ delete from private.code_tries where kind = p_kind and subject = p_subject $$;

-- Guardian codes: the same growing wait per account, on top of the
-- existing limit of 5 tries in 15 minutes. A wrong code is answered, not
-- raised, so the wrong try is kept. While a wait runs, no code is
-- checked at all (not even the right one).
create or replace function public.accept_guardian_invite(p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_inv public.guardian_invites; v_name text; v_wait int;
        v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform private.hit_rate_limit('guardian_link_code', v_uid::text, 5, interval '15 minutes');
  v_wait := private.code_try_wait('guardian_code', v_uid::text);
  if v_wait > 0 then
    return jsonb_build_object('linked', false, 'wait_seconds', v_wait,
      'message', format('Too many wrong codes. Please wait %s seconds and try again.', v_wait));
  end if;
  select * into v_inv from public.guardian_invites
   where code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')
     and accepted_at is null and revoked_at is null and expires_at > now()
   for update;
  if not found then
    perform private.code_try_failed('guardian_code', v_uid::text);
    return jsonb_build_object('linked', false,
      'message', 'That code did not work. Check it and try again, or ask the school office for a new code.');
  end if;
  perform private.code_try_ok('guardian_code', v_uid::text);
  if not exists (select 1 from public.memberships where user_id = v_uid and school_id = v_inv.school_id and role = 'parent' and deleted_at is null) then
    insert into public.memberships (user_id, school_id, role) values (v_uid, v_inv.school_id, 'parent');
  end if;
  if not exists (select 1 from public.guardian_links where student_id = v_inv.student_id and guardian_user_id = v_uid and deleted_at is null) then
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, verified_by)
    values (v_inv.school_id, v_inv.student_id, v_uid, v_inv.relationship, now(), v_inv.created_by);
  end if;
  update public.guardian_invites set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;
  select coalesce(preferred_name, first_name) into v_name from public.students where id = v_inv.student_id;
  return jsonb_build_object('linked', true, 'student_id', v_inv.student_id, 'first_name', v_name);
end;
$$;
revoke all on function public.accept_guardian_invite(text) from public, anon;
grant execute on function public.accept_guardian_invite(text) to authenticated;

-- For the Edge Functions (service key only): the same waits for the
-- emailed reset code and the phone PIN. `p_kind` is one of a fixed list.
create or replace function public.code_try_check(p_kind text, p_subject text)
returns int language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_kind not in ('reset', 'pin', 'setup') or p_subject is null then perform private.fail('invalid_input'); end if;
  return private.code_try_wait(p_kind, p_subject);
end;
$$;

create or replace function public.code_try_record(p_kind text, p_subject text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if p_kind not in ('reset', 'pin', 'setup') or p_subject is null then perform private.fail('invalid_input'); end if;
  if p_ok then
    perform private.code_try_ok(p_kind, p_subject);
    return jsonb_build_object('failures', 0, 'wait_seconds', 0, 'new_code_needed', false);
  end if;
  return private.code_try_failed(p_kind, p_subject);
end;
$$;

-- The emailed reset code stops working (after five wrong tries).
create or replace function public.reset_code_cancel(p_email text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if v_user is null then return false; end if;
  update auth.users set recovery_token = '', recovery_sent_at = null where id = v_user;
  begin
    execute 'delete from auth.one_time_tokens where user_id = $1 and token_type::text = ''recovery_token''' using v_user;
  exception when undefined_table then null;
  end;
  insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
  values (v_user, 'service_role', 'sign_in_failed', 'auth.users', v_user::text, 'Reset code cancelled after five wrong tries');
  return true;
end;
$$;

revoke all on function public.code_try_check(text, text), public.code_try_record(text, text, boolean),
  public.reset_code_cancel(text) from public, anon, authenticated;
grant execute on function public.code_try_check(text, text), public.code_try_record(text, text, boolean),
  public.reset_code_cancel(text) to service_role;

-- ---------------------------------------------------------------
-- 4. Sign out everywhere
-- ---------------------------------------------------------------
-- Ends every sign-in of the caller on the server (refresh tokens stop
-- working at once; access tokens run out within 15 minutes), and
-- forgets every remembered phone and phone PIN.
create or replace function public.sign_out_everywhere()
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); n int;
begin
  update private.trusted_phones set revoked_at = now()
   where user_id = v_uid and revoked_at is null;
  delete from private.trusted_sessions where user_id = v_uid;
  delete from auth.sessions where user_id = v_uid;
  get diagnostics n = row_count;
  perform private.audit('sign_out', null, 'auth.sessions', null, null, null, format('Signed out everywhere (%s sign-ins)', n));
  return n;
end;
$$;
revoke all on function public.sign_out_everywhere() from public, anon;
grant execute on function public.sign_out_everywhere() to authenticated;

-- Phone PINs (part 2) are kept in the same table as remembered phones.
alter table private.trusted_phones add column kind text not null default 'remembered' check (kind in ('remembered', 'pin'));

-- Remembered phones list shows only remembered phones (PIN phones are
-- listed by the PIN part).
create or replace function public.my_remembered_phones()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'created_at', created_at, 'expires_at', expires_at) order by created_at desc), '[]')
    from private.trusted_phones where user_id = auth.uid() and revoked_at is null and expires_at > now() and kind = 'remembered'
$$;
