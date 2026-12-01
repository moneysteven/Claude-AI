-- Website: batched anonymous events (one request per flush instead of one per event).
-- public.log_site_events(events jsonb) takes an array of {"name": text, "props": object}
-- (at most 20 per call; extra entries are ignored) and logs each through the existing
-- app.log_site_event(), so the same whitelist, personal-data stripping and rate limits apply.
-- Returns the number of events stored. SECURITY INVOKER wrapper, like the other public RPCs.
-- Idempotent: CREATE OR REPLACE only.

create or replace function public.log_site_events(events jsonb)
returns integer
language plpgsql volatile security invoker set search_path = '' as $$
declare
  e jsonb;
  stored int := 0;
  seen int := 0;
begin
  if events is null or jsonb_typeof(events) <> 'array' then
    return 0;
  end if;
  for e in select value from jsonb_array_elements(events) loop
    exit when seen >= 20;
    seen := seen + 1;
    continue when jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'name') <> 'string';
    if app.log_site_event(e ->> 'name', coalesce(e -> 'props', '{}'::jsonb)) then
      stored := stored + 1;
    end if;
  end loop;
  return stored;
end $$;

revoke all on function public.log_site_events(jsonb) from public;
grant execute on function public.log_site_events(jsonb) to anon, authenticated, service_role;

comment on function public.log_site_events(jsonb) is
  'Website: batch of anonymous events [{name, props}] (max 20), each logged via app.log_site_event (same whitelist, PII stripping and rate limits). Returns the count stored.';
