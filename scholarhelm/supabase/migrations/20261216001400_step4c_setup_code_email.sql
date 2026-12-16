-- Step 4c (owner, Wednesday 16 December 2026, "whats not done yet do them"):
-- sending a set-up code by email, through Resend, from the
-- `send-setup-code` Edge Function. Off until the owner sets the Resend key
-- and a sender address as Edge Function secrets.
--
-- The code is shown to the admin once; the database keeps only its hash.
-- To email it, the admin's app sends the set-up id and the code back to
-- the Edge Function, which asks this function (as the admin) whether the
-- code is right for that set-up. The email can only go to the address the
-- account signs in with, so the function cannot be used to send anything
-- to anyone else. The code itself is never stored or logged.

create or replace function public.setup_code_for_email(p_setup uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s private.account_setups;
begin
  select * into v_s from private.account_setups where id = p_setup;
  if v_s.id is null or not rls.is_admin(v_s.school_id) then perform private.fail('not_allowed'); end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('setup_code_email', v_uid::text, 60, interval '1 hour');
  if v_s.kind = 'student' or v_s.login_email like '%.invalid' then
    perform private.fail('invalid_input', 'Students have no email address. Print their slip or hand the code over in person.');
  end if;
  if v_s.user_id is null or v_s.used_at is not null or v_s.voided_at is not null or v_s.expires_at <= now()
     or v_s.code_hash is distinct from private.setup_code_hash(v_s.id, p_code) then
    perform private.fail('not_allowed', 'This code cannot be sent. Make a new code from People.');
  end if;
  perform private.audit('update', v_s.school_id, 'account_setups', v_s.id::text, null, jsonb_build_object('sent_by', 'email'),
    'Set-up code sent by email');
  return jsonb_build_object('email', v_s.login_email, 'first_name', v_s.first_name,
    'school', (select name from public.schools where id = v_s.school_id), 'expires_at', v_s.expires_at);
end;
$$;

revoke all on function public.setup_code_for_email(uuid, text) from public, anon;
grant execute on function public.setup_code_for_email(uuid, text) to authenticated;
