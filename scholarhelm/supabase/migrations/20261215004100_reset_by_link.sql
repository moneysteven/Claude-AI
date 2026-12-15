-- ScholarHelm JA - security v3, feature 2: password reset by emailed link.
--
-- Owner, 15 December 2026: Supabase Auth's own reset email (a link with
-- token_hash, sent through custom SMTP with Resend), a set-new-password
-- page, and afterwards every other sign-in is ended. This replaces the
-- step 3 reset with a typed 6-digit code (the `reset` Edge Function).
--
-- 1. The old code path is retired: reset_code_cancel goes, and the
--    reset kind is no longer counted by code_try_check / code_try_record
--    (the PIN and set-up codes still are).
-- 2. sign_out_other_devices(): after the new password is saved, every
--    other sign-in of the person ends on the server (refresh tokens stop
--    working at once), with their trusted devices and unlock keys. The
--    trusted devices are forgotten too: whoever reset the password may
--    have had reason to think someone else had it.

drop function if exists public.reset_code_cancel(text);
delete from private.code_tries where kind = 'reset';

create or replace function public.code_try_check(p_kind text, p_subject text)
returns int language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_kind not in ('pin', 'setup') or p_subject is null then perform private.fail('invalid_input'); end if;
  return private.code_try_wait(p_kind, p_subject);
end;
$$;

create or replace function public.code_try_record(p_kind text, p_subject text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if p_kind not in ('pin', 'setup') or p_subject is null then perform private.fail('invalid_input'); end if;
  if p_ok then
    perform private.code_try_ok(p_kind, p_subject);
    return jsonb_build_object('failures', 0, 'wait_seconds', 0, 'new_code_needed', false);
  end if;
  return private.code_try_failed(p_kind, p_subject);
end;
$$;
revoke all on function public.code_try_check(text, text), public.code_try_record(text, text, boolean) from public, anon, authenticated;
grant execute on function public.code_try_check(text, text), public.code_try_record(text, text, boolean) to service_role;

create or replace function public.sign_out_other_devices()
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_sid uuid := rls.session_id(); n int; s record;
begin
  if v_sid is null then perform private.fail('invalid_input'); end if;
  perform private.hit_rate_limit('sign_out_others', v_uid::text, 20, interval '1 hour');
  for s in select id from auth.sessions where user_id = v_uid and id <> v_sid loop
    perform private.forget_device_of_session(s.id);
  end loop;
  update private.trusted_phones set revoked_at = now()
   where user_id = v_uid and kind = 'remembered' and revoked_at is null
     and id not in (select phone_id from private.trusted_sessions where session_id = v_sid);
  delete from auth.sessions where user_id = v_uid and id <> v_sid;
  get diagnostics n = row_count;
  perform private.audit('sign_out', null, 'auth.sessions', null, null, null, format('Signed out of other devices after a new password (%s sign-ins)', n));
  return n;
end;
$$;
revoke all on function public.sign_out_other_devices() from public, anon;
grant execute on function public.sign_out_other_devices() to authenticated;
