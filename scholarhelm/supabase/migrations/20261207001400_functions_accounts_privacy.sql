-- ScholarHelm JA - migration 1400: server functions for the app
-- status, the signed-in user's context and devices, profile changes,
-- consent, data requests, and the sign-in lockout used by the
-- auth-sign-in Edge Function.
-- Every function: SECURITY DEFINER with an empty search_path, reads
-- the caller from the verified token, checks rights, validates input.

-- ---------------------------------------------------------------
-- App status: demo banner (anyone, even signed out)
-- ---------------------------------------------------------------
create or replace function public.app_status()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'live_mode', a.live_mode,
    'banner', case when a.live_mode then null else a.demo_banner_text end)
  from public.app_settings a where a.id
$$;

-- ---------------------------------------------------------------
-- The signed-in user's memberships and the settings the app needs.
-- ---------------------------------------------------------------
create or replace function public.my_context()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  return jsonb_build_object(
    'user_id', v_uid,
    'mfa', rls.aal2(),
    'app', public.app_status(),
    'profile', (select jsonb_build_object('first_name', p.first_name, 'last_name', p.last_name,
                                          'email', p.email, 'phone', p.phone)
                  from public.profiles p where p.id = v_uid),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
               'membership_id', m.id, 'role', m.role, 'capabilities', m.capabilities, 'title', m.title,
               'school', case when s.id is null then null else jsonb_build_object(
                  'id', s.id, 'name', s.name, 'short_code', s.short_code, 'parish', s.parish, 'is_demo', s.is_demo) end,
               'settings', case when ss.school_id is null then null else jsonb_build_object(
                  'messaging_opens', ss.messaging_opens, 'messaging_closes', ss.messaging_closes,
                  'messaging_weekdays', ss.messaging_weekdays, 'feature_bus', ss.feature_bus,
                  'feature_canteen', ss.feature_canteen, 'feature_sms', ss.feature_sms,
                  'feature_online_payments', ss.feature_online_payments,
                  'timeout_minutes', case when m.role = 'school_admin' then ss.timeout_admin_minutes
                                          when m.role in ('teacher', 'driver') then ss.timeout_staff_minutes
                                          else ss.timeout_family_minutes end,
                  'timeout_sensitive_minutes', ss.timeout_sensitive_minutes) end,
               'needs_mfa', m.role in ('school_admin', 'ministry_viewer') or cardinality(m.capabilities) > 0)
             order by s.name, m.role)
        from public.memberships m
        left join public.schools s on s.id = m.school_id
        left join public.school_settings ss on ss.school_id = m.school_id
       where m.user_id = v_uid and m.active and m.deleted_at is null
         and (s.id is null or s.deleted_at is null)), '[]'::jsonb));
end;
$$;

create or replace function public.update_my_profile(p_first_name text, p_last_name text, p_phone text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_phone text;
begin
  v_phone := nullif(regexp_replace(coalesce(p_phone, ''), '[\s()-]', '', 'g'), '');
  if v_phone is not null and v_phone ~ '^[0-9]{10}$' then v_phone := '+1' || v_phone; end if;
  if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    perform private.fail('invalid_input', 'Enter a phone number like 876 555 0101.');
  end if;
  update public.profiles
     set first_name = private.clean_text(p_first_name, 'First name', 1, 60),
         last_name = private.clean_text(p_last_name, 'Last name', 1, 60),
         phone = v_phone
   where id = v_uid;
end;
$$;

-- ---------------------------------------------------------------
-- Signed-in devices (Supabase's own session records)
-- ---------------------------------------------------------------
create or replace function public.list_my_sessions()
returns table (session_id uuid, signed_in_at timestamptz, last_active_at timestamptz,
               device text, ip text, mfa boolean, is_this_device boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  return query
    select s.id, s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at),
           left(s.user_agent, 200), host(s.ip), s.aal::text = 'aal2',
           s.id::text = (auth.jwt() ->> 'session_id')
      from auth.sessions s
     where s.user_id = v_uid
     order by 3 desc;
end;
$$;

-- Signs out one other device. "Log out everywhere" is done by the app
-- with supabase.auth.signOut({ scope: 'global' }).
create or replace function public.end_my_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  delete from auth.sessions where id = p_session_id and user_id = v_uid;
  if not found then perform private.fail('not_found'); end if;
  perform private.audit('sign_out', null, 'auth.sessions', p_session_id::text, null, null, 'Signed out one device');
end;
$$;

-- ---------------------------------------------------------------
-- Privacy notice and consent
-- ---------------------------------------------------------------
create or replace function public.current_privacy_notice(p_school uuid default null)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', n.id, 'version', n.version, 'body_md', n.body_md,
                            'published_at', n.published_at, 'attorney_reviewed', n.attorney_reviewed)
    from public.privacy_notices n
   where n.published_at is not null and n.published_at <= now()
     and (n.school_id is null or n.school_id = p_school)
   order by (n.school_id is not null) desc, n.published_at desc
   limit 1
$$;

create or replace function public.give_consent(p_student_id uuid, p_notice_id uuid, p_purposes text[])
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid;
begin
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  v_school := rls.school_of_student(p_student_id);
  if not exists (select 1 from public.privacy_notices n where n.id = p_notice_id and n.published_at is not null
                   and (n.school_id is null or n.school_id = v_school)) then
    perform private.fail('invalid_input', 'That privacy notice is not available.');
  end if;
  if p_purposes is null or cardinality(p_purposes) = 0 or cardinality(p_purposes) > 20
     or exists (select 1 from unnest(p_purposes) x where x !~ '^[a-z_]{3,40}$') then
    perform private.fail('invalid_input', 'Choose what you agree to.');
  end if;
  insert into public.consents (school_id, student_id, guardian_user_id, privacy_notice_id, purposes)
  values (v_school, p_student_id, v_uid, p_notice_id, p_purposes)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.withdraw_consent(p_consent_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  update public.consents
     set withdrawn_at = now(), withdrawn_reason = private.clean_text(p_reason, 'Reason', 0, 500)
   where id = p_consent_id and guardian_user_id = v_uid and withdrawn_at is null
   returning school_id into v_school;
  if v_school is null then perform private.fail('not_found'); end if;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_school, m.user_id, 'consent_withdrawn', 'A parent withdrew consent',
         'Review what this means for the child''s records.', '/admin/privacy'
    from public.memberships m
   where m.school_id = v_school and m.role = 'school_admin' and m.active and m.deleted_at is null;
end;
$$;

-- ---------------------------------------------------------------
-- Data requests: see, correct or delete a child's data
-- ---------------------------------------------------------------
create or replace function public.submit_data_request(p_student_id uuid, p_kind public.data_request_kind, p_details text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid;
begin
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('data_request', v_uid::text, 5, interval '1 day');
  v_school := rls.school_of_student(p_student_id);
  -- due_on stays empty until the attorney confirms the legal deadline:
  -- [Owner to fill in: response deadline confirmed by attorney]
  insert into public.data_requests (school_id, student_id, requested_by, kind, details)
  values (v_school, p_student_id, v_uid, p_kind, private.clean_text(p_details, 'Details', 3, 2000))
  returning id into v_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_school, m.user_id, 'data_request', 'New data request from a parent', 'Open it to respond.', '/admin/privacy'
    from public.memberships m
   where m.school_id = v_school and m.role = 'school_admin' and m.active and m.deleted_at is null;
  return v_id;
end;
$$;

create or replace function public.update_data_request(p_request_id uuid, p_status public.data_request_status, p_outcome text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_requester uuid;
begin
  select school_id, requested_by into v_school, v_requester from public.data_requests where id = p_request_id;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  if p_status in ('completed', 'refused') and coalesce(btrim(p_outcome), '') = '' then
    perform private.fail('invalid_input', 'Write the outcome before closing the request.');
  end if;
  update public.data_requests
     set status = p_status,
         outcome = private.clean_text(p_outcome, 'Outcome', 0, 2000),
         assigned_to = coalesce(assigned_to, v_uid),
         closed_at = case when p_status in ('completed', 'refused', 'withdrawn') then now() end
   where id = p_request_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_school, v_requester, 'data_request_update', 'Your data request was updated',
          'Status: ' || replace(p_status::text, '_', ' '), '/privacy');
end;
$$;

-- ---------------------------------------------------------------
-- Sign-in lockout (called only by the auth-sign-in Edge Function,
-- which runs with the service key; never callable from a browser).
-- GUESS defaults: 5 failures in 15 minutes pauses the account for 15
-- minutes. They are constants here so they are easy to change.
-- ---------------------------------------------------------------
create or replace function public.auth_attempt_check(p_identifier_hash text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_fails int; v_last timestamptz;
begin
  if p_identifier_hash !~ '^[0-9a-f]{64}$' then perform private.fail('invalid_input'); end if;
  select count(*), max(at) into v_fails, v_last
    from public.sign_in_attempts a
   where a.identifier_hash = p_identifier_hash and not a.succeeded
     and a.at > now() - interval '15 minutes'
     and a.at > coalesce((select max(b.at) from public.sign_in_attempts b
                           where b.identifier_hash = p_identifier_hash and b.succeeded), '-infinity');
  if v_fails >= 5 then
    return jsonb_build_object('allowed', false,
      'retry_after_seconds', greatest(1, ceil(extract(epoch from (v_last + interval '15 minutes' - now())))::int));
  end if;
  return jsonb_build_object('allowed', true, 'failures', v_fails);
end;
$$;

create or replace function public.auth_attempt_record(p_identifier_hash text, p_succeeded boolean, p_ip text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_ip inet;
begin
  if p_identifier_hash !~ '^[0-9a-f]{64}$' then perform private.fail('invalid_input'); end if;
  begin v_ip := nullif(p_ip, '')::inet; exception when others then v_ip := null; end;
  insert into public.sign_in_attempts (identifier_hash, succeeded, ip) values (p_identifier_hash, p_succeeded, v_ip);
  insert into public.audit_log (action, table_name, row_id, ip, note)
  values (case when p_succeeded then 'sign_in' else 'sign_in_failed' end::public.audit_action,
          'auth', left(p_identifier_hash, 12), v_ip, 'identifier shown as hash prefix');
end;
$$;

-- ---------------------------------------------------------------
-- Who may run what
-- ---------------------------------------------------------------
grant execute on function public.app_status() to anon, authenticated;
grant execute on function public.current_privacy_notice(uuid) to anon, authenticated;
grant execute on function
  public.my_context(), public.update_my_profile(text, text, text),
  public.list_my_sessions(), public.end_my_session(uuid),
  public.give_consent(uuid, uuid, text[]), public.withdraw_consent(uuid, text),
  public.submit_data_request(uuid, public.data_request_kind, text),
  public.update_data_request(uuid, public.data_request_status, text)
to authenticated;
grant execute on function public.auth_attempt_check(text), public.auth_attempt_record(text, boolean, text) to service_role;
