-- ScholarHelm JA - local test shim (NOT used on Supabase).
-- Recreates the small parts of a Supabase database that our migrations
-- rely on, so they can be tested on a plain PostgreSQL 15/16:
--   * the browser roles anon and authenticated, and service_role;
--   * the auth schema with auth.users and auth.uid();
--   * Supabase's default grants on new public tables (which our
--     lockdown migration must remove).
-- It is an approximation. The real test is running the migrations on
-- a free Supabase project (steps in docs/stage-2/STAGE-2-NOTES.md).

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$$;

grant usage on schema public to anon, authenticated, service_role;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  phone text,
  created_at timestamptz not null default now()
);

-- Supabase reads the signed-in user from the request's JWT claims.
create or replace function auth.uid() returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create or replace function auth.jwt() returns jsonb
language sql stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

-- Supabase's default: every new table in public is granted to the
-- browser roles. Our lockdown migration has to undo this.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
