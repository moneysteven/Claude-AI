-- ScholarHelm JA - REMOVE THE DEMO SEED.
--
-- Deletes the demo school, every row that belongs to it, and every demo
-- account (profiles marked is_demo and their sign-in records). Run it
-- before real data: the live-mode switch refuses to turn on while any
-- demo school or demo account exists.
--
-- The audit log is append-only. Its entries about the demo school are
-- deleted here too, because they hold fake names, and this is the one
-- place that is allowed to do it. It runs as the database owner with
-- triggers paused, inside one transaction: all or nothing.

begin;
set local session_replication_role = replica;   -- pauses triggers and foreign-key checks for this transaction only

do $$
declare t record; v_schools uuid[]; v_users uuid[]; n bigint;
begin
  if (select live_mode from public.app_settings where id) then
    raise exception 'Live mode is on. Demo data cannot exist on a live system; nothing to do here.';
  end if;
  select coalesce(array_agg(id), '{}') into v_schools from public.schools where is_demo;
  select coalesce(array_agg(id), '{}') into v_users from public.profiles where is_demo;

  -- Files the demo stored (for example a test photo of an absence note).
  -- Their paths start with the school's id. Deleting the records makes the
  -- files unreachable through the app. The stored bytes themselves may stay
  -- in Supabase's file store: on a hosted project, also empty the buckets
  -- (Dashboard > Storage > each bucket > select all > Delete).
  delete from storage.objects where split_part(name, '/', 1) = any (select x::text from unnest(v_schools) x);

  -- Every public table with a school_id: delete the demo school's rows.
  for t in
    select c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace ns on ns.oid = c.relnamespace
     where ns.nspname = 'public' and c.relkind = 'r' and c.relname <> 'schools'
       and exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = c.oid and a.attname = 'school_id' and not a.attisdropped)
  loop
    execute format('delete from public.%I where school_id = any ($1)', t.relname) using v_schools;
    get diagnostics n = row_count;
    if n > 0 then raise notice 'Removed % demo rows from %', n, t.relname; end if;
  end loop;

  -- Rows linked to demo people rather than to the school.
  delete from public.ministry_scopes where membership_id in (select id from public.memberships where user_id = any (v_users));
  delete from public.memberships where user_id = any (v_users);
  delete from public.notifications where user_id = any (v_users);
  delete from public.push_subscriptions where user_id = any (v_users);
  -- Checkpoint 4: My Bus Zone and the bus switch belong to the account.
  delete from public.bus_zones where user_id = any (v_users);
  delete from public.bus_prefs where user_id = any (v_users);
  -- Stage 2, Checkpoint 3: alert choices and quiet hours belong to the account.
  delete from public.notification_prefs where user_id = any (v_users);
  -- Rate-limit counters keyed by a demo school or demo person (so a reloaded demo starts fresh).
  delete from public.rate_limit_counters
   where subject in (select unnest(v_schools)::text union all select unnest(v_users)::text);
  delete from public.audit_log where actor_user_id = any (v_users);
  -- Private rows. Foreign keys are paused here, so "on delete cascade"
  -- does not run: without these lines a reloaded demo (same ids) found the
  -- old remembered phones and PIN wrapping keys still in place.
  delete from private.trusted_phones where user_id = any (v_users);
  delete from private.trusted_sessions where user_id = any (v_users);
  delete from private.uploads where user_id = any (v_users) or school_id = any (v_schools);
  delete from private.record_watch_alerts where user_id = any (v_users) or school_id = any (v_schools);
  delete from private.account_setups where user_id = any (v_users) or school_id = any (v_schools);
  -- 28 December 2026: wrong-try counters of demo parents adding a child.
  delete from private.link_tries where subject in (select 'parent:' || x::text from unnest(v_users) x);
  -- Friday 1 January 2027: replaced school ID codes (hashes only) of the demo schools.
  delete from private.retired_id_codes where school_id = any (v_schools);
  delete from public.privacy_notices where body_md like '**DEMO privacy notice%';
  delete from public.profiles where id = any (v_users);
  delete from auth.mfa_factors where user_id = any (v_users);
  delete from auth.sessions where user_id = any (v_users);
  delete from auth.identities where user_id = any (v_users);
  delete from auth.users where id = any (v_users);
  delete from public.schools where id = any (v_schools);

  raise notice 'Demo removed: % school(s), % account(s).', cardinality(v_schools), cardinality(v_users);
end;
$$;

commit;
