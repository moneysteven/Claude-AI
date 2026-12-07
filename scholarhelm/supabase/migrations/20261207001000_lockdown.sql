-- ScholarHelm JA - migration 1000: lock everything down.
--
-- 1. Row Level Security is switched ON for EVERY table in public.
--    With RLS on and no policies, nobody using the browser key can
--    read or write anything. Stage 3 adds narrow read policies.
--    (Not FORCE: the table owner, used only by migrations and
--    reviewed server functions, is not subject to RLS. Browser roles
--    always are.)
-- 2. All table privileges are removed from the browser roles (anon =
--    signed out, authenticated = signed in). Supabase grants these by
--    default; we take them away so the browser can never INSERT,
--    UPDATE or DELETE directly. Writes go through server functions.
-- 3. Future tables do not get those default grants either.
-- 4. The production switch can only be turned on when every
--    "Before real data" check is confirmed and no demo data exists.

do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;
revoke all on all functions in schema private from anon, authenticated, public;
revoke usage on schema private from anon, authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;
-- Postgres lets EVERYONE (PUBLIC) run every new function by default,
-- and a per-schema rule cannot undo that, so it is switched off for
-- the whole database here. (Found by the Stage 3 tests.)
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------
-- Production switch guard
-- ---------------------------------------------------------------
create or replace function private.guard_live_mode()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  missing text;
begin
  if new.live_mode and not old.live_mode then
    select string_agg(key, ', ' order by key) into missing
      from public.go_live_checks where confirmed_at is null;
    if missing is not null then
      raise exception 'Live mode refused. Unconfirmed BEFORE-REAL-DATA checks: %', missing;
    end if;
    if exists (select 1 from public.schools where is_demo) then
      raise exception 'Live mode refused. Demo schools still exist; remove the demo seed first.';
    end if;
    if exists (select 1 from public.profiles where is_demo) then
      raise exception 'Live mode refused. Demo accounts still exist; remove the demo seed first.';
    end if;
    if new.live_mode_changed_by is null or char_length(new.live_mode_changed_by) < 3 then
      raise exception 'Live mode refused. Record who turned it on in live_mode_changed_by.';
    end if;
    new.live_mode_changed_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger app_settings_guard before update on public.app_settings
  for each row execute function private.guard_live_mode();

create or replace function private.app_settings_single_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'app_settings has exactly one row; % is not allowed', tg_op;
end;
$$;
create trigger app_settings_no_delete before delete on public.app_settings
  for each row execute function private.app_settings_single_row();

-- Once live, demo schools and demo accounts cannot be added.
create or replace function private.block_demo_when_live()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_demo and (select live_mode from public.app_settings where id) then
    raise exception 'Demo data cannot be added while live mode is on.';
  end if;
  return new;
end;
$$;
create trigger schools_block_demo before insert or update on public.schools
  for each row execute function private.block_demo_when_live();
create trigger profiles_block_demo before insert or update on public.profiles
  for each row execute function private.block_demo_when_live();

revoke all on all functions in schema private from anon, authenticated, public;
