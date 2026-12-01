-- 20261201001200_maintenance.sql
-- Housekeeping so the free-tier database (500 MB) does not fill up and time-based rules run
-- on their own:
--   * site_event_daily: website events older than 90 days are rolled up into one row per day,
--     event, branch and detail (product / category / finish / step / path) and the raw rows
--     are deleted. Reports keep their funnel and "top products & finishes" for every day.
--   * scheduled jobs (pg_cron, free, built into Supabase): expire sent quotes past their
--     valid-until date every night, roll up old website events, prune rate-limit hits, and
--     every hour remove abandoned website photo uploads (cleanup-quote-photos Edge Function).
--     If pg_cron is not available the migration carries on; turn it on in Dashboard >
--     Database > Extensions and re-run the block at the end of this file, or call
--     public.expire_quotes() when the dashboard loads (it is safe to call any time).
-- The audit log is never pruned: it is the record of every money, price and stock change.

create table public.site_event_daily (
  day date not null,                      -- Jamaica date
  name text not null,
  branch_slug text not null default '',
  detail text not null default '',        -- props.product / category / finish / step / path, if any
  events int not null check (events >= 0),
  sessions int not null check (sessions >= 0),  -- distinct browser sessions that day (per row)
  primary key (day, name, branch_slug, detail)
);
comment on table public.site_event_daily is 'Daily totals of anonymous website events older than 90 days (raw rows are removed after rolling up).';

alter table public.site_event_daily enable row level security;
revoke all on public.site_event_daily from anon, authenticated;
grant select on public.site_event_daily to authenticated;
create policy site_event_daily_select on public.site_event_daily for select to authenticated
  using ((select app.is_all_branch()) or (select app.managed_branch()) is not null);

-- Roll up (and remove) raw website events older than p_keep_days. Returns rows removed.
create or replace function app.rollup_site_events(p_keep_days int default 90) returns int
language plpgsql security definer set search_path = '' as $$
declare v_cut timestamptz; n int;
begin
  if p_keep_days is null or p_keep_days < 7 then raise exception 'Keep at least 7 days of raw events.' using errcode = '22023'; end if;
  v_cut := (app.jm_today() - p_keep_days)::timestamp at time zone 'America/Jamaica';
  insert into public.site_event_daily as d (day, name, branch_slug, detail, events, sessions)
  select (e.created_at at time zone 'America/Jamaica')::date, e.name, coalesce(e.branch_slug, ''),
         left(coalesce(e.props ->> 'product', e.props ->> 'category', e.props ->> 'finish', e.props ->> 'step', e.props ->> 'path', ''), 120),
         count(*), count(distinct e.session_id)
  from public.site_events e
  where e.created_at < v_cut and not e.is_sample
  group by 1, 2, 3, 4
  on conflict (day, name, branch_slug, detail)
  do update set events = d.events + excluded.events, sessions = d.sessions + excluded.sessions;
  delete from public.site_events where created_at < v_cut;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function app.rollup_site_events(int) from public, anon, authenticated;
grant execute on function app.rollup_site_events(int) to service_role;

-- Scheduled jobs (times are UTC; Jamaica is UTC-5 all year: 05:05 UTC = 00:05 in Jamaica).
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron not available (%): schedule skipped. Enable it in Database > Extensions.', sqlerrm;
    return;
  end;
  perform cron.schedule('hs-expire-quotes', '5 5 * * *', 'select public.expire_quotes()');
  perform cron.schedule('hs-rollup-site-events', '20 5 * * *', 'select app.rollup_site_events(90)');
  perform cron.schedule('hs-prune-rate-hits', '35 * * * *', $job$delete from app.rate_hits where at < now() - interval '1 day'$job$);

  -- Hourly: delete website photo uploads (quote-photos/incoming/) older than 24 hours that no
  -- quote uses, through the cleanup-quote-photos Edge Function (files must be deleted with the
  -- storage API, not from SQL). Needs pg_net and one Vault secret, project_url (your project's
  -- https://<ref>.supabase.co address, not a key; see supabase/README.md). Until it exists the
  -- job does nothing.
  begin
    create extension if not exists pg_net with schema extensions;
  exception when others then
    raise notice 'pg_net not available (%): photo cleanup not scheduled.', sqlerrm;
    return;
  end;
  perform cron.schedule('hs-cleanup-quote-photos', '50 * * * *', $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/cleanup-quote-photos',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb)
    where exists (select 1 from vault.decrypted_secrets where name = 'project_url')
  $job$);
end $$;
