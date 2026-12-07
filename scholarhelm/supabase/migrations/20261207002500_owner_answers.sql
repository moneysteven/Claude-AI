-- ScholarHelm JA - the owner's answers of 7 December 2026 (second round).
--
-- 1. Authenticator code REQUIRED for teachers (every sign-in) and for
--    drivers once per phone, which is then remembered for 30 days.
--    Enforced here in the database, not only in the app.
-- 2. Inactivity sign-out: students get their own time (24 hours).
--    Drivers are never signed out while their route is active (the app
--    asks driver_on_route()).
-- 3. Our own rate limits on every change made through the API (the free
--    plan has no per-account sign-in lockout).
-- 4. Absence-note photos: the owner records the attorney's sign-off once;
--    after that, only each school's admin switches photos on or off.
-- 5. Web push: the list of a person's devices that asked for lock-screen
--    alerts. Sending is done by an Edge Function that is switched off
--    until the owner creates the keys.

-- ---------------------------------------------------------------
-- 1. Authenticator code for teachers and drivers
-- ---------------------------------------------------------------

-- Remembered phones (drivers). Only a fingerprint (SHA-256) of the
-- phone's secret is stored, so a copy of this table cannot be used.
create table private.trusted_phones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash bytea not null unique,
  label text check (label is null or char_length(label) <= 200),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index trusted_phones_user on private.trusted_phones (user_id);

-- Sign-ins (Supabase sessions) that were opened on a remembered phone.
create table private.trusted_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  phone_id uuid not null references private.trusted_phones (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function rls.session_id()
returns uuid language sql stable set search_path = ''
as $$ select rls.uuid_or_null(auth.jwt() ->> 'session_id') $$;

-- This sign-in was opened on a phone the driver confirmed with the
-- authenticator app in the last 30 days.
create or replace function rls.on_trusted_phone()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.trusted_sessions t
      join private.trusted_phones p on p.id = t.phone_id
     where t.session_id = rls.session_id() and t.user_id = auth.uid()
       and p.user_id = auth.uid() and p.revoked_at is null and p.expires_at > now())
$$;

-- Teachers: the authenticator code at every sign-in.
-- Drivers: the code, or a phone remembered within the last 30 days.
create or replace function rls.role_verified(p_role public.member_role)
returns boolean language sql stable set search_path = ''
as $$
  select case
    when p_role in ('school_admin', 'teacher') then rls.aal2()
    when p_role = 'driver' then rls.aal2() or rls.on_trusted_phone()
    else true end
$$;

create or replace function rls.has_role(p_school uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
      from public.memberships m
      join public.schools s on s.id = m.school_id and s.deleted_at is null
     where m.user_id = auth.uid()
       and m.school_id = p_school
       and m.active and m.deleted_at is null
       and m.role = any (p_roles)
       and rls.role_verified(m.role)
  )
$$;

create or replace function rls.my_membership(p_school uuid, p_role public.member_role)
returns uuid language sql stable security definer set search_path = ''
as $$
  select m.id from public.memberships m
   where m.user_id = auth.uid() and m.school_id = p_school and m.role = p_role
     and m.active and m.deleted_at is null
     and rls.role_verified(p_role)
   limit 1
$$;

create or replace function rls.teaches_class(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.aal2() and exists (
    select 1 from public.classes c
      join public.memberships m on m.school_id = c.school_id and m.user_id = auth.uid()
                               and m.role = 'teacher' and m.active and m.deleted_at is null
     where c.id = p_class and c.deleted_at is null
       and (c.form_teacher_id = m.id
            or exists (select 1 from public.class_subjects cs where cs.class_id = c.id and cs.teacher_id = m.id))
  )
$$;

create or replace function rls.teaches_subject(p_class_subject uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.aal2() and exists (
    select 1 from public.class_subjects cs
      join public.memberships m on m.id = cs.teacher_id and m.user_id = auth.uid()
                               and m.role = 'teacher' and m.active and m.deleted_at is null
      join public.classes c on c.id = cs.class_id and c.deleted_at is null
     where cs.id = p_class_subject
  )
$$;

create or replace function rls.is_form_teacher(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.aal2() and exists (
    select 1 from public.classes c
      join public.memberships m on m.id = c.form_teacher_id and m.user_id = auth.uid()
                               and m.active and m.deleted_at is null
     where c.id = p_class and c.deleted_at is null
  )
$$;

create or replace function rls.drives_trip(p_trip uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.role_verified('driver') and exists (
    select 1 from public.bus_trips t
      join public.memberships m on m.id = t.driver_membership_id and m.user_id = auth.uid()
                               and m.role = 'driver' and m.active and m.deleted_at is null
     where t.id = p_trip
  )
$$;

create or replace function rls.drives_route(p_route uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.role_verified('driver') and exists (
    select 1 from public.route_drivers rd
      join public.memberships m on m.id = rd.driver_membership_id and m.user_id = auth.uid()
                               and m.role = 'driver' and m.active and m.deleted_at is null
     where rd.route_id = p_route
       and rd.starts_on <= private.today_jm()
       and (rd.ends_on is null or rd.ends_on >= private.today_jm())
  )
$$;

-- After confirming with the authenticator app, a driver's phone is
-- remembered for 30 days. Returns the phone's secret ONCE; the app keeps
-- it on the phone. At most 5 remembered phones per person.
create or replace function public.remember_this_phone(p_label text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_token text; v_id uuid; v_expires timestamptz := now() + interval '30 days';
begin
  if not rls.aal2() then perform private.fail('mfa_required', 'Confirm with your authenticator app first.'); end if;
  if not exists (select 1 from public.memberships m where m.user_id = v_uid and m.role = 'driver' and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed', 'Only drivers'' phones are remembered.');
  end if;
  perform private.hit_rate_limit('remember_phone', v_uid::text, 10, interval '1 day');
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into private.trusted_phones (user_id, token_hash, label, expires_at)
  values (v_uid, extensions.digest(v_token, 'sha256'), left(coalesce(nullif(btrim(p_label), ''), private.request_device()), 200), v_expires)
  returning id into v_id;
  -- Keep the 5 newest.
  update private.trusted_phones set revoked_at = now()
   where user_id = v_uid and revoked_at is null
     and id not in (select id from private.trusted_phones where user_id = v_uid and revoked_at is null order by created_at desc limit 5);
  -- This sign-in counts as a remembered-phone sign-in too.
  if rls.session_id() is not null then
    insert into private.trusted_sessions (session_id, user_id, phone_id) values (rls.session_id(), v_uid, v_id)
    on conflict (session_id) do update set phone_id = excluded.phone_id;
  end if;
  perform private.audit('mfa_enrolled', null, 'trusted_phones', v_id::text, null, null, 'Phone remembered for 30 days');
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end;
$$;

-- A driver signing in on a remembered phone. Returns true when the phone
-- is still remembered; this sign-in then counts as confirmed.
create or replace function public.use_remembered_phone(p_token text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_phone uuid;
begin
  perform private.hit_rate_limit('use_phone', v_uid::text, 10, interval '1 hour');
  if rls.session_id() is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  select p.id into v_phone from private.trusted_phones p
   where p.token_hash = extensions.digest(p_token, 'sha256') and p.user_id = v_uid
     and p.revoked_at is null and p.expires_at > now();
  if v_phone is null then
    perform private.audit('sign_in_failed', null, 'trusted_phones', null, null, null, 'Remembered phone not recognised or expired');
    return false;
  end if;
  insert into private.trusted_sessions (session_id, user_id, phone_id) values (rls.session_id(), v_uid, v_phone)
  on conflict (session_id) do nothing;
  perform private.audit('sign_in', null, 'trusted_phones', v_phone::text, null, null, 'Signed in on a remembered phone');
  return true;
end;
$$;

-- Forget every remembered phone (used by "Sign out everywhere", and by
-- the person in Password and sign-in code).
create or replace function public.forget_my_phones()
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); n int;
begin
  update private.trusted_phones set revoked_at = now() where user_id = v_uid and revoked_at is null;
  get diagnostics n = row_count;
  if n > 0 then perform private.audit('setting_change', null, 'trusted_phones', null, null, null, 'Forgot remembered phones'); end if;
  return n;
end;
$$;

create or replace function public.my_remembered_phones()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'created_at', created_at, 'expires_at', expires_at) order by created_at desc), '[]')
    from private.trusted_phones where user_id = auth.uid() and revoked_at is null and expires_at > now()
$$;

-- ---------------------------------------------------------------
-- 2. Inactivity: students get their own time; drivers on route
-- ---------------------------------------------------------------
alter table public.school_settings
  add column timeout_student_minutes integer not null default 1440 check (timeout_student_minutes between 15 and 43200);

-- Is a route this driver drives running right now? The app does not sign
-- a driver out for inactivity while it is.
create or replace function public.driver_on_route()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.bus_trips t
                  where t.status = 'active' and t.service_date = private.today_jm() and rls.drives_trip(t.id))
$$;

-- my_context: per-role sign-out times, the authenticator rules per role,
-- and whether this sign-in is on a remembered phone.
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
                  'attendance_alert_percent', ss.attendance_alert_percent,
                  'timeout_minutes', case when m.role = 'school_admin' then ss.timeout_admin_minutes
                                          when m.role in ('teacher', 'driver') then ss.timeout_staff_minutes
                                          when m.role = 'student' then ss.timeout_student_minutes
                                          else ss.timeout_family_minutes end,
                  'timeout_sensitive_minutes', ss.timeout_sensitive_minutes) end,
               -- 'every_sign_in': the code each time; 'once_per_phone': drivers, remembered 30 days.
               'needs_mfa', m.role in ('school_admin', 'ministry_viewer', 'teacher', 'driver') or cardinality(m.capabilities) > 0,
               'mfa_rule', case when m.role = 'driver' and cardinality(m.capabilities) = 0 then 'once_per_phone'
                                when m.role in ('school_admin', 'ministry_viewer', 'teacher') or cardinality(m.capabilities) > 0 then 'every_sign_in'
                                else 'optional' end)
             order by s.name, m.role)
        from public.memberships m
        left join public.schools s on s.id = m.school_id
        left join public.school_settings ss on ss.school_id = m.school_id
       where m.user_id = v_uid and m.active and m.deleted_at is null
         and (s.id is null or s.deleted_at is null)), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------
-- 3. Our own rate limits on every change made through the API
-- ---------------------------------------------------------------
-- Supabase's API (PostgREST) runs this before every request. Reads run in
-- a read-only transaction and are not counted. Every change (a write
-- function) is counted per person, or per internet address when signed
-- out. Some functions have a tighter limit of their own.
create table private.rate_limit_rules (
  fn text primary key,
  max_hits int not null check (max_hits > 0),
  per interval not null
);
insert into private.rate_limit_rules (fn, max_hits, per) values
  ('*',                         120, interval '1 minute'),   -- any change, per person (GUESS, generous)
  ('raise_sos',                   5, interval '10 minutes'),
  ('void_payment',               20, interval '1 day'),
  ('record_payment',            200, interval '1 hour'),
  ('report_incident',            30, interval '1 hour'),
  ('add_counsellor_note',        60, interval '1 hour'),
  ('release_marks',              60, interval '1 hour'),
  ('set_grading_scale',          30, interval '1 hour'),
  ('set_incident_categories',    30, interval '1 hour'),
  ('set_absence_photos',         20, interval '1 hour'),
  ('use_remembered_phone',       10, interval '1 hour'),
  ('remember_this_phone',        10, interval '1 day'),
  ('save_push_subscription',     20, interval '1 day'),
  ('update_my_profile',          20, interval '1 hour'),
  ('give_consent',               30, interval '1 hour'),
  ('withdraw_consent',           30, interval '1 hour'),
  ('moderate_message',          100, interval '1 hour'),
  ('admin_change_mark',         200, interval '1 hour'),
  ('correct_attendance',        200, interval '1 hour'),
  ('update_data_request',       100, interval '1 hour');

-- Its own small schema, so the private schema stays closed to the API roles.
create schema api_guard;
revoke all on schema api_guard from public;
grant usage on schema api_guard to anon, authenticated;

create or replace function api_guard.pre_request()
returns void language plpgsql security definer set search_path = ''
as $$
declare v_path text; v_fn text; v_subject text; r record;
begin
  -- Reads (read-only transactions) are not counted.
  if current_setting('transaction_read_only', true) = 'on' then return; end if;
  v_path := coalesce(current_setting('request.path', true), '');
  v_subject := coalesce(auth.uid()::text, 'ip:' || coalesce(host(private.request_ip()), 'unknown'));
  select max_hits, per into r from private.rate_limit_rules where fn = '*';
  if found then perform private.hit_rate_limit('api_writes', v_subject, r.max_hits, r.per); end if;
  if v_path like '/rpc/%' then
    v_fn := substr(v_path, 6);
    select max_hits, per into r from private.rate_limit_rules where fn = v_fn;
    if found then perform private.hit_rate_limit(left('fn_' || v_fn, 40), v_subject, r.max_hits, r.per); end if;
  end if;
end;
$$;
revoke all on function api_guard.pre_request() from public;
grant execute on function api_guard.pre_request() to anon, authenticated;
alter role authenticator set pgrst.db_pre_request = 'api_guard.pre_request';
notify pgrst, 'reload config';

-- ---------------------------------------------------------------
-- 4. Absence-note photos: attorney sign-off, then each school's admin
-- ---------------------------------------------------------------
alter table public.app_settings
  add column absence_photos_attorney_signoff_at timestamptz,
  add column absence_photos_attorney_signoff_by text;

create or replace function public.absence_photos_enabled(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select absence_photos_attorney_signoff_at is not null from public.app_settings where id)
     and coalesce((select feature_absence_photos from public.school_settings where school_id = p_school), false)
$$;

-- For the school admin's settings page.
create or replace function public.absence_photos_status(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'attorney_signed_off', (select absence_photos_attorney_signoff_at is not null from public.app_settings where id),
    'on', public.absence_photos_enabled(p_school));
end;
$$;

-- Only the school admin, and switching ON only after the attorney's sign-off.
create or replace function public.set_absence_photos(p_school uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_old boolean;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_on and not (select absence_photos_attorney_signoff_at is not null from public.app_settings where id) then
    perform private.fail('feature_off', 'Photos can be switched on only after the attorney has reviewed them.');
  end if;
  select feature_absence_photos into v_old from public.school_settings where school_id = p_school for update;
  if not found then perform private.fail('not_found'); end if;
  update public.school_settings set feature_absence_photos = coalesce(p_on, false) where school_id = p_school;
  perform private.audit('setting_change', p_school, 'school_settings', p_school::text,
                        jsonb_build_object('feature_absence_photos', v_old), jsonb_build_object('feature_absence_photos', coalesce(p_on, false)),
                        case when p_on then 'Absence-note photos switched on' else 'Absence-note photos switched off' end);
  return coalesce(p_on, false);
end;
$$;

-- ---------------------------------------------------------------
-- 5. Web push: devices that asked for lock-screen alerts
-- ---------------------------------------------------------------
-- The table public.push_subscriptions exists since Stage 2 (read rule: own rows only).
alter table public.push_subscriptions
  add constraint push_subscriptions_sizes check (char_length(endpoint) <= 1000
    and char_length(p256dh) between 20 and 200 and char_length(auth_secret) between 10 and 100);

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid;
begin
  begin
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_secret, user_agent)
    values (v_uid, p_endpoint, p_p256dh, p_auth, private.request_device())
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh,
                                         auth_secret = excluded.auth_secret, user_agent = excluded.user_agent
    returning id into v_id;
  exception when check_violation or not_null_violation then
    perform private.fail('invalid_input', 'This device could not be set up for alerts.');
  end;
  -- At most 10 devices per person: drop the oldest.
  delete from public.push_subscriptions where user_id = v_uid
     and id not in (select id from public.push_subscriptions where user_id = v_uid order by created_at desc limit 10);
  return v_id;
end;
$$;

create or replace function public.remove_push_subscription(p_endpoint text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  delete from public.push_subscriptions where user_id = v_uid and endpoint = p_endpoint;
  return found;
end;
$$;

-- ---------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------
revoke all on function public.remember_this_phone(text), public.use_remembered_phone(text), public.forget_my_phones(),
  public.my_remembered_phones(), public.driver_on_route(), public.absence_photos_status(uuid),
  public.set_absence_photos(uuid, boolean), public.save_push_subscription(text, text, text),
  public.remove_push_subscription(text) from public, anon;
grant execute on function public.remember_this_phone(text), public.use_remembered_phone(text), public.forget_my_phones(),
  public.my_remembered_phones(), public.driver_on_route(), public.absence_photos_status(uuid),
  public.set_absence_photos(uuid, boolean), public.save_push_subscription(text, text, text),
  public.remove_push_subscription(text) to authenticated;
revoke all on function rls.session_id(), rls.on_trusted_phone(), rls.role_verified(public.member_role) from public, anon;
grant execute on function rls.session_id(), rls.on_trusted_phone(), rls.role_verified(public.member_role) to authenticated;
