-- ScholarHelm JA - migration 1300: the automatic audit trail, error
-- codes, rate limits and other shared guards used by every server
-- function.

-- ---------------------------------------------------------------
-- Errors. SQLSTATE 'PTnnn' makes the Supabase API answer with HTTP
-- status nnn. The message is a short code the app translates into
-- plain words; details never include other people's data.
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
      when 'outside_school_hours' then 'PT403'
      when 'feature_off' then 'PT403'
      when 'not_found' then 'PT404'
      when 'conflict' then 'PT409'
      when 'rate_limited' then 'PT429'
      else 'PT400'
    end;
end;
$$;

create or replace function private.require_signed_in()
returns uuid language plpgsql stable set search_path = ''
as $$
declare v uuid := auth.uid();
begin
  if v is null then perform private.fail('not_signed_in'); end if;
  return v;
end;
$$;

create or replace function private.require_mfa()
returns void language plpgsql stable set search_path = ''
as $$
begin
  if not rls.aal2() then perform private.fail('mfa_required', 'Sign in again with your authenticator app.'); end if;
end;
$$;

-- Text checks used by many functions: trims, rejects empty or too long.
create or replace function private.clean_text(p_value text, p_field text, p_min int, p_max int)
returns text language plpgsql immutable set search_path = ''
as $$
declare v text := btrim(coalesce(p_value, ''));
begin
  if char_length(v) < p_min or char_length(v) > p_max then
    perform private.fail('invalid_input', format('%s must be %s to %s characters.', p_field, p_min, p_max));
  end if;
  return nullif(v, '');
end;
$$;

-- ---------------------------------------------------------------
-- Rate limits: fixed windows per bucket and subject.
-- ---------------------------------------------------------------
create or replace function private.hit_rate_limit(p_bucket text, p_subject text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / extract(epoch from p_window)) * extract(epoch from p_window));
  v_hits int;
begin
  insert into public.rate_limit_counters as c (bucket, subject, window_start, hits)
  values (p_bucket, p_subject, v_start, 1)
  on conflict (bucket, subject, window_start) do update set hits = c.hits + 1
  returning hits into v_hits;
  if v_hits > p_max then
    perform private.fail('rate_limited', 'Too many requests. Please wait a little and try again.');
  end if;
end;
$$;

-- ---------------------------------------------------------------
-- Request details for the audit log (set by the Supabase API).
-- ---------------------------------------------------------------
create or replace function private.request_device()
returns text language sql stable set search_path = ''
as $$
  select left(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', 200)
$$;

create or replace function private.request_ip()
returns inet language plpgsql stable set search_path = ''
as $$
declare v text;
begin
  v := split_part(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ',', 1);
  return nullif(btrim(v), '')::inet;
exception when others then
  return null;
end;
$$;

-- Writes one audit row. Used by the trigger and by functions that
-- record reads, exports and sign-ins.
create or replace function private.audit(
  p_action public.audit_action, p_school uuid, p_table text, p_row text,
  p_old jsonb default null, p_new jsonb default null, p_note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_log (school_id, actor_user_id, actor_role, action, table_name, row_id,
                                old_data, new_data, device, ip, note)
  values (p_school, auth.uid(), coalesce(auth.jwt() ->> 'role', current_user), p_action, p_table, p_row,
          p_old, p_new, private.request_device(), private.request_ip(),
          left(coalesce(p_note, nullif(current_setting('app.change_reason', true), '')), 500));
end;
$$;

-- Trigger: every INSERT, UPDATE and DELETE on a data table is logged
-- with the old and new values. Secret columns are never copied.
create or replace function private.write_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_action public.audit_action;
  v_hidden text[] := array['body_ciphertext', 'code_hash', 'auth_secret', 'p256dh', 'original_body'];
begin
  v_old := v_old - v_hidden;
  v_new := v_new - v_hidden;
  v_action := case
    when tg_op = 'INSERT' then 'create'
    when tg_op = 'DELETE' then 'delete'
    when v_old ? 'deleted_at' and (v_old ->> 'deleted_at') is null and (v_new ->> 'deleted_at') is not null then 'delete'
    when v_old ? 'deleted_at' and (v_old ->> 'deleted_at') is not null and (v_new ->> 'deleted_at') is null then 'restore'
    else 'update' end::public.audit_action;
  perform private.audit(
    v_action,
    nullif(v_row ->> 'school_id', '')::uuid,
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'key',
             concat_ws(':', v_row ->> 'homework_id', v_row ->> 'notice_id', v_row ->> 'broadcast_id',
                       v_row ->> 'message_id', v_row ->> 'student_id', v_row ->> 'user_id',
                       v_row ->> 'school_id', v_row ->> 'data_kind')),
    v_old, v_new);
  return null;
end;
$$;

-- Attach the audit trigger to every data table except the log itself,
-- the counters and the live bus position (updated every few seconds;
-- trips, stops and check-ons are logged instead).
do $$
declare t record;
begin
  for t in
    select tablename from pg_tables
     where schemaname = 'public'
       and tablename not in ('audit_log', 'rate_limit_counters', 'sign_in_attempts', 'bus_positions', 'notifications')
  loop
    execute format('create trigger zz_audit after insert or update or delete on public.%I
                    for each row execute function private.write_audit()', t.tablename);
  end loop;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
