-- ScholarHelm JA - migration 1900: final check of who may run which
-- function. Runs last so it covers every function created before it.
-- Rule: no function is runnable by PUBLIC or by signed-out visitors,
-- except the two status functions. Signed-in users keep only the
-- functions granted to them by name in migrations 1400 to 1800.

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema rls from public, anon;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function public.app_status(), public.current_privacy_notice(uuid) to anon;

-- Server-only functions (called by Edge Functions with the service key).
revoke execute on function public.auth_attempt_check(text), public.auth_attempt_record(text, boolean, text)
  from authenticated;
