-- =====================================================================================================================
-- Conroy CRM: full PostgreSQL 16 schema for all six phases.
-- Design date: 12 December 2026, revised after the design critic's review (same day). Read with ARCHITECTURE.md,
-- PERMISSIONS.md and THREAT-MODEL.md. PHASE-1-BRIEF.md lists the parts phase 1 builds.
--
-- How to run (once, on an empty database, as an admin role that may create roles and SET ROLE to them; locally: the
-- postgres OS user):
--   psql -v ON_ERROR_STOP=1 -d crm -f schema.sql
-- In the real build this file is cut into numbered migrations (server/db/migrations/0001_*.sql ...), one per phase,
-- by tools/cut-migrations.mjs. The build keeps this file as the reference; a test checks that the migrations produce
-- the same catalogue. How it is cut (PHASE-1-BRIEF.md §4): each PART header names its phase. Inside the phase-1 PARTs
-- (0-6, 11, 11b, 11d, 12, 13, 14), a comment line that starts with the marker "[from phase N]" puts the statements
-- that follow it, up to the next blank line, in migration N instead (they name tables or functions that arrive
-- later); the marker "[each phase]" marks catalogue-driven statements that every migration repeats (they skip what
-- already exists). SET ROLE, RESET ROLE and SET search_path are kept in every migration. So 0001 is the unmarked
-- statements of the phase-1 PARTs plus the "[each phase]" ones, unchanged and in file order. rls-proof.js section 30
-- cuts it that way, loads it alone on an empty database and compares its catalogue with this file's: the files scope
-- policy (PART 12j) is the one phase-1 object that differs, because 0001 makes its phase-1 form. It then loads the
-- rest on top and finds the whole catalogue equal.
--
-- Rules every table follows (see THREAT-MODEL.md T1-T4):
--   * Every business table has tenant_id uuid NOT NULL. Tenant = one business.
--   * Primary key is a random uuid. UNIQUE (tenant_id, id) exists on every table that others point to.
--   * Every reference between business tables is a composite foreign key (tenant_id, x_id), so a row can never point
--     at another business's row (Postgres checks foreign keys without row-level security).
--   * Row-level security is ENABLED and FORCED on every table with tenant_id. Without a sealed request context, no
--     rows.
--   * The request context (business, person, access level, permissions, scope) is made INSIDE the database (PART 5b):
--     from a session token the database checks itself, or from a statement signed by the server with a key that SQL
--     cannot read. It is sealed with an HMAC bound to the connection and the transaction. The app cannot pick a
--     business with set_config: a forged or copied context reads as "no context", so no rows.
--   * The database also checks who may change what inside a business (guard triggers and RESTRICTIVE policies,
--     PART 12): access levels, sessions, security settings, access rules, deletions and accounting.
--   * The app connects as crm_app: not superuser, not BYPASSRLS, owns nothing, cannot create objects (no CREATE on any
--     schema, no TEMP on the database).
--   * The security log lives in its own schema (crm_log) owned by crm_log_owner, a role no login belongs to, so not
--     even the deploy login (crm_migrator) can alter or re-chain it. Its chain head is anchored outside the database.
--   * Money is bigint in minor units (cents) plus a currency code. Dates without time are `date` in the business's
--     time zone. Moments are timestamptz (stored in UTC).
--   * Secret values (password hashes, TOTP secrets, QuickBooks tokens and company id, email bodies, assistant
--     conversations) are stored as AES-256-GCM envelopes "v1.<keyId>.<iv>.<ciphertext>.<tag>" made by the server.
--     The key is never in the database. Column names end in _enc.
-- =====================================================================================================================

\set ON_ERROR_STOP on

-- =====================================================================================================================
-- PART 0. Roles (cluster level, idempotent). Passwords are set out of band by the deploy script, never in this file.
-- On hosts where the admin is not a superuser (Supabase), the deploy script first grants the admin SET on the NOLOGIN
-- roles below so that this file can SET ROLE to them; that admin is the host-level residual risk (THREAT-MODEL §6).
-- =====================================================================================================================
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_owner') THEN
    CREATE ROLE crm_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;           -- owns the business tables; used only by migrations
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_auth') THEN
    CREATE ROLE crm_auth NOLOGIN NOSUPERUSER NOBYPASSRLS;            -- owns the sign-in and request-context functions
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_log_owner') THEN
    CREATE ROLE crm_log_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;       -- owns schema crm_log; NO login is a member
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_rw') THEN
    CREATE ROLE crm_rw NOLOGIN NOSUPERUSER NOBYPASSRLS;              -- group: the app's table privileges
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_scoped') THEN
    CREATE ROLE crm_scoped NOLOGIN NOSUPERUSER NOBYPASSRLS;          -- group: roles that get the access-scope policies
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_ai_reader') THEN
    CREATE ROLE crm_ai_reader NOLOGIN NOSUPERUSER NOBYPASSRLS;       -- SELECT-only, allow-listed columns (assistant)
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_app') THEN
    CREATE ROLE crm_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;   -- web requests
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_jobs') THEN
    CREATE ROLE crm_jobs LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;  -- background jobs
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_migrator') THEN
    CREATE ROLE crm_migrator LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;           -- deploy job only
  END IF;
  -- Maintenance login (monthly log retention): may run crm_log.purge_expired() and nothing else (critic #4).
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_maint') THEN
    CREATE ROLE crm_maint LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;
  END IF;
  -- Backups need BYPASSRLS (pg_dump as crm_app fails by design). Some managed hosts do not let the admin create it.
  -- Then the nightly dump runs as the host's admin role from the backup job only (ARCHITECTURE.md §12).
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_backup') THEN
    BEGIN
      CREATE ROLE crm_backup LOGIN NOSUPERUSER BYPASSRLS NOCREATEDB NOCREATEROLE;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'crm_backup not created (host does not allow BYPASSRLS); use the host admin role for dumps';
    END;
  END IF;
END
$roles$;

GRANT crm_rw     TO crm_app, crm_jobs;
GRANT crm_scoped TO crm_app, crm_jobs, crm_ai_reader;
GRANT crm_owner  TO crm_migrator;              -- deploys change business tables; crm_log and crm_auth stay out of reach
-- The app may switch to the reader role inside an assistant tool transaction (SET LOCAL ROLE crm_ai_reader),
-- but does not inherit its rights (PostgreSQL 16 grant options).
GRANT crm_ai_reader TO crm_app WITH INHERIT FALSE, SET TRUE;

ALTER ROLE crm_app  SET statement_timeout = '10s';
ALTER ROLE crm_app  SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE crm_app  SET lock_timeout = '5s';
ALTER ROLE crm_jobs SET statement_timeout = '120s';
ALTER ROLE crm_jobs SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE crm_maint SET statement_timeout = '600s';

-- No role may create objects: no TEMP on the database (temporary tables could shadow names), no CREATE on public.
-- Only the CRM's own logins may connect (critic #18). On Supabase the Data API is off (ARCHITECTURE.md §15.2), so no
-- platform role needs CONNECT; superusers and the host admin are not affected by this grant.
DO $db$
BEGIN
  EXECUTE format('REVOKE TEMPORARY ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('REVOKE CREATE ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('REVOKE CONNECT ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO crm_app, crm_jobs, crm_migrator, crm_maint', current_database());
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_backup') THEN
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO crm_backup', current_database());
  END IF;
END
$db$;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
-- Large objects sit outside row-level security and outside each business's files, so no CRM login may make one
-- (finding T7). The functions belong to the bootstrap superuser: on a host whose admin is not a superuser the REVOKE
-- changes nothing (PostgreSQL only warns), and PART 14 check (m) then notes it instead of failing.
-- (The server-side lo_import is already closed to PUBLIC by PostgreSQL itself.)
REVOKE EXECUTE ON FUNCTION pg_catalog.lo_create(oid), pg_catalog.lo_creat(integer),
  pg_catalog.lo_from_bytea(oid, bytea) FROM PUBLIC;

-- =====================================================================================================================
-- PART 1. Schemas, extensions, the sealed request context, helper functions
-- =====================================================================================================================
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;     -- fuzzy name search
GRANT USAGE ON SCHEMA extensions TO crm_rw, crm_ai_reader, crm_owner, crm_auth;

CREATE SCHEMA crm AUTHORIZATION crm_owner;
REVOKE ALL ON SCHEMA crm FROM PUBLIC;
GRANT USAGE ON SCHEMA crm TO crm_rw, crm_ai_reader, crm_auth, crm_log_owner;
GRANT CREATE ON SCHEMA crm TO crm_auth;        -- only while this file runs; revoked in PART 13

CREATE SCHEMA crm_log AUTHORIZATION crm_log_owner;
REVOKE ALL ON SCHEMA crm_log FROM PUBLIC;
GRANT USAGE ON SCHEMA crm_log TO crm_rw, crm_ai_reader, crm_auth, crm_owner, crm_migrator, crm_maint;

ALTER ROLE crm_app  SET search_path = crm, extensions;
ALTER ROLE crm_jobs SET search_path = crm, extensions;

-- Functions are not executable by PUBLIC unless granted (PostgreSQL's default is the opposite).
ALTER DEFAULT PRIVILEGES FOR ROLE crm_owner     REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE crm_auth      REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE crm_log_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- ---------------------------------------------------------------------------------------------------------------------
-- 1a. Keys and the sealed request context (schema crm_log, owner crm_log_owner).
--
--   context          made here from strong random bytes; never leaves the database; can be rotated at any deploy.
--   assert           the server's statement key (env CRM_DB_ASSERT_KEY). The deploy job loads it with
--                    crm_log.set_assert_key(); the previous key stays valid during a change-over.
--
-- The request context is a small JSON document kept in the transaction-local setting crm.ctx, with an HMAC in
-- crm.ctx_mac over (context, backend pid, transaction start time). Only crm_log.seal() can make a valid pair, and only
-- crm_auth's entry points (PART 5b) may call it. Everything reads the context through crm_log.ctx(), which returns
-- NULL for a missing, edited or copied context. Settings vanish at COMMIT or ROLLBACK, so a pooled connection never
-- keeps the last business.
--
--   {"k": kind,            session | restricted | job | signup | preauth
--    "t": tenant id, "u": person id (or null), "l": access level,
--    "p": [permission keys], "s": {"m": "all"|"list"|"none", "l": [person ids], "n": unassigned visible},
--    "h": session reference (first 8 bytes of the session hash, hex), "r": restriction}
-- ---------------------------------------------------------------------------------------------------------------------
SET ROLE crm_log_owner;

CREATE TABLE crm_log.keys (
  name       text PRIMARY KEY CHECK (name IN ('context', 'assert', 'assert_previous')),
  k_ipad     bytea NOT NULL CHECK (octet_length(k_ipad) = 64),     -- key XOR 0x36 (HMAC inner pad)
  k_opad     bytea NOT NULL CHECK (octet_length(k_opad) = 64),     -- key XOR 0x5c (HMAC outer pad)
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_log.keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_log.keys FORCE ROW LEVEL SECURITY;
CREATE POLICY keys_owner ON crm_log.keys TO crm_log_owner USING (true) WITH CHECK (true);

CREATE FUNCTION crm_log.put_key(p_name text, p_key bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE k bytea; ip bytea; op bytea; i integer;
BEGIN
  IF p_key IS NULL OR octet_length(p_key) < 32 THEN
    RAISE EXCEPTION 'key must be at least 32 bytes' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  k := CASE WHEN octet_length(p_key) > 64 THEN sha256(p_key) ELSE p_key END;
  k := k || decode(repeat('00', 64 - octet_length(k)), 'hex');
  ip := k; op := k;
  FOR i IN 0..63 LOOP
    ip := set_byte(ip, i, get_byte(k, i) # 54);
    op := set_byte(op, i, get_byte(k, i) # 92);
  END LOOP;
  INSERT INTO crm_log.keys (name, k_ipad, k_opad) VALUES (p_name, ip, op)
  ON CONFLICT (name) DO UPDATE SET k_ipad = EXCLUDED.k_ipad, k_opad = EXCLUDED.k_opad, created_at = now();
END $$;

-- HMAC-SHA256 (RFC 2104) with a stored key. Internal: nobody else may execute it.
CREATE FUNCTION crm_log.hmac(p_name text, p_msg text) RETURNS bytea
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT sha256(k.k_opad || sha256(k.k_ipad || convert_to(p_msg, 'UTF8'))) FROM crm_log.keys k WHERE k.name = p_name
$$;

-- The context key: 2 x 122 random bits from gen_random_uuid() (pg_strong_random).
DO $key$ BEGIN
  PERFORM crm_log.put_key('context', decode(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'hex'));
END $key$;

CREATE FUNCTION crm_log.rotate_context_key() RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT crm_log.put_key('context', decode(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'hex'))
$$;

-- The server's statement key. The deploy job calls this with CRM_DB_ASSERT_KEY; the old key stays valid as
-- 'assert_previous' until the next change.
CREATE FUNCTION crm_log.set_assert_key(p_key bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  DELETE FROM crm_log.keys WHERE name = 'assert_previous';
  UPDATE crm_log.keys SET name = 'assert_previous' WHERE name = 'assert';
  PERFORM crm_log.put_key('assert', p_key);
END $$;

-- What the context MAC is bound to: this connection and this transaction (now() is the transaction start).
CREATE FUNCTION crm_log.binding(p_ctx text) RETURNS text
  LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT p_ctx || '|' || pg_backend_pid()::text || '|' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSUS')
$$;

-- The context, or NULL when missing, edited, or copied from another connection or transaction.
CREATE FUNCTION crm_log.ctx() RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t text := current_setting('crm.ctx', true);
  m text := current_setting('crm.ctx_mac', true);
BEGIN
  IF t IS NULL OR t = '' OR m IS NULL OR m = '' THEN RETURN NULL; END IF;
  -- compare hashes, not the strings, so the comparison time says nothing about the expected value
  IF sha256(convert_to(m, 'UTF8'))
     IS DISTINCT FROM sha256(convert_to(encode(crm_log.hmac('context', crm_log.binding(t)), 'hex'), 'UTF8')) THEN
    RETURN NULL;
  END IF;
  RETURN t::jsonb;
END $$;

-- Seal a context for this transaction. Only crm_auth's entry points may call it, once per transaction.
CREATE FUNCTION crm_log.seal(p_ctx jsonb) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t text := p_ctx::text;
BEGIN
  IF crm_log.ctx() IS NOT NULL THEN
    RAISE EXCEPTION 'request context is already set for this transaction' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT (p_ctx ? 'k' AND p_ctx->>'k' IN ('session', 'restricted', 'job', 'signup', 'preauth') AND p_ctx ? 't') THEN
    RAISE EXCEPTION 'malformed request context' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  PERFORM set_config('crm.ctx', t, true);
  PERFORM set_config('crm.ctx_mac', encode(crm_log.hmac('context', crm_log.binding(t)), 'hex'), true);
END $$;

-- Check a statement signed by the server: HMAC(assert key, purpose|payload|backend pid|unix minute), within 2
-- minutes. The pid binds it to the connection the server made it for, so a copy is useless on any other connection.
-- The server always sends the MAC and its inputs as bind parameters, never inside the SQL text.
CREATE FUNCTION crm_log.check_assertion(p_purpose text, p_payload text, p_minute bigint, p_mac bytea) RETURNS boolean
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  msg     text;
  now_min bigint := floor(extract(epoch FROM clock_timestamp()) / 60)::bigint;
BEGIN
  IF p_mac IS NULL OR octet_length(p_mac) <> 32 OR p_minute IS NULL OR abs(now_min - p_minute) > 2
     OR p_purpose IS NULL OR p_payload IS NULL THEN
    RETURN false;
  END IF;
  msg := p_purpose || '|' || p_payload || '|' || pg_backend_pid()::text || '|' || p_minute::text;
  RETURN coalesce(sha256(p_mac) = sha256(crm_log.hmac('assert', msg)), false)
      OR coalesce(sha256(p_mac) = sha256(crm_log.hmac('assert_previous', msg)), false);
END $$;

-- Accessors used by policies (always wrapped as "(SELECT crm_log.ctx_x())" so they run once per statement).
-- Business rows: session, job and signup contexts only. "restricted" reaches only the person's own rows
-- (ctx_self_tenant below); "preauth" (a sign-in step for a known email) only the security log and the email outbox.
CREATE FUNCTION crm_log.ctx_tenant() RETURNS uuid LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE WHEN c->>'k' IN ('session', 'job', 'signup') THEN (c->>'t')::uuid END
  FROM (SELECT crm_log.ctx() AS c) x $$;
-- "Self" rows (own user row, own membership, own sessions, own codes) are also reachable from a restricted session
-- (temporary password to change, two-step to set up, email to confirm), which sees no business data at all.
CREATE FUNCTION crm_log.ctx_self_tenant() RETURNS uuid LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE WHEN c->>'k' IN ('session', 'restricted', 'job', 'signup') THEN (c->>'t')::uuid END
  FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_log_tenant() RETURNS uuid LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT (c->>'t')::uuid FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_user() RETURNS uuid LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT (c->>'u')::uuid FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_kind() RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT c->>'k' FROM (SELECT crm_log.ctx() AS c) x $$;
-- Background jobs and sign-up act for the business as a whole, so they hold every permission inside that one business.
CREATE FUNCTION crm_log.ctx_is_system() RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT coalesce(c->>'k' IN ('job', 'signup'), false) FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_has(p_perm text) RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT coalesce(c->>'k' IN ('job', 'signup') OR (c->>'k' = 'session' AND (c->'p') ? p_perm), false)
  FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_level() RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE WHEN c->>'k' = 'session' THEN c->>'l' END FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_session_ref() RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT c->>'h' FROM (SELECT crm_log.ctx() AS c) x $$;
-- Settings changes need a code entered in the last 10 minutes (sessions.settings_fresh_until); sign-in never counts.
CREATE FUNCTION crm_log.ctx_fresh() RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT coalesce(c->>'k' IN ('job', 'signup') OR (c->>'k' = 'session' AND (c->>'f')::boolean), false)
  FROM (SELECT crm_log.ctx() AS c) x $$;
CREATE FUNCTION crm_log.ctx_scope() RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE c->>'k' WHEN 'session' THEN c->'s'
                      WHEN 'job'     THEN coalesce(c->'s', '{"m": "all"}'::jsonb)
                      WHEN 'signup'  THEN '{"m": "all"}'::jsonb
                      ELSE '{"m": "none"}'::jsonb END
  FROM (SELECT crm_log.ctx() AS c) x $$;

RESET ROLE;
SET ROLE crm_owner;
SET search_path = crm, extensions;

-- Access scope (third lock, PERMISSIONS.md §3). The scope document comes from crm_log.ctx_scope(), evaluated once per
-- statement. Fails closed: anything but "all" or a matching "list" is false.
CREATE FUNCTION crm.scope_ok(p_owner uuid, p_scope jsonb) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE p_scope->>'m'
    WHEN 'all'  THEN true
    WHEN 'list' THEN CASE WHEN p_owner IS NULL THEN coalesce((p_scope->>'n')::boolean, false)
                          ELSE coalesce((p_scope->'l') ? p_owner::text, false) END
    ELSE false
  END
$$;

-- Guard helper used by the triggers in PART 12: the person in the context must hold the permission. The database's
-- own checked functions (owned by crm_owner and crm_auth) pass, because they make their own checks first.
CREATE FUNCTION crm.require_perm(p_perm text) RETURNS void
  LANGUAGE plpgsql STABLE SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN; END IF;
  IF NOT coalesce(crm_log.ctx_has(p_perm), false) THEN
    RAISE EXCEPTION 'not allowed (%)', p_perm USING ERRCODE = 'insufficient_privilege';
  END IF;
END $$;

CREATE FUNCTION crm.require_fresh() RETURNS void
  LANGUAGE plpgsql STABLE SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN; END IF;
  IF NOT coalesce(crm_log.ctx_fresh(), false) THEN
    RAISE EXCEPTION 'a fresh code is needed' USING ERRCODE = 'insufficient_privilege', HINT = 'step_up';
  END IF;
END $$;

CREATE FUNCTION crm.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
-- =====================================================================================================================
-- PART 2. Platform tables (no business data, no tenant_id or special policies). Listed as exceptions in the
--         row-level-security coverage test (PART 14).
-- =====================================================================================================================
CREATE TABLE crm.schema_migrations (
  version    text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Rate limits and sign-in counters. Keys are HMAC(CRM_HMAC_KEY, purpose|email or ip), never raw values.
CREATE TABLE crm.rate_counters (
  key          bytea NOT NULL CHECK (octet_length(key) = 32),
  window_start timestamptz NOT NULL,
  count        integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX rate_counters_window_idx ON crm.rate_counters (window_start);

-- Operator-only log: failed sign-ins for unknown emails, CSP reports, decrypt failures, webhook signature failures.
CREATE TABLE crm.platform_log (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at      timestamptz NOT NULL DEFAULT now(),
  event   text NOT NULL CHECK (event ~ '^[a-z_]+(\.[a-z_]+)+$'),
  ip_hmac bytea,
  detail  jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX platform_log_at_idx ON crm.platform_log (at);

-- Bounced or complained addresses (from the mail provider's signed webhook). Keyed by HMAC of the address.
CREATE TABLE crm.email_suppressions (
  email_hmac bytea PRIMARY KEY CHECK (octet_length(email_hmac) = 32),
  reason     text NOT NULL CHECK (reason IN ('bounce', 'complaint', 'manual')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Built-in permission matrix (PERMISSIONS.md §4). The database computes each request's permissions from this table,
-- the business's rules (crm.permission_rules) and per-person adjustments (crm.person_permission_overrides).
CREATE TABLE crm.permission_defaults (
  permission   text NOT NULL CHECK (permission ~ '^[a-z_]+(\.[a-z_]+)?$'),
  access_level text NOT NULL CHECK (access_level IN ('full', 'operations', 'sales_manager', 'sales_rep')),
  allowed      boolean NOT NULL,
  adjustable   boolean NOT NULL,                     -- one of the owner's switches (PERMISSIONS.md §4.1)
  PRIMARY KEY (permission, access_level),
  CHECK (access_level <> 'full' OR (allowed AND NOT adjustable))
);
INSERT INTO crm.permission_defaults (permission, access_level, allowed, adjustable)
SELECT p.k, l.lvl,
       CASE WHEN l.lvl = 'full' THEN true
            WHEN p.kind = 'base' THEN true
            WHEN p.kind = 'full_only' THEN false
            WHEN p.kind = 'adjustable' THEN (p.k = 'customers.reassign' AND l.lvl IN ('operations', 'sales_manager'))
            WHEN p.kind = 'team_view' THEN l.lvl = 'sales_manager'
       END,
       p.kind = 'adjustable' AND l.lvl <> 'full'
FROM (VALUES
  ('customers.view', 'base'), ('customers.edit', 'base'), ('leads.view', 'base'), ('leads.edit', 'base'),
  ('deals.view', 'base'), ('deals.edit', 'base'), ('activities.log', 'base'), ('tasks.edit', 'base'),
  ('sales.view', 'base'), ('sales.edit', 'base'), ('products.view', 'base'), ('dashboard.view', 'base'),
  ('reports.view', 'base'), ('assistant.use', 'base'), ('people.pick', 'base'),
  ('team.view', 'team_view'),
  ('data.download', 'adjustable'), ('records.delete', 'adjustable'), ('records.import', 'adjustable'),
  ('settings.business', 'adjustable'), ('products.manage', 'adjustable'), ('accounting.view', 'adjustable'),
  ('customers.reassign', 'adjustable'), ('qbo.approve', 'adjustable'),
  ('team.manage', 'full_only'), ('security.manage', 'full_only'), ('security.log', 'full_only'),
  ('access_rules.manage', 'full_only'), ('plan.manage', 'full_only'), ('qbo.manage', 'full_only'),
  ('sample_data.manage', 'full_only'), ('assistant.settings', 'full_only')
) AS p(k, kind)
CROSS JOIN (VALUES ('full'), ('operations'), ('sales_manager'), ('sales_rep')) AS l(lvl);

-- =====================================================================================================================
-- PART 3. Businesses (tenants), branding, settings, plan, sample data            [Phase 1, plan in Phase 3]
-- =====================================================================================================================
CREATE TABLE crm.tenants (
  id                 uuid PRIMARY KEY,                       -- made by the server at sign-up
  name               text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  slug               text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 40),
  signin_link        text NOT NULL UNIQUE CHECK (signin_link ~ '^[a-z0-9-]{1,40}-[0-9a-hjkmnp-tv-z]{10}$'),
  country            char(2) NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  currency           char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  time_zone          text NOT NULL CHECK (char_length(time_zone) BETWEEN 3 AND 64),   -- IANA, checked by trigger
  locale             text NOT NULL DEFAULT 'en' CHECK (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  accent_color       char(7) NOT NULL CHECK (accent_color ~ '^#[0-9a-f]{6}$'),
  accent_source      text NOT NULL DEFAULT 'logo' CHECK (accent_source IN ('logo', 'initials', 'chosen')),
  logo_kind          text NOT NULL DEFAULT 'none' CHECK (logo_kind IN ('none', 'upload', 'initials')),
  logo_hash          text CHECK (logo_hash ~ '^[0-9a-f]{16}$'),         -- names the current logo files
  initials           text CHECK (char_length(initials) BETWEEN 1 AND 3),
  initials_color     char(7) CHECK (initials_color ~ '^#[0-9a-f]{6}$'),
  brand_version      integer NOT NULL DEFAULT 1,                       -- bumped on any branding change
  status             text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closing', 'closed')),
  owner_user_id      uuid,                                             -- the account creator (FK added in PART 4)
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (logo_kind = 'none' OR logo_hash IS NOT NULL)
);
CREATE TRIGGER tenants_touch BEFORE UPDATE ON crm.tenants FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

CREATE FUNCTION crm.tenants_check_and_version() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names z WHERE z.name = NEW.time_zone) THEN
    RAISE EXCEPTION 'unknown time zone %', NEW.time_zone USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.name, NEW.accent_color, NEW.logo_kind, NEW.logo_hash, NEW.initials, NEW.initials_color)
       IS DISTINCT FROM (OLD.name, OLD.accent_color, OLD.logo_kind, OLD.logo_hash, OLD.initials, OLD.initials_color) THEN
    NEW.brand_version := OLD.brand_version + 1;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tenants_check BEFORE INSERT OR UPDATE ON crm.tenants
  FOR EACH ROW EXECUTE FUNCTION crm.tenants_check_and_version();

-- "Changes show straight away for everyone in that business": every server process LISTENs on crm_events and pushes
-- the event to that business's open pages (Server-Sent Events). The payload holds ids and a version only, no data.
CREATE FUNCTION crm.notify_brand() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.brand_version IS DISTINCT FROM OLD.brand_version THEN
    PERFORM pg_notify('crm_events', json_build_object('t', NEW.id, 'e', 'brand', 'v', NEW.brand_version)::text);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER tenants_notify_brand AFTER UPDATE ON crm.tenants FOR EACH ROW EXECUTE FUNCTION crm.notify_brand();

-- Jobs iterate businesses through this list (no names, no data). Kept in step by a trigger.
CREATE TABLE crm.tenant_registry (
  tenant_id  uuid PRIMARY KEY REFERENCES crm.tenants (id),
  status     text NOT NULL,
  time_zone  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION crm.tenant_registry_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  INSERT INTO crm.tenant_registry (tenant_id, status, time_zone) VALUES (NEW.id, NEW.status, NEW.time_zone)
  ON CONFLICT (tenant_id) DO UPDATE SET status = EXCLUDED.status, time_zone = EXCLUDED.time_zone;
  RETURN NULL;
END $$;
CREATE TRIGGER tenants_registry AFTER INSERT OR UPDATE OF status, time_zone ON crm.tenants
  FOR EACH ROW EXECUTE FUNCTION crm.tenant_registry_sync();

CREATE TABLE crm.tenant_settings (
  tenant_id                 uuid PRIMARY KEY REFERENCES crm.tenants (id),
  -- Phase 3: security (PERMISSIONS.md §6)
  idle_minutes              smallint NOT NULL DEFAULT 30 CHECK (idle_minutes IN (5, 15, 30, 60)),
  require_two_step          boolean NOT NULL DEFAULT false,
  anomaly_floor             integer NOT NULL DEFAULT 60 CHECK (anomaly_floor BETWEEN 20 AND 500),
  anomaly_ceiling           integer NOT NULL DEFAULT 200 CHECK (anomaly_ceiling BETWEEN 50 AND 2000),
  anomaly_auto_pause        boolean NOT NULL DEFAULT false,
  sales_manager_scope       text NOT NULL DEFAULT 'team' CHECK (sales_manager_scope IN ('team', 'all')),
  -- Phase 2: follow-ups and targets
  reminders_enabled         boolean NOT NULL DEFAULT true,
  reminder_hour             smallint NOT NULL DEFAULT 7 CHECK (reminder_hour BETWEEN 0 AND 23),   -- business time
  target_counts             text NOT NULL DEFAULT 'won_and_sales'
                              CHECK (target_counts IN ('won_deals', 'sales', 'won_and_sales')),
  -- Phase 4: retention
  retention_default_gap_days integer NOT NULL DEFAULT 30 CHECK (retention_default_gap_days BETWEEN 7 AND 365),
  retention_at_risk_factor  numeric(3,2) NOT NULL DEFAULT 1.50 CHECK (retention_at_risk_factor BETWEEN 1.0 AND 5.0),
  retention_lapsed_factor   numeric(3,2) NOT NULL DEFAULT 3.00 CHECK (retention_lapsed_factor BETWEEN 1.5 AND 9.0),
  updated_by                uuid,
  updated_at                timestamptz NOT NULL DEFAULT now(),
  CHECK (anomaly_ceiling >= anomaly_floor),
  CHECK (retention_lapsed_factor > retention_at_risk_factor)
);

-- Owner-adjusted rules (PERMISSIONS.md §4). Only rows that differ from the built-in defaults are stored.
-- Full access can never be narrowed, and the locked permissions are not in the allowed list.
CREATE TABLE crm.permission_rules (
  tenant_id    uuid NOT NULL REFERENCES crm.tenants (id),
  access_level text NOT NULL CHECK (access_level IN ('operations', 'sales_manager', 'sales_rep')),
  permission   text NOT NULL CHECK (permission IN (
                 'data.download', 'records.delete', 'records.import', 'settings.business', 'products.manage',
                 'accounting.view', 'customers.reassign', 'qbo.approve')),
  allowed      boolean NOT NULL,
  updated_by   uuid NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, access_level, permission)
);

-- Enterprise plan: US$25 per person a month, unlimited seats (spec part B). Payment provider is an owner decision.
CREATE TABLE crm.tenant_plans (
  tenant_id            uuid PRIMARY KEY REFERENCES crm.tenants (id),
  plan                 text NOT NULL DEFAULT 'enterprise' CHECK (plan IN ('enterprise')),
  price_per_seat_minor integer NOT NULL DEFAULT 2500 CHECK (price_per_seat_minor > 0),
  price_currency       char(3) NOT NULL DEFAULT 'USD',
  billing_status       text NOT NULL DEFAULT 'not_set_up'
                         CHECK (billing_status IN ('not_set_up', 'active', 'past_due', 'cancelled')),
  billing_provider     text,
  billing_ref_enc      text,                                   -- provider customer id, encrypted
  started_at           timestamptz NOT NULL DEFAULT now()
);

-- Daily seat count = active people only (owner included; paused, deactivated and sample people are not counted).
CREATE TABLE crm.seat_snapshots (
  tenant_id    uuid NOT NULL REFERENCES crm.tenants (id),
  day          date NOT NULL,
  active_seats integer NOT NULL CHECK (active_seats >= 0),
  PRIMARY KEY (tenant_id, day)
);

-- Per-business counters (sale numbers S-000001 ...).
CREATE TABLE crm.tenant_counters (
  tenant_id uuid NOT NULL REFERENCES crm.tenants (id),
  name      text NOT NULL CHECK (name IN ('sale_number')),
  value     bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, name)
);

-- "Try with sample data" / "Remove sample data". Every sample row carries the batch id.
CREATE TABLE crm.sample_batches (
  tenant_id  uuid NOT NULL REFERENCES crm.tenants (id),
  id         uuid NOT NULL DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX sample_batches_one_live ON crm.sample_batches (tenant_id) WHERE removed_at IS NULL;

-- Files in the pluggable store (logos, icons, assistant photos, CSV uploads). Keys are made by the server:
-- t/<tenant_id>/<purpose>/<random or hash>.<ext>; the store refuses any key outside t/<tenant_id>/.
CREATE TABLE crm.files (
  tenant_id     uuid NOT NULL REFERENCES crm.tenants (id),
  id            uuid NOT NULL DEFAULT gen_random_uuid(),
  key           text NOT NULL UNIQUE CHECK (key ~ '^t/[0-9a-f-]{36}/[a-z_]+/[A-Za-z0-9_.-]{1,80}$'),
  purpose       text NOT NULL CHECK (purpose IN ('logo', 'icon', 'photo', 'import')),
  content_type  text NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp', 'text/csv')),
  bytes         integer NOT NULL CHECK (bytes > 0 AND bytes <= 6291456),    -- 6 MB: a 2 MB upload re-encoded
  sha256        bytea NOT NULL CHECK (octet_length(sha256) = 32),
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz,                                  -- temporary photos and imports
  attached_type text CHECK (attached_type IN ('customer', 'lead', 'deal', 'sale', 'activity')),
  attached_id   uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  CHECK (key LIKE 't/' || tenant_id::text || '/%'),
  CHECK ((attached_type IS NULL) = (attached_id IS NULL))
);
CREATE INDEX files_attached_idx ON crm.files (tenant_id, attached_type, attached_id) WHERE attached_id IS NOT NULL;
CREATE INDEX files_expiry_idx ON crm.files (expires_at) WHERE expires_at IS NOT NULL;

-- [from phase 2] Photos and PDF files on customers, leads and deals (OWNER-DECISIONS D24, PHASE-2-BRIEF.md §4.4).
-- Photos keep purpose 'photo' (JPEG only, re-encoded and stripped of metadata; phase 6's assistant photos use the same
-- pipeline); PDFs are purpose 'document', always attached to a record, never shown inline. Removing one sends it to
-- Recently deleted (records.delete, guard in PART 11d); the purge job deletes the stored object after 30 days.
-- Every byte stored counts against the business's quota (crm.tenant_storage, PART 7).
ALTER TABLE crm.files DROP CONSTRAINT files_purpose_check,
  ADD CONSTRAINT files_purpose_check CHECK (purpose IN ('logo', 'icon', 'photo', 'import', 'document'));
ALTER TABLE crm.files DROP CONSTRAINT files_content_type_check,
  ADD CONSTRAINT files_content_type_check
    CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp', 'text/csv', 'application/pdf'));
ALTER TABLE crm.files
  ADD COLUMN display_name text CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 120),
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid,
  ADD CONSTRAINT files_document_is_pdf CHECK ((purpose = 'document') = (content_type = 'application/pdf')),
  ADD CONSTRAINT files_document_attached CHECK (purpose <> 'document' OR attached_id IS NOT NULL),
  ADD CONSTRAINT files_attached_kinds CHECK (attached_id IS NULL OR purpose IN ('photo', 'document'));
CREATE INDEX files_deleted_idx ON crm.files (tenant_id, deleted_at) WHERE deleted_at IS NOT NULL;

-- =====================================================================================================================
-- PART 4. People: sign-in identity, place in the business, departments (teams)         [Phase 1 owner, Phase 3 staff]
-- =====================================================================================================================
-- One email = one account = one business (spec part B: "open another account ... under another email").
-- users holds sign-in secrets only; memberships holds the person's place in the business. The assistant's reader
-- role can read memberships but has no rights on users at all. The app may read users rows (own row, or everyone's
-- with team.manage) and add people; every change to a sign-in secret goes through crm.set_credentials() and the other
-- checked functions in PART 11b (the app holds no UPDATE right on users).
CREATE TABLE crm.users (
  tenant_id                    uuid NOT NULL REFERENCES crm.tenants (id),
  id                           uuid NOT NULL DEFAULT gen_random_uuid(),
  email_norm                   text NOT NULL UNIQUE CHECK (email_norm = lower(email_norm) AND char_length(email_norm) <= 254),
  email                        text NOT NULL CHECK (char_length(email) <= 254),
  email_verified_at            timestamptz,
  password_enc                 text,          -- envelope of "$scrypt$ln=17,r=8,p=1$salt$hash"; NULL = cannot sign in
  password_set_at              timestamptz,
  must_change_password         boolean NOT NULL DEFAULT false,          -- temporary password issued
  temp_password_expires_at     timestamptz,
  failed_signins               integer NOT NULL DEFAULT 0,              -- consecutive wrong passwords
  password_signin_disabled_at  timestamptz,                             -- 50 consecutive failures (until reset)
  breach_checked_at            timestamptz,
  totp_secret_enc              text,                                    -- active two-step secret
  totp_enabled_at              timestamptz,
  totp_last_step               bigint NOT NULL DEFAULT 0,               -- replay guard (RFC 6238 time step)
  totp_pending_enc             text,                                    -- during set-up only
  totp_pending_expires_at      timestamptz,
  totp_consecutive_failures    integer NOT NULL DEFAULT 0,              -- NIST cap of 100 (then paused, never off)
  two_step_locked_until        timestamptz,                             -- owner / last Full person: 24 h code lock
  is_sample                    boolean NOT NULL DEFAULT false,          -- sample people never sign in
  last_sign_in_at              timestamptz,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  CHECK ((totp_secret_enc IS NULL) = (totp_enabled_at IS NULL)),
  CHECK (NOT is_sample OR password_enc IS NULL)
);
CREATE TRIGGER users_touch BEFORE UPDATE ON crm.users FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- Departments (owner's earlier request): a department is a team with a manager.
CREATE TABLE crm.teams (
  tenant_id       uuid NOT NULL REFERENCES crm.tenants (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  position        integer NOT NULL DEFAULT 0,
  manager_user_id uuid,                                         -- FK below, after memberships
  sample_batch_id uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX teams_name_uq ON crm.teams (tenant_id, lower(name));
CREATE TRIGGER teams_touch BEFORE UPDATE ON crm.teams FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

CREATE TABLE crm.memberships (
  tenant_id       uuid NOT NULL,
  user_id         uuid NOT NULL,
  full_name       text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 80),
  job_title       text CHECK (char_length(job_title) <= 80),
  phone           text CHECK (char_length(phone) <= 32),
  access_level    text NOT NULL CHECK (access_level IN ('full', 'operations', 'sales_manager', 'sales_rep')),
  is_owner        boolean NOT NULL DEFAULT false,               -- the account creator; exactly one per business
  team_id         uuid,
  status          text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'deactivated', 'sample')),
  paused_reason   text CHECK (paused_reason IN ('owner', 'unusual_activity', 'two_step_failures')),
  paused_at       timestamptz,
  paused_by       uuid,
  deactivated_at  timestamptz,
  deactivated_by  uuid,
  handed_over_to  uuid,
  daily_reminder  boolean NOT NULL DEFAULT true,
  avatar_color    char(7) CHECK (avatar_color ~ '^#[0-9a-f]{6}$'),
  sample_batch_id uuid,
  created_by      uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.users (tenant_id, id),
  FOREIGN KEY (tenant_id, team_id) REFERENCES crm.teams (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id),
  CHECK (NOT is_owner OR (access_level = 'full' AND status = 'active')),
  CHECK ((status = 'paused') = (paused_at IS NOT NULL))
);
CREATE UNIQUE INDEX memberships_one_owner ON crm.memberships (tenant_id) WHERE is_owner;
CREATE INDEX memberships_team_idx ON crm.memberships (tenant_id, team_id);
CREATE TRIGGER memberships_touch BEFORE UPDATE ON crm.memberships FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

ALTER TABLE crm.teams ADD FOREIGN KEY (tenant_id, manager_user_id) REFERENCES crm.memberships (tenant_id, user_id);
ALTER TABLE crm.tenants ADD FOREIGN KEY (id, owner_user_id) REFERENCES crm.memberships (tenant_id, user_id);

-- Tell open pages of that person (or everyone, for rule changes) to reload their access at once.
CREATE FUNCTION crm.notify_access() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'memberships' THEN
    -- An insert can change "does this business have limited users?" (PERMISSIONS.md §8), so everyone reloads.
    IF TG_OP = 'INSERT' THEN
      PERFORM pg_notify('crm_events', json_build_object('t', NEW.tenant_id, 'e', 'rules')::text);
    ELSIF (NEW.access_level, NEW.status, NEW.team_id) IS DISTINCT FROM (OLD.access_level, OLD.status, OLD.team_id) THEN
      PERFORM pg_notify('crm_events', json_build_object('t', NEW.tenant_id, 'e', 'access', 'u', NEW.user_id)::text);
    END IF;
  ELSE
    PERFORM pg_notify('crm_events', json_build_object('t', coalesce(NEW.tenant_id, OLD.tenant_id), 'e', 'rules')::text);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER memberships_notify AFTER INSERT OR UPDATE ON crm.memberships
  FOR EACH ROW EXECUTE FUNCTION crm.notify_access();
CREATE TRIGGER permission_rules_notify AFTER INSERT OR UPDATE OR DELETE ON crm.permission_rules
  FOR EACH ROW EXECUTE FUNCTION crm.notify_access();
CREATE TRIGGER teams_notify AFTER INSERT OR UPDATE OR DELETE ON crm.teams
  FOR EACH ROW EXECUTE FUNCTION crm.notify_access();

-- Monthly sales targets per person (spec §2 team management).
CREATE TABLE crm.targets (
  tenant_id    uuid NOT NULL,
  user_id      uuid NOT NULL,
  month        date NOT NULL CHECK (extract(day FROM month) = 1),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  set_by       uuid NOT NULL,
  set_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, month),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

-- Per-person fine-tuning (spec part B: "each person gets the access they need"). Only the adjustable switches, only
-- for people with a limited level. A person's own setting wins over the rule for their level.
CREATE TABLE crm.person_permission_overrides (
  tenant_id  uuid NOT NULL,
  user_id    uuid NOT NULL,
  permission text NOT NULL CHECK (permission IN (
               'data.download', 'records.delete', 'records.import', 'settings.business', 'products.manage',
               'accounting.view', 'customers.reassign', 'qbo.approve')),
  allowed    boolean NOT NULL,
  updated_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, permission),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);
CREATE TRIGGER person_permission_overrides_notify AFTER INSERT OR UPDATE OR DELETE ON crm.person_permission_overrides
  FOR EACH ROW EXECUTE FUNCTION crm.notify_access();

-- =====================================================================================================================
-- PART 5. Sign-in, sessions, two-step, recovery codes                           [Phase 1 password, Phase 3 two-step]
-- Sessions, pending sign-ins, trusted devices and the token tables are written only by the checked functions in
-- PART 11b (owned by crm_auth). The app may read and delete its own sessions (or other people's with team.manage, never
-- the owner's) and cannot create one. Idle time signs the person out: the session row is deleted.
-- =====================================================================================================================
CREATE TABLE crm.sessions (
  token_hash          bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),   -- SHA-256 of the cookie value
  tenant_id           uuid NOT NULL,
  user_id             uuid NOT NULL,
  restriction         text CHECK (restriction IN ('verify_email', 'change_password', 'setup_two_step')),  -- NULL = full
  two_step_ok         boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  last_activity_at    timestamptz NOT NULL DEFAULT now(),
  absolute_expires_at timestamptz NOT NULL,                                       -- 12 h after full sign-in
  settings_fresh_until timestamptz,          -- a code was entered: settings changes allowed until then (10 min)
  step_up_failures    smallint NOT NULL DEFAULT 0,
  device_id           uuid,
  ip                  inet,
  user_agent          text CHECK (char_length(user_agent) <= 256),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);
CREATE INDEX sessions_user_idx ON crm.sessions (tenant_id, user_id);
CREATE INDEX sessions_expiry_idx ON crm.sessions (absolute_expires_at);

-- Password accepted, code still needed (5 minutes, 5 tries). Not a session.
CREATE TABLE crm.pending_signins (
  token_hash    bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  tenant_id     uuid NOT NULL,
  user_id       uuid NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  code_failures smallint NOT NULL DEFAULT 0,
  ip            inet,
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

-- Device cookie, set after every full sign-in (no checkbox). It never skips the code or the password: it only gives
-- that device its own lockout counter, so failures from elsewhere never lock the real person out on their own phone.
CREATE TABLE crm.trusted_devices (
  token_hash   bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  id           uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  tenant_id    uuid NOT NULL,
  user_id      uuid NOT NULL,
  label        text CHECK (char_length(label) <= 80),            -- "Chrome on Android"
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,                             -- 180 days
  failures     smallint NOT NULL DEFAULT 0,
  locked_until timestamptz,
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

CREATE TABLE crm.password_reset_tokens (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  tenant_id  uuid NOT NULL,
  user_id    uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,                               -- 30 minutes, single use
  used_at    timestamptz,
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.users (tenant_id, id)
);

CREATE TABLE crm.email_tokens (
  token_hash     bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  tenant_id      uuid NOT NULL,
  user_id        uuid NOT NULL,
  purpose        text NOT NULL CHECK (purpose IN ('verify_email', 'change_email')),
  new_email_norm text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  used_at        timestamptz,
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.users (tenant_id, id)
);

-- Ten single-use recovery codes, 80 bits each, scrypt-hashed with one salt per set.
CREATE TABLE crm.recovery_codes (
  tenant_id  uuid NOT NULL,
  user_id    uuid NOT NULL,
  set_id     uuid NOT NULL,
  slot       smallint NOT NULL CHECK (slot BETWEEN 1 AND 10),
  params     text NOT NULL,                                     -- "ln=17,r=8,p=1"
  salt       bytea NOT NULL CHECK (octet_length(salt) >= 16),
  code_hash  bytea NOT NULL CHECK (octet_length(code_hash) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at    timestamptz,
  PRIMARY KEY (tenant_id, user_id, set_id, slot),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.users (tenant_id, id)
);

-- Six-digit codes sent by email: confirming the email at sign-up (phase 1) and the "fresh code" before downloads and
-- settings changes for people without two-step sign-in (phases 1-2; from phase 3 the authenticator code is used when
-- the person has one). code_hmac = HMAC(CRM_HMAC_KEY, code|id). 10 minutes, 5 tries, 3 sends per 15 minutes.
CREATE TABLE crm.email_codes (
  tenant_id   uuid NOT NULL,
  id          uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL,
  purpose     text NOT NULL CHECK (purpose IN ('verify_email', 'step_up')),
  session_ref text NOT NULL CHECK (session_ref ~ '^[0-9a-f]{16}$'),
  code_hmac   bytea NOT NULL CHECK (octet_length(code_hmac) = 32),
  attempts    smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.users (tenant_id, id)
);
CREATE INDEX email_codes_user_idx ON crm.email_codes (tenant_id, user_id, created_at DESC);

-- One download = one fresh code. A grant is bound to the session, the download route and a hash of its filters,
-- lasts 2 minutes, and is deleted in the same transaction as the data.downloaded log row (API.md §0).
CREATE TABLE crm.step_up_grants (
  tenant_id   uuid NOT NULL,
  id          uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL,
  session_ref text NOT NULL CHECK (session_ref ~ '^[0-9a-f]{16}$'),
  route       text NOT NULL CHECK (route ~ '^/api/[a-z0-9/_.-]{1,80}$'),
  filter_hash bytea NOT NULL CHECK (octet_length(filter_hash) = 32),
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.users (tenant_id, id)
);

-- =====================================================================================================================
-- PART 6. Security log (append-only, hash-chained, anchored outside), unusual-activity monitoring, alerts,
--         notifications                                                                          [Phase 1 / 3]
-- =====================================================================================================================
-- The log lives in schema crm_log, owned by crm_log_owner. No login is a member of crm_log_owner, so the app, the jobs
-- and the deploy login (crm_migrator) cannot ALTER, DISABLE TRIGGER, NO FORCE ROW LEVEL SECURITY, UPDATE, DELETE,
-- TRUNCATE or DROP it. Only a database superuser (the host) could, and the outside anchors (every 5 minutes, to a
-- write-once bucket) then show the rewrite: crm_log.verify() compares the chain with the latest outside anchor.
RESET ROLE;
SET ROLE crm_log_owner;

CREATE TABLE crm_log.security_log (
  tenant_id     uuid NOT NULL,                         -- no FK: the log outlives everything it mentions
  seq           bigint NOT NULL,                       -- set by trigger
  at            timestamptz NOT NULL DEFAULT now(),    -- set by trigger (clock_timestamp)
  actor_user_id uuid,
  actor_level   text,
  actor_label   text CHECK (char_length(actor_label) <= 80),
  event         text NOT NULL CHECK (event ~ '^[a-z_]+(\.[a-z_]+)+$'),
  target_type   text CHECK (char_length(target_type) <= 40),
  target_id     uuid,
  target_label  text CHECK (char_length(target_label) <= 120),
  outcome       text NOT NULL CHECK (outcome IN ('success', 'failure', 'denied', 'alert')),
  ip            inet,
  user_agent    text CHECK (char_length(user_agent) <= 256),
  session_ref   text CHECK (session_ref ~ '^[0-9a-f]{16}$'),   -- first 8 bytes of the session hash, never the token
  request_id    text CHECK (char_length(request_id) <= 40),
  detail        jsonb NOT NULL DEFAULT '{}' CHECK (octet_length(detail::text) <= 4096),
  prev_hash     bytea NOT NULL,
  hash          bytea NOT NULL,
  PRIMARY KEY (tenant_id, seq)
);
CREATE INDEX security_log_at_idx ON crm_log.security_log (tenant_id, at DESC);
CREATE INDEX security_log_actor_idx ON crm_log.security_log (tenant_id, actor_user_id, at DESC);
CREATE INDEX security_log_event_idx ON crm_log.security_log (tenant_id, event, at DESC);

CREATE TABLE crm_log.security_log_head (
  tenant_id        uuid PRIMARY KEY,
  seq              bigint NOT NULL,
  hash             bytea NOT NULL,
  oldest_kept_seq  bigint NOT NULL DEFAULT 1,           -- after the 13-month purge, verification starts here
  oldest_prev_hash bytea NOT NULL DEFAULT '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea
);

-- What the anchor job shipped outside the database (write-once bucket, retention lock 400 days). The outside copy is
-- the real anchor; this table is only the job's own record of what it shipped.
CREATE TABLE crm_log.security_log_anchors (
  tenant_id    uuid NOT NULL,
  anchored_at  timestamptz NOT NULL DEFAULT now(),
  seq          bigint NOT NULL,
  hash         bytea NOT NULL,
  external_ref text NOT NULL CHECK (char_length(external_ref) <= 200),
  PRIMARY KEY (tenant_id, anchored_at)
);

-- The address is hashed with its prefix length (ip::text, "10.1.2.3/32"): host() would drop it, so a rewrite of
-- /32 to /8 would not change the hash (critic #18).
CREATE FUNCTION crm_log.canonical(r crm_log.security_log) RETURNS text
  LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT jsonb_build_array(r.tenant_id, r.seq, to_char(r.at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           r.actor_user_id, r.actor_level, r.actor_label, r.event, r.target_type, r.target_id, r.target_label,
           r.outcome, r.ip::text, r.user_agent, r.session_ref, r.request_id, r.detail)::text
$$;

-- Assigns seq, time and the chain hash; whatever the inserter put in those columns is overwritten. Runs as
-- crm_log_owner (nobody else has rights on the head table). The row-level-security WITH CHECK has already tied the row
-- to the sealed context's business. Serialised per business by the head row lock; other businesses never wait.
CREATE FUNCTION crm_log.chain() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  h_seq  bigint;
  h_hash bytea;
BEGIN
  INSERT INTO crm_log.security_log_head (tenant_id, seq, hash)
    VALUES (NEW.tenant_id, 0, '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea)
    ON CONFLICT (tenant_id) DO NOTHING;
  SELECT h.seq, h.hash INTO h_seq, h_hash FROM crm_log.security_log_head h WHERE h.tenant_id = NEW.tenant_id FOR UPDATE;
  NEW.seq       := h_seq + 1;
  NEW.at        := clock_timestamp();
  NEW.prev_hash := h_hash;
  NEW.hash      := sha256(h_hash || convert_to(crm_log.canonical(NEW), 'UTF8'));
  UPDATE crm_log.security_log_head SET seq = NEW.seq, hash = NEW.hash WHERE tenant_id = NEW.tenant_id;
  RETURN NEW;
END $$;
CREATE TRIGGER security_log_chain BEFORE INSERT ON crm_log.security_log
  FOR EACH ROW EXECUTE FUNCTION crm_log.chain();

-- Nobody edits the log. The only exception is the 13-month retention purge, which runs inside
-- crm_log.purge_expired() as crm_log_owner.
CREATE FUNCTION crm_log.deny() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_user = 'crm_log_owner'
     AND current_setting('crm_log.purge', true) = 'on'
     AND OLD.at < now() - interval '13 months' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'security_log is append-only' USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER security_log_no_update BEFORE UPDATE OR DELETE ON crm_log.security_log
  FOR EACH ROW EXECUTE FUNCTION crm_log.deny();
CREATE TRIGGER security_log_no_truncate BEFORE TRUNCATE ON crm_log.security_log
  FOR EACH STATEMENT EXECUTE FUNCTION crm_log.deny();

-- Checks the current business's chain (needs security.log, or a job context).
--   p_anchor_seq / p_anchor_hash: the latest anchor read from the write-once bucket by the server.
-- Returns {"status": "intact" | "broken" | "anchor_mismatch" | "anchor_missing", "seq": first bad seq or null,
--          "head": current head seq}.
-- A rewrite by someone who can also re-chain and move the head (a superuser) still shows as anchor_mismatch,
-- because the outside anchor holds the hash the row had when it was shipped.
CREATE FUNCTION crm_log.verify(p_anchor_seq bigint DEFAULT NULL, p_anchor_hash bytea DEFAULT NULL) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t         uuid := crm_log.ctx_tenant();
  r         crm_log.security_log;
  expected  bigint;
  prev      bytea;
  head_seq  bigint;
  head_hash bytea;
  a_hash    bytea;
BEGIN
  IF t IS NULL OR NOT crm_log.ctx_has('security.log') THEN
    RAISE EXCEPTION 'not allowed (security.log)' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT h.oldest_kept_seq, h.oldest_prev_hash, h.seq, h.hash INTO expected, prev, head_seq, head_hash
    FROM crm_log.security_log_head h WHERE h.tenant_id = t;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', CASE WHEN p_anchor_seq IS NULL THEN 'intact' ELSE 'anchor_mismatch' END,
                              'seq', p_anchor_seq, 'head', 0);
  END IF;
  FOR r IN SELECT * FROM crm_log.security_log l WHERE l.tenant_id = t AND l.seq >= expected ORDER BY l.seq LOOP
    IF r.seq <> expected OR r.prev_hash <> prev
       OR r.hash <> sha256(r.prev_hash || convert_to(crm_log.canonical(r), 'UTF8')) THEN
      RETURN jsonb_build_object('status', 'broken', 'seq', expected, 'head', head_seq);
    END IF;
    IF p_anchor_seq IS NOT NULL AND r.seq = p_anchor_seq THEN a_hash := r.hash; END IF;
    prev := r.hash;
    expected := expected + 1;
  END LOOP;
  IF expected - 1 <> head_seq OR prev <> head_hash THEN          -- rows cut off the end
    RETURN jsonb_build_object('status', 'broken', 'seq', expected, 'head', head_seq);
  END IF;
  IF p_anchor_seq IS NOT NULL THEN
    IF p_anchor_seq > head_seq THEN                               -- rows the anchor saw are gone
      RETURN jsonb_build_object('status', 'anchor_mismatch', 'seq', head_seq + 1, 'head', head_seq);
    END IF;
    IF a_hash IS NULL THEN                                        -- anchored row older than the purge horizon
      RETURN jsonb_build_object('status', 'anchor_missing', 'seq', p_anchor_seq, 'head', head_seq);
    END IF;
    IF a_hash <> p_anchor_hash THEN
      RETURN jsonb_build_object('status', 'anchor_mismatch', 'seq', p_anchor_seq, 'head', head_seq);
    END IF;
  END IF;
  RETURN jsonb_build_object('status', 'intact', 'seq', NULL, 'head', head_seq);
END $$;

-- For the anchor job (crm_jobs): every business's head (ids and hashes only, no content), and its own record of what
-- it shipped.
CREATE FUNCTION crm_log.heads_for_anchor() RETURNS TABLE (tenant_id uuid, seq bigint, hash bytea)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT h.tenant_id, h.seq, h.hash FROM crm_log.security_log_head h ORDER BY h.tenant_id
$$;
CREATE FUNCTION crm_log.record_anchor(p_tenant uuid, p_seq bigint, p_hash bytea, p_ref text) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  INSERT INTO crm_log.security_log_anchors (tenant_id, seq, hash, external_ref) VALUES (p_tenant, p_seq, p_hash, p_ref)
$$;
CREATE FUNCTION crm_log.latest_anchor() RETURNS TABLE (seq bigint, hash bytea, external_ref text, anchored_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT a.seq, a.hash, a.external_ref, a.anchored_at FROM crm_log.security_log_anchors a
  WHERE a.tenant_id = crm_log.ctx_tenant() ORDER BY a.anchored_at DESC LIMIT 1
$$;

-- 13-month retention for every business, run monthly by the maintenance job through its own login, crm_maint, which
-- may execute this and nothing else (critic #4; the deploy login crm_migrator may not). Deletes only rows older than
-- 13 months and moves each head's starting point so verification still works.
CREATE FUNCTION crm_log.purge_expired() RETURNS integer
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  h       record;
  n       integer := 0;
  m       integer;
  keep_from bigint;
  keep_prev bytea;
BEGIN
  PERFORM set_config('crm_log.purge', 'on', true);
  FOR h IN SELECT * FROM crm_log.security_log_head LOOP
    SELECT min(l.seq) INTO keep_from FROM crm_log.security_log l
      WHERE l.tenant_id = h.tenant_id AND l.at >= now() - interval '13 months';
    IF keep_from IS NULL THEN keep_from := h.seq + 1; keep_prev := h.hash;
    ELSE SELECT l.prev_hash INTO keep_prev FROM crm_log.security_log l WHERE l.tenant_id = h.tenant_id AND l.seq = keep_from;
    END IF;
    DELETE FROM crm_log.security_log l WHERE l.tenant_id = h.tenant_id AND l.seq < keep_from;
    GET DIAGNOSTICS m = ROW_COUNT;
    IF m > 0 THEN
      UPDATE crm_log.security_log_head SET oldest_kept_seq = keep_from, oldest_prev_hash = keep_prev
        WHERE tenant_id = h.tenant_id;
      n := n + m;
    END IF;
  END LOOP;
  PERFORM set_config('crm_log.purge', 'off', true);
  RETURN n;
END $$;

-- Catalogue seal (finding T3, T4). The deploy login is a member of crm_owner, so it can change functions, triggers
-- and policies on the tables crm_auth's entry points write; code planted there would run as crm_auth. A CRM login can
-- also lift its own role timeouts (ALTER ROLE ... SET). Neither can be prevented by grants, so every migration ends by
-- recording what the catalogue holds (a REFRESH of crm_log.catalogue_seal, run by the admin as crm_log_owner, which no
-- login can act as), and the tripwire below reports any difference. One row per object, so the alert names what changed:
--   functions (owner, body, settings, rights), tables, views and sequences (owner, row-level security, rights, view
--   text), triggers, policies, rules, column defaults, constraints, types, the two schemas (owner, rights) and the
--   role settings of the CRM logins (timeouts, search_path).
CREATE FUNCTION crm_log.catalogue_items() RETURNS TABLE (item text, digest text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  WITH ns AS (SELECT oid FROM pg_namespace WHERE nspname IN ('crm', 'crm_log'))
  SELECT 'schema ' || n.nspname, md5(concat_ws('|', n.nspowner::regrole::text, n.nspacl::text))
    FROM pg_namespace n WHERE n.oid IN (SELECT oid FROM ns)
  UNION ALL
  SELECT 'function ' || p.oid::regprocedure::text,
         md5(concat_ws('|', p.proowner::regrole::text, p.prokind, p.prosecdef, p.proleakproof, p.proisstrict,
                       p.provolatile, p.prolang::text, p.prorettype::regtype::text,
                       array_to_string(ARRAY(SELECT x FROM unnest(p.proconfig) x ORDER BY 1), ','),
                       p.prosrc, p.probin, p.proacl::text))
    FROM pg_proc p WHERE p.pronamespace IN (SELECT oid FROM ns)
  UNION ALL
  -- (row-level security on business tables, and the three log triggers being on, have their own rows below)
  SELECT 'relation ' || c.oid::regclass::text,
         md5(concat_ws('|', c.relkind, c.relowner::regrole::text,
                       CASE WHEN c.relname = 'tenant_registry' OR NOT EXISTS (SELECT 1 FROM pg_attribute a
                              WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)
                            THEN c.relrowsecurity::text || c.relforcerowsecurity::text END,
                       c.relacl::text, c.reloptions::text,
                       CASE WHEN c.relkind IN ('v', 'm') THEN pg_get_viewdef(c.oid) END))
    FROM pg_class c WHERE c.relnamespace IN (SELECT oid FROM ns) AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
     -- the transient copy a REFRESH of the seal makes next to it (only crm_log_owner can create in crm_log)
     AND NOT (c.relnamespace = 'crm_log'::regnamespace AND c.relname LIKE 'pg\_temp\_%')
  UNION ALL
  SELECT 'trigger ' || t.tgrelid::regclass::text || ' ' || t.tgname,
         md5(pg_get_triggerdef(t.oid) || '|' || CASE WHEN t.tgrelid = 'crm_log.security_log'::regclass
               AND t.tgname IN ('security_log_chain', 'security_log_no_update', 'security_log_no_truncate')
               THEN '' ELSE t.tgenabled::text END)
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
   WHERE c.relnamespace IN (SELECT oid FROM ns) AND NOT t.tgisinternal
  UNION ALL
  SELECT 'policy ' || pl.polrelid::regclass::text || ' ' || pl.polname,
         md5(concat_ws('|', pl.polcmd, pl.polpermissive,
                       (SELECT string_agg(CASE WHEN r = 0 THEN 'public' ELSE r::regrole::text END, ',' ORDER BY 1)
                          FROM unnest(pl.polroles) r),
                       pg_get_expr(pl.polqual, pl.polrelid), pg_get_expr(pl.polwithcheck, pl.polrelid)))
    FROM pg_policy pl JOIN pg_class c ON c.oid = pl.polrelid WHERE c.relnamespace IN (SELECT oid FROM ns)
  UNION ALL
  SELECT 'rule ' || r.ev_class::regclass::text || ' ' || r.rulename, md5(pg_get_ruledef(r.oid) || '|' || r.ev_enabled::text)
    FROM pg_rewrite r JOIN pg_class c ON c.oid = r.ev_class
   WHERE c.relnamespace IN (SELECT oid FROM ns) AND r.rulename <> '_RETURN'
  UNION ALL
  SELECT 'default ' || d.adrelid::regclass::text || '.' || a.attname, md5(pg_get_expr(d.adbin, d.adrelid))
    FROM pg_attrdef d JOIN pg_class c ON c.oid = d.adrelid
    JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
   WHERE c.relnamespace IN (SELECT oid FROM ns)
  UNION ALL
  SELECT 'constraint ' || CASE WHEN co.conrelid <> 0 THEN co.conrelid::regclass::text ELSE co.contypid::regtype::text END
           || ' ' || co.conname, md5(pg_get_constraintdef(co.oid))
    FROM pg_constraint co WHERE co.connamespace IN (SELECT oid FROM ns)
  UNION ALL
  SELECT 'type ' || ty.oid::regtype::text,
         md5(concat_ws('|', ty.typtype, ty.typowner::regrole::text, ty.typbasetype::regtype::text, ty.typacl::text,
                       (SELECT string_agg(e.enumlabel::text, ',' ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid = ty.oid)))
    FROM pg_type ty WHERE ty.typnamespace IN (SELECT oid FROM ns) AND ty.typrelid = 0 AND ty.typelem = 0
  UNION ALL
  SELECT 'role_setting ' || r.rolname || CASE WHEN s.setdatabase = 0 THEN '' ELSE ' in this database' END,
         md5(array_to_string(ARRAY(SELECT x FROM unnest(s.setconfig) x ORDER BY 1), ','))
    FROM pg_db_role_setting s JOIN pg_roles r ON r.oid = s.setrole
   WHERE r.rolname IN ('crm_app', 'crm_jobs', 'crm_maint', 'crm_migrator', 'crm_backup')
     AND s.setdatabase IN (0, (SELECT d.oid FROM pg_database d WHERE d.datname = current_database()))
$$;

-- The seal: a materialized view holds the snapshot taken at its last REFRESH, which only its owner (crm_log_owner)
-- may run. Every migration ends with that REFRESH (PART 13f). It is not a table, so the brief's table count holds.
CREATE MATERIALIZED VIEW crm_log.catalogue_seal AS SELECT i.item, i.digest FROM crm_log.catalogue_items() i;

-- Tripwire (critic #4): the anchor job (crm_jobs) calls this every minute and the server at boot. Any row is an alert
-- to the platform operator and fails the boot: row-level security switched off or not forced on a business table, a
-- security-log trigger missing or disabled, a log table or function no longer owned by crm_log_owner, a login that can
-- act as crm_log_owner or crm_auth, an app login with superuser or BYPASSRLS, or anything in the catalogue that differs
-- from what the last migration sealed (at most 20 such rows). It reads only the catalogue.
CREATE FUNCTION crm_log.integrity_check() RETURNS TABLE (problem text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT 'rls_off: ' || n.nspname || '.' || c.relname
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log') AND c.relkind = 'r' AND c.relname <> 'tenant_registry'
     AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)
     AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
  UNION ALL
  SELECT 'trigger_off: ' || x.tg
    FROM unnest(ARRAY['security_log_chain', 'security_log_no_update', 'security_log_no_truncate']) AS x(tg)
   WHERE NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = 'crm_log.security_log'::regclass
                     AND t.tgname = x.tg AND t.tgenabled IN ('O', 'A'))
  UNION ALL
  SELECT 'owner: ' || c.oid::regclass::text
    FROM pg_class c WHERE c.relnamespace = 'crm_log'::regnamespace AND c.relkind IN ('r', 'p')
     AND c.relowner <> 'crm_log_owner'::regrole
  UNION ALL
  SELECT 'function_owner: ' || p.oid::regprocedure::text
    FROM pg_proc p WHERE p.pronamespace = 'crm_log'::regnamespace AND p.proowner <> 'crm_log_owner'::regrole
  UNION ALL
  SELECT 'member: ' || r.rolname || ' in ' || g.rolname
    FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid JOIN pg_roles r ON r.oid = m.member
   WHERE g.rolname IN ('crm_log_owner', 'crm_auth') AND NOT r.rolsuper AND (m.set_option OR m.inherit_option)
  UNION ALL
  SELECT 'role_flags: ' || r.rolname FROM pg_roles r
   WHERE r.rolname IN ('crm_app', 'crm_jobs', 'crm_migrator', 'crm_maint', 'crm_auth', 'crm_log_owner', 'crm_owner',
                       'crm_ai_reader')
     AND (r.rolsuper OR r.rolbypassrls)
  UNION ALL
  SELECT 'catalogue: not sealed' WHERE NOT EXISTS (SELECT 1 FROM crm_log.catalogue_seal)
  UNION ALL
  (SELECT 'catalogue: ' || CASE WHEN s.item IS NULL THEN 'added ' || n.item
                                WHEN n.item IS NULL THEN 'removed ' || s.item
                                ELSE 'changed ' || n.item END
     FROM crm_log.catalogue_items() n FULL JOIN crm_log.catalogue_seal s ON s.item = n.item
    WHERE n.digest IS DISTINCT FROM s.digest AND EXISTS (SELECT 1 FROM crm_log.catalogue_seal)
    ORDER BY coalesce(n.item, s.item) LIMIT 20)
$$;

-- Row-level security on crm_log (crm_log_owner owns these tables, so FORCE makes the policies apply to it too).
ALTER TABLE crm_log.security_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_log.security_log FORCE ROW LEVEL SECURITY;
ALTER TABLE crm_log.security_log_head ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_log.security_log_head FORCE ROW LEVEL SECURITY;
ALTER TABLE crm_log.security_log_anchors ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_log.security_log_anchors FORCE ROW LEVEL SECURITY;
-- Reading needs security.log (Full access) or a job. No UPDATE policy exists for anyone.
CREATE POLICY log_read ON crm_log.security_log FOR SELECT
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_has('security.log')));
-- Appending: any sealed context of that business. Before full sign-in (preauth, restricted) only sign-in events.
-- Before full sign-in a row names no person or the context's own (finding T6).
CREATE POLICY log_append ON crm_log.security_log FOR INSERT
  WITH CHECK (tenant_id = (SELECT crm_log.ctx_log_tenant())
              AND ((SELECT crm_log.ctx_tenant()) IS NOT NULL
                   OR (event LIKE 'authn.%'
                       AND (actor_user_id IS NULL OR actor_user_id = (SELECT crm_log.ctx_user())))));
CREATE POLICY log_owner_read ON crm_log.security_log FOR SELECT TO crm_log_owner USING (true);
CREATE POLICY log_retention ON crm_log.security_log FOR DELETE TO crm_log_owner
  USING (at < now() - interval '13 months');
CREATE POLICY head_owner ON crm_log.security_log_head TO crm_log_owner USING (true) WITH CHECK (true);
CREATE POLICY anchors_owner ON crm_log.security_log_anchors TO crm_log_owner USING (true) WITH CHECK (true);

RESET ROLE;
SET ROLE crm_owner;
SET search_path = crm, extensions;
-- "Records opened" for the unusual-activity check (spec §3). Raw rows kept 2 days; hourly roll-up kept 35 days.
CREATE TABLE crm.record_access (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id   uuid NOT NULL,
  user_id     uuid NOT NULL,
  customer_id uuid NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('opened', 'listed')),
  via         text NOT NULL DEFAULT 'app' CHECK (via IN ('app', 'assistant', 'export')),
  at          timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);
CREATE INDEX record_access_window_idx ON crm.record_access (tenant_id, user_id, at);

CREATE TABLE crm.access_hourly (
  tenant_id uuid NOT NULL,
  user_id   uuid NOT NULL,
  hour      timestamptz NOT NULL,
  opened    integer NOT NULL DEFAULT 0,
  listed    integer NOT NULL DEFAULT 0,                 -- distinct records listed or found by search
  weighted  integer GENERATED ALWAYS AS (opened + (listed + 9) / 10) STORED,
  alerted   boolean NOT NULL DEFAULT false,
  PRIMARY KEY (tenant_id, user_id, hour),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

-- Per-person threshold = min(ceiling, max(floor, 3 x p95 of the last 28 days)), recomputed nightly. The count is
-- weighted: records opened + ceil(distinct records listed or found by search / 10), so paging through lists counts.
CREATE TABLE crm.user_access_baseline (
  tenant_id     uuid NOT NULL,
  user_id       uuid NOT NULL,
  p95_weighted  integer NOT NULL DEFAULT 0,
  active_hours  integer NOT NULL DEFAULT 0,
  threshold     integer NOT NULL,
  computed_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

CREATE TABLE crm.security_alerts (
  tenant_id    uuid NOT NULL REFERENCES crm.tenants (id),
  id           uuid NOT NULL DEFAULT gen_random_uuid(),
  kind         text NOT NULL CHECK (kind IN ('records_opened', 'many_downloads', 'sign_in_lockout',
                 'qbo_emailed', 'qbo_needs_reconnect', 'two_step_locked', 'many_code_failures')),
  user_id      uuid,
  detail       jsonb NOT NULL DEFAULT '{}',
  auto_paused  boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  dismissed_at timestamptz,
  dismissed_by uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id)
);
CREATE INDEX security_alerts_open_idx ON crm.security_alerts (tenant_id, created_at DESC) WHERE dismissed_at IS NULL;

CREATE TABLE crm.notifications (
  tenant_id  uuid NOT NULL,
  id         uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL,
  kind       text NOT NULL CHECK (char_length(kind) <= 40),
  title      text NOT NULL CHECK (char_length(title) <= 120),
  body       text CHECK (char_length(body) <= 500),
  link       text CHECK (link ~ '^/[a-z0-9/_-]*$'),                -- in-app routes only
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at    timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);
CREATE INDEX notifications_unread_idx ON crm.notifications (tenant_id, user_id, created_at DESC) WHERE read_at IS NULL;

-- =====================================================================================================================
-- PART 7. Core CRM: lists, products, customers, contacts, tags, leads, pipeline, deals, activities, follow-ups [Phase 2]
-- Soft delete: deleted_at/deleted_by. "Recently deleted" can restore for 30 days; a job then removes the rows.
-- =====================================================================================================================
CREATE TABLE crm.customer_types (
  tenant_id       uuid NOT NULL REFERENCES crm.tenants (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  position        integer NOT NULL DEFAULT 0,
  archived_at     timestamptz,
  sample_batch_id uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX customer_types_name_uq ON crm.customer_types (tenant_id, lower(name)) WHERE archived_at IS NULL;

CREATE TABLE crm.tags (
  tenant_id       uuid NOT NULL REFERENCES crm.tenants (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
  color           char(7) CHECK (color ~ '^#[0-9a-f]{6}$'),
  sample_batch_id uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX tags_name_uq ON crm.tags (tenant_id, lower(name));

CREATE TABLE crm.products (
  tenant_id        uuid NOT NULL REFERENCES crm.tenants (id),
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  name             text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),   -- QuickBooks Item name limit
  sku              text CHECK (char_length(sku) <= 100),
  description      text CHECK (char_length(description) <= 4000),
  unit             text CHECK (char_length(unit) <= 20),                      -- "case", "lb", "each"
  unit_price_minor bigint CHECK (unit_price_minor >= 0),
  active           boolean NOT NULL DEFAULT true,
  sample_batch_id  uuid,
  created_by       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  deleted_by       uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX products_name_uq ON crm.products (tenant_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX products_name_trgm ON crm.products USING gin (name extensions.gin_trgm_ops);
CREATE TRIGGER products_touch BEFORE UPDATE ON crm.products FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

CREATE TABLE crm.customers (
  tenant_id              uuid NOT NULL REFERENCES crm.tenants (id),
  id                     uuid NOT NULL DEFAULT gen_random_uuid(),
  name                   text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),   -- business (or person) name
  customer_type_id       uuid,
  phone                  text CHECK (char_length(phone) <= 32),          -- as typed
  phone_digits           text CHECK (phone_digits ~ '^[0-9]{4,15}$'),    -- E.164 digits for search and tel:
  whatsapp               text CHECK (char_length(whatsapp) <= 32),
  whatsapp_digits        text CHECK (whatsapp_digits ~ '^[0-9]{4,15}$'), -- for https://wa.me/<digits>
  email                  text CHECK (char_length(email) <= 254),
  email_norm             text CHECK (email_norm = lower(email_norm)),
  address_line1          text CHECK (char_length(address_line1) <= 120),
  address_line2          text CHECK (char_length(address_line2) <= 120),
  city                   text CHECK (char_length(city) <= 80),
  region                 text CHECK (char_length(region) <= 80),
  postal_code            text CHECK (char_length(postal_code) <= 20),
  country                char(2) CHECK (country ~ '^[A-Z]{2}$'),
  notes                  text CHECK (char_length(notes) <= 10000),
  owner_user_id          uuid,                                           -- "who on the team looks after them"
  source                 text NOT NULL DEFAULT 'typed'
                           CHECK (source IN ('typed', 'lead', 'import', 'assistant', 'quickbooks', 'sample')),
  -- Phase 4: retention (recomputed on every sale and nightly)
  order_count            integer NOT NULL DEFAULT 0,
  first_order_on         date,
  last_order_on          date,
  usual_gap_days         integer CHECK (usual_gap_days > 0),             -- median gap of the last 6 orders (3+ orders)
  usual_gap_override_days integer CHECK (usual_gap_override_days BETWEEN 1 AND 730),
  next_order_due_on      date,
  retention_status       text NOT NULL DEFAULT 'no_orders'
                           CHECK (retention_status IN ('no_orders', 'active', 'at_risk', 'lapsed')),
  retention_excluded     boolean NOT NULL DEFAULT false,                 -- one-off buyers the owner leaves out
  retention_computed_at  timestamptz,
  version                integer NOT NULL DEFAULT 1,                     -- optimistic concurrency
  sample_batch_id        uuid,
  created_by             uuid,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  deleted_at             timestamptz,
  deleted_by             uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_type_id) REFERENCES crm.customer_types (tenant_id, id),
  FOREIGN KEY (tenant_id, owner_user_id) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE INDEX customers_owner_idx ON crm.customers (tenant_id, owner_user_id) WHERE deleted_at IS NULL;
CREATE INDEX customers_name_trgm ON crm.customers USING gin (name extensions.gin_trgm_ops);
CREATE INDEX customers_phone_idx ON crm.customers (tenant_id, phone_digits) WHERE phone_digits IS NOT NULL;
CREATE INDEX customers_wa_idx ON crm.customers (tenant_id, whatsapp_digits) WHERE whatsapp_digits IS NOT NULL;
CREATE INDEX customers_email_idx ON crm.customers (tenant_id, email_norm) WHERE email_norm IS NOT NULL;
CREATE INDEX customers_retention_idx ON crm.customers (tenant_id, retention_status, next_order_due_on)
  WHERE deleted_at IS NULL;
CREATE INDEX customers_sample_idx ON crm.customers (tenant_id, sample_batch_id) WHERE sample_batch_id IS NOT NULL;
CREATE TRIGGER customers_touch BEFORE UPDATE ON crm.customers FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- The contact person (spec) is the primary contact; more contacts are optional.
CREATE TABLE crm.contacts (
  tenant_id       uuid NOT NULL,
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  customer_id     uuid NOT NULL,
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  job_title       text CHECK (char_length(job_title) <= 80),
  phone           text CHECK (char_length(phone) <= 32),
  phone_digits    text CHECK (phone_digits ~ '^[0-9]{4,15}$'),
  whatsapp        text CHECK (char_length(whatsapp) <= 32),
  whatsapp_digits text CHECK (whatsapp_digits ~ '^[0-9]{4,15}$'),
  email           text CHECK (char_length(email) <= 254),
  email_norm      text CHECK (email_norm = lower(email_norm)),
  is_primary      boolean NOT NULL DEFAULT false,
  sample_batch_id uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX contacts_one_primary ON crm.contacts (tenant_id, customer_id) WHERE is_primary;
CREATE INDEX contacts_customer_idx ON crm.contacts (tenant_id, customer_id);
CREATE INDEX contacts_name_trgm ON crm.contacts USING gin (name extensions.gin_trgm_ops);
CREATE INDEX contacts_phone_idx ON crm.contacts (tenant_id, phone_digits) WHERE phone_digits IS NOT NULL;
CREATE INDEX contacts_email_idx ON crm.contacts (tenant_id, email_norm) WHERE email_norm IS NOT NULL;
CREATE TRIGGER contacts_touch BEFORE UPDATE ON crm.contacts FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

CREATE TABLE crm.customer_tags (
  tenant_id   uuid NOT NULL,
  customer_id uuid NOT NULL,
  tag_id      uuid NOT NULL,
  PRIMARY KEY (tenant_id, customer_id, tag_id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, tag_id) REFERENCES crm.tags (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX customer_tags_tag_idx ON crm.customer_tags (tenant_id, tag_id);

-- "Products they buy": chosen by hand here; products from sales and QuickBooks invoices are added to the view.
CREATE TABLE crm.customer_products (
  tenant_id   uuid NOT NULL,
  customer_id uuid NOT NULL,
  product_id  uuid NOT NULL,
  added_by    uuid,
  added_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, customer_id, product_id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES crm.products (tenant_id, id)
);

CREATE TABLE crm.lead_sources (
  tenant_id       uuid NOT NULL REFERENCES crm.tenants (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  position        integer NOT NULL DEFAULT 0,
  archived_at     timestamptz,
  sample_batch_id uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX lead_sources_name_uq ON crm.lead_sources (tenant_id, lower(name)) WHERE archived_at IS NULL;

CREATE TABLE crm.leads (
  tenant_id             uuid NOT NULL REFERENCES crm.tenants (id),
  id                    uuid NOT NULL DEFAULT gen_random_uuid(),
  name                  text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  company_name          text CHECK (char_length(company_name) <= 120),
  phone                 text CHECK (char_length(phone) <= 32),
  phone_digits          text CHECK (phone_digits ~ '^[0-9]{4,15}$'),
  whatsapp              text CHECK (char_length(whatsapp) <= 32),
  whatsapp_digits       text CHECK (whatsapp_digits ~ '^[0-9]{4,15}$'),
  email                 text CHECK (char_length(email) <= 254),
  email_norm            text CHECK (email_norm = lower(email_norm)),
  source_id             uuid,
  source_detail         text CHECK (char_length(source_detail) <= 200),
  estimated_value_minor bigint CHECK (estimated_value_minor >= 0),
  status                text NOT NULL DEFAULT 'new'
                          CHECK (status IN ('new', 'contacted', 'qualified', 'lost', 'converted')),
  lost_reason           text CHECK (char_length(lost_reason) <= 200),
  owner_user_id         uuid,
  notes                 text CHECK (char_length(notes) <= 10000),
  converted_customer_id uuid,
  converted_deal_id     uuid,                                   -- FK added after deals
  converted_at          timestamptz,
  converted_by          uuid,
  version               integer NOT NULL DEFAULT 1,
  sample_batch_id       uuid,
  created_by            uuid,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  deleted_by            uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, source_id) REFERENCES crm.lead_sources (tenant_id, id),
  FOREIGN KEY (tenant_id, owner_user_id) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, converted_customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id),
  CHECK ((status = 'converted') = (converted_customer_id IS NOT NULL))
);
CREATE INDEX leads_status_idx ON crm.leads (tenant_id, status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX leads_owner_idx ON crm.leads (tenant_id, owner_user_id) WHERE deleted_at IS NULL;
CREATE INDEX leads_name_trgm ON crm.leads USING gin ((name || ' ' || coalesce(company_name, '')) extensions.gin_trgm_ops);
CREATE INDEX leads_phone_idx ON crm.leads (tenant_id, phone_digits) WHERE phone_digits IS NOT NULL;
CREATE INDEX leads_email_idx ON crm.leads (tenant_id, email_norm) WHERE email_norm IS NOT NULL;
CREATE TRIGGER leads_touch BEFORE UPDATE ON crm.leads FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

CREATE TABLE crm.pipelines (
  tenant_id  uuid NOT NULL REFERENCES crm.tenants (id),
  id         uuid NOT NULL DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX pipelines_one_default ON crm.pipelines (tenant_id) WHERE is_default;

-- Stages the owner can rename, reorder, add and remove. Won and Lost are outcomes, not stages.
CREATE TABLE crm.pipeline_stages (
  tenant_id   uuid NOT NULL,
  id          uuid NOT NULL DEFAULT gen_random_uuid(),
  pipeline_id uuid NOT NULL,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  position    integer NOT NULL,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, pipeline_id) REFERENCES crm.pipelines (tenant_id, id)
);
CREATE UNIQUE INDEX pipeline_stages_name_uq ON crm.pipeline_stages (tenant_id, pipeline_id, lower(name))
  WHERE archived_at IS NULL;
CREATE TRIGGER pipeline_stages_touch BEFORE UPDATE ON crm.pipeline_stages
  FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- Reasons for won and lost (one-tap chips, owner-editable).
CREATE TABLE crm.outcome_reasons (
  tenant_id       uuid NOT NULL REFERENCES crm.tenants (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  kind            text NOT NULL CHECK (kind IN ('won', 'lost')),
  label           text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 60),
  position        integer NOT NULL DEFAULT 0,
  archived_at     timestamptz,
  sample_batch_id uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);

CREATE TABLE crm.deals (
  tenant_id         uuid NOT NULL REFERENCES crm.tenants (id),
  id                uuid NOT NULL DEFAULT gen_random_uuid(),
  pipeline_id       uuid NOT NULL,
  stage_id          uuid NOT NULL,
  board_rank        double precision NOT NULL DEFAULT 0,     -- order inside a column; rebalanced when gaps close
  title             text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  customer_id       uuid NOT NULL,
  contact_id        uuid,
  lead_id           uuid,                                     -- the lead it came from
  value_minor       bigint NOT NULL DEFAULT 0 CHECK (value_minor >= 0),
  currency          char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  expected_close_on date,
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'won', 'lost')),
  closed_at         timestamptz,
  close_reason_id   uuid,
  close_note        text CHECK (char_length(close_note) <= 500),
  qbo_action        text CHECK (qbo_action IN ('estimate', 'invoice', 'none')),   -- chosen when won (Phase 5)
  owner_user_id     uuid,
  stage_entered_at  timestamptz NOT NULL DEFAULT now(),
  version           integer NOT NULL DEFAULT 1,
  sample_batch_id   uuid,
  created_by        uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  deleted_by        uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, pipeline_id) REFERENCES crm.pipelines (tenant_id, id),
  FOREIGN KEY (tenant_id, stage_id) REFERENCES crm.pipeline_stages (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id) REFERENCES crm.contacts (tenant_id, id),
  FOREIGN KEY (tenant_id, lead_id) REFERENCES crm.leads (tenant_id, id),
  FOREIGN KEY (tenant_id, close_reason_id) REFERENCES crm.outcome_reasons (tenant_id, id),
  FOREIGN KEY (tenant_id, owner_user_id) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id),
  CHECK (status = 'open' OR (closed_at IS NOT NULL AND close_reason_id IS NOT NULL))
);
CREATE INDEX deals_board_idx ON crm.deals (tenant_id, stage_id, board_rank) WHERE status = 'open' AND deleted_at IS NULL;
CREATE INDEX deals_customer_idx ON crm.deals (tenant_id, customer_id);
CREATE INDEX deals_owner_idx ON crm.deals (tenant_id, owner_user_id) WHERE deleted_at IS NULL;
CREATE INDEX deals_closed_idx ON crm.deals (tenant_id, status, closed_at) WHERE status <> 'open';
CREATE TRIGGER deals_touch BEFORE UPDATE ON crm.deals FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

ALTER TABLE crm.leads ADD FOREIGN KEY (tenant_id, converted_deal_id) REFERENCES crm.deals (tenant_id, id);

-- Product lines on a deal, so a won deal can become a QuickBooks estimate or invoice with lines (spec §5).
CREATE TABLE crm.deal_lines (
  tenant_id        uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  deal_id          uuid NOT NULL,
  product_id       uuid,
  description      text CHECK (char_length(description) <= 4000),
  qty              numeric(12,3) NOT NULL CHECK (qty > 0),
  unit_price_minor bigint NOT NULL CHECK (unit_price_minor >= 0),
  line_total_minor bigint NOT NULL CHECK (line_total_minor >= 0),
  position         integer NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, product_id) REFERENCES crm.products (tenant_id, id)
);
CREATE INDEX deal_lines_deal_idx ON crm.deal_lines (tenant_id, deal_id);

-- Stage moves, for "days to close" and pipeline history.
CREATE TABLE crm.deal_stage_history (
  tenant_id     uuid NOT NULL,
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  deal_id       uuid NOT NULL,
  from_stage_id uuid,
  to_stage_id   uuid,
  to_status     text CHECK (to_status IN ('open', 'won', 'lost')),
  moved_by      uuid,
  moved_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX deal_stage_history_deal_idx ON crm.deal_stage_history (tenant_id, deal_id, moved_at);

-- Communication history: calls, WhatsApp messages, emails, visits, meetings (and plain notes).
CREATE TABLE crm.activities (
  tenant_id        uuid NOT NULL REFERENCES crm.tenants (id),
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  kind             text NOT NULL CHECK (kind IN ('call', 'whatsapp', 'email', 'visit', 'meeting', 'note')),
  direction        text CHECK (direction IN ('outgoing', 'incoming')),
  occurred_at      timestamptz NOT NULL DEFAULT now(),
  duration_minutes integer CHECK (duration_minutes BETWEEN 0 AND 1440),
  summary          text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 5000),
  outcome          text CHECK (char_length(outcome) <= 200),
  customer_id      uuid,
  lead_id          uuid,
  deal_id          uuid,
  contact_id       uuid,
  via              text NOT NULL DEFAULT 'typed' CHECK (via IN ('typed', 'one_tap', 'assistant', 'quickbooks', 'sample')),
  created_by       uuid NOT NULL,
  sample_batch_id  uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  deleted_by       uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, lead_id) REFERENCES crm.leads (tenant_id, id),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id) REFERENCES crm.contacts (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id),
  CHECK (num_nonnulls(customer_id, lead_id, deal_id) >= 1)
);
CREATE INDEX activities_customer_idx ON crm.activities (tenant_id, customer_id, occurred_at DESC) WHERE customer_id IS NOT NULL;
CREATE INDEX activities_lead_idx ON crm.activities (tenant_id, lead_id, occurred_at DESC) WHERE lead_id IS NOT NULL;
CREATE INDEX activities_deal_idx ON crm.activities (tenant_id, deal_id, occurred_at DESC) WHERE deal_id IS NOT NULL;
CREATE INDEX activities_recent_idx ON crm.activities (tenant_id, occurred_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX activities_author_idx ON crm.activities (tenant_id, created_by, occurred_at DESC);
CREATE TRIGGER activities_touch BEFORE UPDATE ON crm.activities FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- Follow-ups (tasks) with due dates, priority and repeats.
CREATE TABLE crm.tasks (
  tenant_id         uuid NOT NULL REFERENCES crm.tenants (id),
  id                uuid NOT NULL DEFAULT gen_random_uuid(),
  title             text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  notes             text CHECK (char_length(notes) <= 5000),
  due_on            date NOT NULL,                             -- business time zone
  due_time          time,
  priority          text NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'normal', 'low')),
  -- Repeats (OWNER-DECISIONS D23): every N weeks (1-52), every N months (1-24), or once a year. The next date is
  -- counted from the due date, not from when it was ticked off (PHASE-2-BRIEF.md §4.3).
  repeat            text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'weekly', 'monthly', 'yearly')),
  repeat_every      smallint NOT NULL DEFAULT 1,
  repeat_day        smallint CHECK (repeat_day BETWEEN 1 AND 31),   -- monthly, yearly: the day first chosen (31 -> month end)
  repeat_month      smallint CHECK (repeat_month BETWEEN 1 AND 12), -- yearly: the month (29 February -> 28th in other years)
  series_id         uuid,                                      -- same for every occurrence of a repeat
  assigned_to       uuid NOT NULL,
  customer_id       uuid,
  lead_id           uuid,
  deal_id           uuid,
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'cancelled')),
  completed_at      timestamptz,
  completed_by      uuid,
  created_by        uuid,
  sample_batch_id   uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  deleted_by        uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, assigned_to) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, lead_id) REFERENCES crm.leads (tenant_id, id),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id),
  CHECK ((status = 'done') = (completed_at IS NOT NULL)),
  CHECK (repeat = 'none' OR series_id IS NOT NULL),
  CONSTRAINT tasks_repeat_shape CHECK (
       (repeat = 'none'    AND repeat_every = 1 AND repeat_day IS NULL AND repeat_month IS NULL)
    OR (repeat = 'weekly'  AND repeat_every BETWEEN 1 AND 52 AND repeat_day IS NULL AND repeat_month IS NULL)
    OR (repeat = 'monthly' AND repeat_every BETWEEN 1 AND 24 AND repeat_day IS NOT NULL AND repeat_month IS NULL)
    OR (repeat = 'yearly'  AND repeat_every = 1 AND repeat_day IS NOT NULL AND repeat_month IS NOT NULL))
);
CREATE INDEX tasks_open_idx ON crm.tasks (tenant_id, assigned_to, due_on) WHERE status = 'open' AND deleted_at IS NULL;
CREATE INDEX tasks_customer_idx ON crm.tasks (tenant_id, customer_id) WHERE customer_id IS NOT NULL;
CREATE UNIQUE INDEX tasks_one_open_per_series ON crm.tasks (tenant_id, series_id)
  WHERE status = 'open' AND series_id IS NOT NULL AND deleted_at IS NULL;   -- a double tap on Done adds one repeat
CREATE TRIGGER tasks_touch BEFORE UPDATE ON crm.tasks FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- The business's industry (OWNER-DECISIONS D17-D22, PHASE-2-BRIEF.md §4.2). One row once chosen at sign-up or in
-- Settings > Your industry; no row, or industry_key NULL ("Something else"), means the plain words and stages. The
-- words are copied from the catalogue version the business chose, so a later catalogue never changes them silently.
-- Writes: settings.business; a change after the first choice also needs a fresh code (guard in PART 11d).
CREATE TABLE crm.tenant_industry (
  tenant_id          uuid PRIMARY KEY REFERENCES crm.tenants (id),
  industry_key       text CHECK (industry_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(industry_key) <= 60),
  catalogue_version  integer NOT NULL CHECK (catalogue_version >= 1),
  customer_word_one  text NOT NULL DEFAULT 'customer' CHECK (char_length(customer_word_one) BETWEEN 1 AND 30),
  customer_word_many text NOT NULL DEFAULT 'customers' CHECK (char_length(customer_word_many) BETWEEN 1 AND 30),
  deal_word_one      text NOT NULL DEFAULT 'deal' CHECK (char_length(deal_word_one) BETWEEN 1 AND 30),
  deal_word_many     text NOT NULL DEFAULT 'deals' CHECK (char_length(deal_word_many) BETWEEN 1 AND 30),
  -- The catalogue's last two stages name the Won and Lost buttons ("Collected", "Did not buy"); deals.status stays
  -- won or lost, so reports never depend on these words (PHASE-2-BRIEF.md §2.2).
  won_label          text NOT NULL DEFAULT 'Won' CHECK (char_length(won_label) BETWEEN 1 AND 22),
  lost_label         text NOT NULL DEFAULT 'Lost' CHECK (char_length(lost_label) BETWEEN 1 AND 22),
  chosen_by          uuid,
  chosen_at          timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, chosen_by) REFERENCES crm.memberships (tenant_id, user_id),
  CHECK ((customer_word_one || customer_word_many || deal_word_one || deal_word_many || won_label || lost_label)
         !~ '[[:cntrl:]<>]')
);

-- Extra fields on customer cards, brought by the industry (catalogue "fields"). The key is "<name_slug>:<kind>", so a
-- field of the same name but another kind is a different field. A field the owner turns off, or that a new industry
-- does not bring, is hidden (enabled = false) and its values are kept: never dropped (INDUSTRIES.md §9.3).
CREATE TABLE crm.extra_fields (
  tenant_id         uuid NOT NULL REFERENCES crm.tenants (id),
  id                uuid NOT NULL DEFAULT gen_random_uuid(),
  field_key         text NOT NULL CHECK (field_key ~ '^[a-z0-9]+(_[a-z0-9]+)*:(text|date|choice|yesno|money|number|phone)$'
                                         AND char_length(field_key) <= 60),
  kind              text NOT NULL CHECK (kind IN ('text', 'date', 'choice', 'yesno', 'money', 'number', 'phone')),
  label             text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 30),
  hint              text CHECK (char_length(hint) <= 120),
  options           jsonb NOT NULL DEFAULT '[]'
                      CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) <= 40
                             AND octet_length(options::text) <= 4000),   -- choice: the list; [] = the owner's own list
  position          integer NOT NULL DEFAULT 0,
  enabled           boolean NOT NULL DEFAULT true,
  industry_key      text CHECK (char_length(industry_key) <= 60),      -- the industry that brought it
  catalogue_version integer NOT NULL CHECK (catalogue_version >= 1),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, field_key),
  CHECK (split_part(field_key, ':', 2) = kind),
  CHECK (kind = 'choice' OR options = '[]'::jsonb)
);
CREATE TRIGGER extra_fields_touch BEFORE UPDATE ON crm.extra_fields FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- One value per field per customer, in the column for the field's kind (text, phone and choice in value_text; money
-- in minor units of the business currency). Follows the customer's scope (PART 12j); goes with the customer when the
-- customer is finally removed.
CREATE TABLE crm.extra_field_values (
  tenant_id    uuid NOT NULL REFERENCES crm.tenants (id),
  field_id     uuid NOT NULL,
  customer_id  uuid NOT NULL,
  value_text   text CHECK (char_length(value_text) <= 2000),
  value_number numeric(18,4),
  value_minor  bigint,
  value_date   date,
  value_bool   boolean,
  updated_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, field_id, customer_id),
  FOREIGN KEY (tenant_id, field_id) REFERENCES crm.extra_fields (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, updated_by) REFERENCES crm.memberships (tenant_id, user_id),
  CHECK (num_nonnulls(value_text, value_number, value_minor, value_date, value_bool) = 1)
);
CREATE INDEX extra_field_values_customer_idx ON crm.extra_field_values (tenant_id, customer_id);
CREATE INDEX extra_field_values_date_idx ON crm.extra_field_values (tenant_id, field_id, value_date)
  WHERE value_date IS NOT NULL;                                         -- "birthdays this month" and phase 4 reports
-- The value must sit in the column for its field's kind.
CREATE FUNCTION crm.check_extra_value() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE k text; ok boolean;
BEGIN
  SELECT f.kind INTO k FROM crm.extra_fields f WHERE f.tenant_id = NEW.tenant_id AND f.id = NEW.field_id;
  ok := CASE k
          WHEN 'text' THEN NEW.value_text IS NOT NULL WHEN 'phone' THEN NEW.value_text IS NOT NULL
          WHEN 'choice' THEN NEW.value_text IS NOT NULL WHEN 'number' THEN NEW.value_number IS NOT NULL
          WHEN 'money' THEN NEW.value_minor IS NOT NULL WHEN 'date' THEN NEW.value_date IS NOT NULL
          WHEN 'yesno' THEN NEW.value_bool IS NOT NULL ELSE false END;
  IF NOT coalesce(ok, false) THEN
    RAISE EXCEPTION 'value does not match the field kind' USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER extra_field_values_kind BEFORE INSERT OR UPDATE ON crm.extra_field_values
  FOR EACH ROW EXECUTE FUNCTION crm.check_extra_value();

-- Stored file bytes per business (OWNER-DECISIONS D24): photos, PDFs, logos and import files all count. Kept by the
-- trigger below only (no request or job may write it: PART 12g); the platform raises a business's quota by support
-- action. An upload that would pass the quota is refused in the same transaction ("storage_full").
CREATE TABLE crm.tenant_storage (
  tenant_id   uuid PRIMARY KEY REFERENCES crm.tenants (id),
  used_bytes  bigint NOT NULL DEFAULT 0 CHECK (used_bytes >= 0),
  quota_bytes bigint NOT NULL DEFAULT 2147483648 CHECK (quota_bytes BETWEEN 0 AND 1099511627776),   -- 2 GB
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION crm.count_file_bytes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, pg_temp AS $$
DECLARE used bigint; quota bigint;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO crm.tenant_storage AS s (tenant_id, used_bytes) VALUES (NEW.tenant_id, NEW.bytes)
      ON CONFLICT (tenant_id) DO UPDATE SET used_bytes = s.used_bytes + EXCLUDED.used_bytes, updated_at = now()
      RETURNING s.used_bytes, s.quota_bytes INTO used, quota;
    IF used > quota THEN
      RAISE EXCEPTION 'storage_full' USING ERRCODE = 'program_limit_exceeded';
    END IF;
  ELSE
    UPDATE crm.tenant_storage SET used_bytes = greatest(used_bytes - OLD.bytes, 0), updated_at = now()
      WHERE tenant_id = OLD.tenant_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER files_count_bytes AFTER INSERT OR DELETE ON crm.files FOR EACH ROW EXECUTE FUNCTION crm.count_file_bytes();

-- =====================================================================================================================
-- PART 8. Sales (orders) with lines, retention snapshots, imports                                [Phase 2 / 4 / 5]
-- =====================================================================================================================
CREATE TABLE crm.sales (
  tenant_id        uuid NOT NULL REFERENCES crm.tenants (id),
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  number           text NOT NULL CHECK (number ~ '^S-[0-9]{6,}$'),      -- also the QuickBooks DocNumber (<= 21)
  customer_id      uuid NOT NULL,
  contact_id       uuid,
  sale_date        date NOT NULL,
  due_date         date,
  status           text NOT NULL DEFAULT 'recorded' CHECK (status IN ('draft', 'recorded', 'void')),
  subtotal_minor   bigint NOT NULL CHECK (subtotal_minor >= 0),
  total_minor      bigint NOT NULL CHECK (total_minor >= 0),
  currency         char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  notes            text CHECK (char_length(notes) <= 2000),              -- internal (QuickBooks PrivateNote)
  customer_memo    text CHECK (char_length(customer_memo) <= 1000),
  deal_id          uuid,
  source           text NOT NULL DEFAULT 'typed'
                     CHECK (source IN ('typed', 'deal', 'import', 'assistant', 'sample')),
  credited_user_id uuid,                                                -- counts toward this person's target
  qbo_state        text NOT NULL DEFAULT 'not_connected'
                     CHECK (qbo_state IN ('not_connected', 'waiting_approval', 'queued', 'sent', 'failed', 'not_sent')),
  version          integer NOT NULL DEFAULT 1,
  sample_batch_id  uuid,
  created_by       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  deleted_by       uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, number),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, contact_id) REFERENCES crm.contacts (tenant_id, id),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id),
  FOREIGN KEY (tenant_id, credited_user_id) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, sample_batch_id) REFERENCES crm.sample_batches (tenant_id, id)
);
CREATE UNIQUE INDEX sales_one_per_deal ON crm.sales (tenant_id, deal_id) WHERE deal_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX sales_customer_idx ON crm.sales (tenant_id, customer_id, sale_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX sales_date_idx ON crm.sales (tenant_id, sale_date) WHERE deleted_at IS NULL AND status = 'recorded';
CREATE INDEX sales_credited_idx ON crm.sales (tenant_id, credited_user_id, sale_date);
CREATE TRIGGER sales_touch BEFORE UPDATE ON crm.sales FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

CREATE TABLE crm.sale_lines (
  tenant_id        uuid NOT NULL,
  id               uuid NOT NULL DEFAULT gen_random_uuid(),
  sale_id          uuid NOT NULL,
  product_id       uuid,                                     -- QuickBooks needs an Item per line: default item if NULL
  description      text CHECK (char_length(description) <= 4000),
  qty              numeric(12,3) NOT NULL CHECK (qty > 0),
  unit_price_minor bigint NOT NULL CHECK (unit_price_minor >= 0),
  line_total_minor bigint NOT NULL CHECK (line_total_minor >= 0),
  tax_code         text CHECK (char_length(tax_code) <= 40), -- CRM tax choice, mapped to a QuickBooks TaxCode
  position         integer NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, sale_id) REFERENCES crm.sales (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, product_id) REFERENCES crm.products (tenant_id, id)
);
CREATE INDEX sale_lines_sale_idx ON crm.sale_lines (tenant_id, sale_id);
CREATE INDEX sale_lines_product_idx ON crm.sale_lines (tenant_id, product_id);

-- [from phase 4] Month-end retention figures for the trend chart (spec §4).
CREATE TABLE crm.retention_snapshots (
  tenant_id      uuid NOT NULL REFERENCES crm.tenants (id),
  month          date NOT NULL CHECK (extract(day FROM month) = 1),
  base_customers integer NOT NULL,          -- bought in the previous period
  retained       integer NOT NULL,          -- ... and again in this period
  active         integer NOT NULL,
  at_risk        integer NOT NULL,
  lapsed         integer NOT NULL,
  computed_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, month)
);

-- CSV imports (customers, leads, products in Phase 2; sales in Phase 5). Errors keep row numbers and a plain reason,
-- never the row's content.
CREATE TABLE crm.imports (
  tenant_id    uuid NOT NULL REFERENCES crm.tenants (id),
  id           uuid NOT NULL DEFAULT gen_random_uuid(),
  kind         text NOT NULL CHECK (kind IN ('customers', 'leads', 'products', 'sales')),
  status       text NOT NULL DEFAULT 'uploaded'
                 CHECK (status IN ('uploaded', 'mapped', 'running', 'done', 'failed', 'cancelled')),
  file_id      uuid,
  mapping      jsonb NOT NULL DEFAULT '{}',
  duplicate_rule text NOT NULL DEFAULT 'skip' CHECK (duplicate_rule IN ('skip', 'update', 'add')),
  total_rows   integer,
  created_rows integer NOT NULL DEFAULT 0,
  updated_rows integer NOT NULL DEFAULT 0,
  skipped_rows integer NOT NULL DEFAULT 0,
  errors       jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_array_length(errors) <= 200),
  created_by   uuid NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, file_id) REFERENCES crm.files (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES crm.memberships (tenant_id, user_id)
);

-- =====================================================================================================================
-- PART 9. QuickBooks Online (optional, per business)                                                     [Phase 5]
-- =====================================================================================================================
CREATE TABLE crm.qbo_connections (
  tenant_id               uuid PRIMARY KEY REFERENCES crm.tenants (id),
  status                  text NOT NULL CHECK (status IN ('connected', 'needs_reconnect', 'disconnected', 'error')),
  environment             text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  realm_id_enc            text NOT NULL,                     -- QuickBooks company id, encrypted (AAD qbo|tenant|realm_hash)
  realm_hmac              bytea NOT NULL UNIQUE CHECK (octet_length(realm_hmac) = 32),
  access_token_enc        text,
  access_expires_at       timestamptz,
  refresh_token_enc       text,
  refresh_expires_at      timestamptz,                       -- rolling ~100 days
  refresh_hard_expires_at timestamptz,                       -- 5-year cap; owner warned 30 days before
  company_name            text CHECK (char_length(company_name) <= 200),
  company_country         char(2),
  home_currency           char(3),
  multicurrency           boolean,
  custom_txn_numbers      boolean,
  allow_estimates         boolean,
  using_sales_tax         boolean,
  -- the owner's choices
  won_deal_action         text NOT NULL DEFAULT 'ask' CHECK (won_deal_action IN ('estimate', 'invoice', 'ask', 'nothing')),
  approve_documents       boolean NOT NULL DEFAULT false,    -- "require approval before documents go to QuickBooks"
  approve_customers       boolean NOT NULL DEFAULT false,
  default_item_qbo_id     text,
  income_account_qbo_id   text,
  prices_include_tax      boolean NOT NULL DEFAULT false,
  tax_code_map            jsonb NOT NULL DEFAULT '{}',
  -- sync state (one CDC call every 15 minutes, offset per business)
  cdc_cursor              timestamptz,
  next_run_at             timestamptz,
  run_offset_seconds      integer NOT NULL DEFAULT 0 CHECK (run_offset_seconds BETWEEN 0 AND 899),
  dirty_since             timestamptz,                       -- set by a verified webhook: run early
  last_success_at         timestamptz,
  last_error_plain        text CHECK (char_length(last_error_plain) <= 300),
  consecutive_failures    integer NOT NULL DEFAULT 0,
  connected_by            uuid,
  connected_at            timestamptz,
  disconnected_at         timestamptz,
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX qbo_connections_due_idx ON crm.qbo_connections (next_run_at) WHERE status = 'connected';
CREATE TRIGGER qbo_connections_touch BEFORE UPDATE ON crm.qbo_connections
  FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- Webhook routing before the business is known: realm HMAC -> business. Readable by the app for lookups only;
-- a business can add or remove only its own row (policies in PART 12).
CREATE TABLE crm.qbo_realm_directory (
  realm_hmac bytea PRIMARY KEY CHECK (octet_length(realm_hmac) = 32),
  tenant_id  uuid NOT NULL UNIQUE REFERENCES crm.tenants (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crm.qbo_oauth_states (
  state_hash  bytea PRIMARY KEY CHECK (octet_length(state_hash) = 32),
  tenant_id   uuid NOT NULL,
  user_id     uuid NOT NULL,
  session_ref text NOT NULL CHECK (session_ref ~ '^[0-9a-f]{16}$'),
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,                          -- 10 minutes, single use
  used_at     timestamptz,
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

-- CRM record <-> QuickBooks entity. Unique both ways: never two QuickBooks customers for one CRM customer.
CREATE TABLE crm.qbo_links (
  tenant_id        uuid NOT NULL,
  crm_type         text NOT NULL CHECK (crm_type IN ('customer', 'product', 'sale', 'deal')),
  crm_id           uuid NOT NULL,
  qbo_type         text NOT NULL CHECK (qbo_type IN ('Customer', 'Item', 'Invoice', 'Estimate')),
  qbo_id           text NOT NULL CHECK (qbo_id ~ '^[0-9]{1,20}$'),
  sync_token       text,
  last_pushed_hash bytea,
  linked_how       text NOT NULL CHECK (linked_how IN ('created', 'matched_by_owner', 'found_existing')),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, crm_type, crm_id, qbo_type),
  UNIQUE (tenant_id, qbo_type, qbo_id),
  FOREIGN KEY (tenant_id) REFERENCES crm.qbo_connections (tenant_id)
);

-- Durable outbox (CRM -> QuickBooks). One row per logical write, created in the same transaction as the CRM change.
-- It is also the "failed" list (Retry button) and the approvals list.
CREATE TABLE crm.qbo_outbox (
  tenant_id       uuid NOT NULL,
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  kind            text NOT NULL CHECK (kind IN ('customer_upsert', 'item_upsert', 'invoice_create', 'estimate_create')),
  crm_type        text NOT NULL CHECK (crm_type IN ('customer', 'product', 'sale', 'deal')),
  crm_id          uuid NOT NULL,
  status          text NOT NULL CHECK (status IN ('waiting_approval', 'queued', 'in_progress', 'sent', 'failed', 'cancelled')),
  payload_hash    bytea,
  generation      integer NOT NULL DEFAULT 1,
  request_id      text NOT NULL CHECK (char_length(request_id) <= 50),   -- same id for every transport retry
  attempts        integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  outcome_unknown boolean NOT NULL DEFAULT false,                       -- look up before creating again
  last_error_code text CHECK (char_length(last_error_code) <= 20),
  last_error_plain text CHECK (char_length(last_error_plain) <= 300),
  intuit_tid      text CHECK (char_length(intuit_tid) <= 80),
  qbo_id          text,
  created_by      uuid,
  approved_by     uuid,
  approved_at     timestamptz,
  cancelled_by    uuid,
  deal_id         uuid,           -- the deal this document belongs to; set by trigger qbo_outbox_deal, never by the app
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES crm.qbo_connections (tenant_id),
  FOREIGN KEY (tenant_id, deal_id) REFERENCES crm.deals (tenant_id, id)
);
CREATE UNIQUE INDEX qbo_outbox_one_pending ON crm.qbo_outbox (tenant_id, kind, crm_id)
  WHERE status IN ('waiting_approval', 'queued', 'in_progress', 'failed');
-- One QuickBooks invoice and at most one estimate per deal, whether it comes from the won deal or from the sale
-- recorded with it (critic #11, API.md §3.5): a second one is refused unless the first was cancelled.
CREATE UNIQUE INDEX qbo_outbox_one_document_per_deal ON crm.qbo_outbox (tenant_id, deal_id, kind)
  WHERE deal_id IS NOT NULL AND kind IN ('invoice_create', 'estimate_create') AND status <> 'cancelled';
-- Fills deal_id from the record itself: the deal, or the sale's deal. Runs as crm_owner so the caller's scope
-- cannot hide the sale's deal and the app cannot leave it empty.
CREATE FUNCTION crm.qbo_outbox_deal() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  NEW.deal_id := CASE NEW.crm_type
    WHEN 'deal' THEN NEW.crm_id
    WHEN 'sale' THEN (SELECT x.deal_id FROM crm.sales x WHERE x.tenant_id = NEW.tenant_id AND x.id = NEW.crm_id)
    ELSE NULL END;
  RETURN NEW;
END $$;
CREATE TRIGGER qbo_outbox_deal BEFORE INSERT OR UPDATE OF crm_type, crm_id, deal_id ON crm.qbo_outbox
  FOR EACH ROW EXECUTE FUNCTION crm.qbo_outbox_deal();
CREATE INDEX qbo_outbox_due_idx ON crm.qbo_outbox (tenant_id, next_attempt_at) WHERE status = 'queued';
CREATE TRIGGER qbo_outbox_touch BEFORE UPDATE ON crm.qbo_outbox FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

-- Mirror of what QuickBooks holds (QuickBooks -> CRM): invoices, estimates, payments, credit memos, sales receipts.
CREATE TABLE crm.qbo_documents (
  tenant_id       uuid NOT NULL,
  qbo_type        text NOT NULL CHECK (qbo_type IN ('Invoice', 'Estimate', 'Payment', 'CreditMemo', 'SalesReceipt')),
  qbo_id          text NOT NULL CHECK (qbo_id ~ '^[0-9]{1,20}$'),
  customer_id     uuid,                                    -- linked CRM customer (NULL until matched)
  qbo_customer_id text,
  doc_number      text CHECK (char_length(doc_number) <= 21),
  txn_date        date,
  due_date        date,
  currency        char(3),
  total_minor     bigint,
  balance_minor   bigint,
  status          text CHECK (status IN ('open', 'partly_paid', 'paid', 'void', 'deleted', 'pending', 'accepted',
                    'closed', 'rejected', 'applied')),
  lines           jsonb NOT NULL DEFAULT '[]',             -- [{item, qty, amount}] only
  linked          jsonb NOT NULL DEFAULT '[]',             -- payment -> invoices
  sync_token      text,
  qbo_updated_at  timestamptz,
  emailed_at      timestamptz,                             -- seen as emailed from QuickBooks (alert if it was us)
  crm_sale_id     uuid,
  crm_deal_id     uuid,
  synced_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, qbo_type, qbo_id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, crm_sale_id) REFERENCES crm.sales (tenant_id, id),
  FOREIGN KEY (tenant_id, crm_deal_id) REFERENCES crm.deals (tenant_id, id)
);
CREATE INDEX qbo_documents_customer_idx ON crm.qbo_documents (tenant_id, customer_id, txn_date DESC);
CREATE INDEX qbo_documents_open_idx ON crm.qbo_documents (tenant_id, qbo_type) WHERE balance_minor > 0;

-- What each customer owes, from QuickBooks (open invoice balances summed per currency by the sync job). Kept apart
-- from crm.customers so that "See accounting" is enforced by the database (PART 12), for the app and the assistant.
CREATE TABLE crm.customer_balances (
  tenant_id   uuid NOT NULL,
  customer_id uuid NOT NULL,
  currency    char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  owed_minor  bigint NOT NULL,
  synced_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, customer_id, currency),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES crm.customers (tenant_id, id)
);

-- Verified webhook events, deduplicated by CloudEvent id. They only mark the business "dirty".
CREATE TABLE crm.qbo_webhook_events (
  event_id    text PRIMARY KEY CHECK (char_length(event_id) <= 100),
  tenant_id   uuid NOT NULL REFERENCES crm.tenants (id),
  type        text NOT NULL CHECK (char_length(type) <= 80),
  entity_id   text CHECK (char_length(entity_id) <= 40),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX qbo_webhook_events_tenant_idx ON crm.qbo_webhook_events (tenant_id, received_at);

-- Read calls are metered by Intuit for the whole app (CorePlus). Count per business per day; alert at 70%.
CREATE TABLE crm.qbo_call_meter (
  tenant_id uuid NOT NULL REFERENCES crm.tenants (id),
  day       date NOT NULL,
  core      integer NOT NULL DEFAULT 0,
  coreplus  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, day)
);

CREATE TABLE crm.qbo_sync_runs (
  tenant_id   uuid NOT NULL REFERENCES crm.tenants (id),
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind        text NOT NULL CHECK (kind IN ('cdc', 'full', 'reconcile', 'push', 'refresh')),
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  objects     integer NOT NULL DEFAULT 0,
  outcome     text CHECK (outcome IN ('ok', 'partial', 'failed')),
  error_plain text CHECK (char_length(error_plain) <= 300),
  intuit_tid  text CHECK (char_length(intuit_tid) <= 80)
);
CREATE INDEX qbo_sync_runs_tenant_idx ON crm.qbo_sync_runs (tenant_id, started_at DESC);

-- =====================================================================================================================
-- PART 10. AI assistant (AI-ASSISTANT.md §11)                                                             [Phase 6]
-- =====================================================================================================================
CREATE TABLE crm.ai_settings (
  tenant_id           uuid PRIMARY KEY REFERENCES crm.tenants (id),
  enabled             boolean NOT NULL DEFAULT true,
  daily_questions     integer NOT NULL DEFAULT 15 CHECK (daily_questions BETWEEN 0 AND 100),
  daily_photos        integer NOT NULL DEFAULT 5 CHECK (daily_photos BETWEEN 0 AND 100),
  keep_photos_default boolean NOT NULL DEFAULT false,
  anthropic_profile_id text,
  updated_by          uuid,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crm.ai_person_limits (
  tenant_id       uuid NOT NULL,
  user_id         uuid NOT NULL,
  enabled         boolean,                                  -- NULL = business default
  daily_questions integer CHECK (daily_questions BETWEEN 0 AND 100),
  daily_photos    integer CHECK (daily_photos BETWEEN 0 AND 100),
  PRIMARY KEY (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

-- Reserved atomically before calling Claude: INSERT ... ON CONFLICT DO UPDATE ... WHERE questions < limit.
CREATE TABLE crm.ai_daily_usage (
  tenant_id uuid NOT NULL,
  user_id   uuid NOT NULL,
  day       date NOT NULL,                                  -- the business's calendar day
  questions integer NOT NULL DEFAULT 0,
  photos    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, user_id, day),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

CREATE TABLE crm.ai_usage (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id           uuid NOT NULL REFERENCES crm.tenants (id),
  user_id             uuid,
  conversation_id     uuid,
  route               text NOT NULL CHECK (route IN ('chat', 'photo', 'prewarm')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  models              text[] NOT NULL,
  request_ids         text[] NOT NULL,
  stop_reason         text,
  refusal_category    text,
  fallback_used       boolean NOT NULL DEFAULT false,
  tool_calls          jsonb NOT NULL DEFAULT '[]',          -- tool names and row counts, never results
  input_tokens        integer NOT NULL DEFAULT 0,
  cache_write_5m      integer NOT NULL DEFAULT 0,
  cache_write_1h      integer NOT NULL DEFAULT 0,
  cache_read          integer NOT NULL DEFAULT 0,
  output_tokens       integer NOT NULL DEFAULT 0,
  cost_microusd       bigint NOT NULL DEFAULT 0,
  price_as_of         date NOT NULL,
  ttft_ms             integer,
  total_ms            integer,
  error_class         text,
  injection_suspected boolean NOT NULL DEFAULT false
);
CREATE INDEX ai_usage_tenant_idx ON crm.ai_usage (tenant_id, created_at);

CREATE TABLE crm.ai_conversations (
  tenant_id  uuid NOT NULL,
  id         uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL,
  model      text NOT NULL,
  title      text CHECK (char_length(title) <= 80),
  turns      integer NOT NULL DEFAULT 0,
  closed     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_at    timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,                          -- 30 days by default
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);
CREATE INDEX ai_conversations_user_idx ON crm.ai_conversations (tenant_id, user_id, last_at DESC);

CREATE TABLE crm.ai_messages (
  tenant_id       uuid NOT NULL,
  conversation_id uuid NOT NULL,
  seq             integer NOT NULL,
  role            text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content_enc     text NOT NULL,                            -- exact content JSON, encrypted (append-only history)
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, conversation_id, seq),
  FOREIGN KEY (tenant_id, conversation_id) REFERENCES crm.ai_conversations (tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE crm.ai_drafts (
  tenant_id           uuid NOT NULL,
  id                  uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL,
  source              text NOT NULL CHECK (source IN ('photo', 'chat')),
  file_id             uuid,
  instruction         text CHECK (char_length(instruction) <= 500),
  draft_enc           text NOT NULL,
  kind                text NOT NULL CHECK (kind IN ('customer', 'lead', 'sale', 'follow_up', 'unclear')),
  status              text NOT NULL CHECK (status IN ('proposed', 'saving', 'saved', 'cancelled', 'expired')),
  created_record_type text CHECK (created_record_type IN ('customer', 'lead', 'sale', 'task')),
  created_record_id   uuid,
  changed_fields      text[],
  created_at          timestamptz NOT NULL DEFAULT now(),
  expires_at          timestamptz NOT NULL,                 -- 24 hours
  decided_at          timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id),
  FOREIGN KEY (tenant_id, file_id) REFERENCES crm.files (tenant_id, id)
);

-- =====================================================================================================================
-- PART 11. Email (mailer port writes here in the same transaction; a job sends)                       [Phase 1]
-- In development and tests MAILER=outbox keeps rows as 'held' so tests can read them. Production refuses 'outbox'.
-- =====================================================================================================================
CREATE TABLE crm.email_outbox (
  tenant_id       uuid NOT NULL REFERENCES crm.tenants (id),
  id              uuid NOT NULL DEFAULT gen_random_uuid(),
  to_user_id      uuid,
  to_email_enc    text,                                    -- NULL: the sending job looks up to_user_id's address
  kind            text NOT NULL CHECK (kind IN ('email_code', 'password_reset', 'security_notice', 'daily_reminder',
                    'owner_alert', 'welcome', 'qbo_notice', 'signup_attempt')),
  subject         text NOT NULL CHECK (char_length(subject) <= 200 AND subject !~ '[\r\n]'),
  body_enc        text,                                    -- text + HTML, encrypted; cleared after sending
  status          text NOT NULL DEFAULT 'queued' CHECK (status IN ('held', 'queued', 'sending', 'sent', 'failed', 'suppressed')),
  attempts        integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  provider_msg_id text CHECK (char_length(provider_msg_id) <= 120),
  error_plain     text CHECK (char_length(error_plain) <= 300),
  dedupe_key      text CHECK (char_length(dedupe_key) <= 120),   -- e.g. daily_reminder|user|2026-12-12
  created_at      timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, to_user_id) REFERENCES crm.users (tenant_id, id),   -- only a person of the same business
  CHECK (to_user_id IS NOT NULL OR to_email_enc IS NOT NULL)
);
CREATE UNIQUE INDEX email_outbox_dedupe ON crm.email_outbox (tenant_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX email_outbox_due_idx ON crm.email_outbox (status, next_attempt_at) WHERE status = 'queued';

-- [from phase 2] Duplicate check across the whole business for people who cannot see every customer (sales reps).
-- Returns only yes/no, never the record. Runs as crm_owner, which gets the business policy but not the scope policy.
CREATE FUNCTION crm.customer_exists_in_business(p_phone_digits text, p_email_norm text) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM crm.customers c
    WHERE c.tenant_id = crm_log.ctx_tenant() AND c.deleted_at IS NULL
      AND ((p_phone_digits IS NOT NULL AND (c.phone_digits = p_phone_digits OR c.whatsapp_digits = p_phone_digits))
        OR (p_email_norm IS NOT NULL AND c.email_norm = p_email_norm)))
$$;

-- [from phase 2] Next per-business number (S-000123). Row lock keeps numbers unique and in order.
CREATE FUNCTION crm.next_sale_number() RETURNS text LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE v bigint;
BEGIN
  INSERT INTO crm.tenant_counters (tenant_id, name, value) VALUES (crm_log.ctx_tenant(), 'sale_number', 1)
  ON CONFLICT (tenant_id, name) DO UPDATE SET value = crm.tenant_counters.value + 1
  RETURNING value INTO v;
  RETURN 'S-' || lpad(v::text, 6, '0');
END $$;


-- =====================================================================================================================
-- PART 11b. Database entry points: the only ways to get a request context, and every change to sign-in secrets
--           [Phase 1; the two-step functions are Phase 3]
--
-- Owned by crm_auth (no login is a member). Each function makes its own checks first. Two kinds of proof:
--   * a raw secret the database hashes itself: the session cookie (begin_request), a reset link, an email-change link,
--     a pending sign-in cookie. The app never stores raw secrets; the database stores only SHA-256 hashes.
--   * a statement signed by the server (crm_log.check_assertion): HMAC(CRM_DB_ASSERT_KEY, purpose|payload|backend
--     pid|unix minute). The key is in the server's environment and in crm_log.keys, never in SQL text, so SQL
--     injection cannot make one. Payloads are listed with each function; the server builds them in
--     server/db/assert.js and a test checks both sides agree (db.assertion_matches_node).
-- Tokens are hashed as sha256(utf8(cookie value)) on both sides.
-- =====================================================================================================================
RESET ROLE;
-- crm_auth's table rights (granted by the table owner before the functions are made).
SET ROLE crm_owner;
GRANT SELECT ON crm.tenants, crm.tenant_settings, crm.teams, crm.memberships, crm.permission_rules,
  crm.person_permission_overrides, crm.permission_defaults, crm.tenant_registry TO crm_auth;
GRANT SELECT, UPDATE ON crm.users TO crm_auth;
GRANT UPDATE (status, paused_reason, paused_at, paused_by) ON crm.memberships TO crm_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON crm.sessions, crm.pending_signins, crm.trusted_devices,
  crm.password_reset_tokens, crm.email_tokens, crm.step_up_grants, crm.email_codes, crm.recovery_codes TO crm_auth;
GRANT INSERT ON crm.security_alerts TO crm_auth;
RESET ROLE;
SET ROLE crm_auth;

-- ---- internal helpers (not executable by anyone but crm_auth) -------------------------------------------------------
CREATE FUNCTION crm.auth_refuse(p_what text) RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'refused: %', p_what USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE FUNCTION crm.auth_permissions(p_tenant uuid, p_user uuid, p_level text, p_owner boolean) RETURNS text[]
  LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT coalesce(array_agg(x.permission ORDER BY x.permission), '{}')
  FROM (
    SELECT d.permission
    FROM crm.permission_defaults d
    LEFT JOIN crm.permission_rules r
      ON d.adjustable AND r.tenant_id = p_tenant AND r.access_level = d.access_level AND r.permission = d.permission
    LEFT JOIN crm.person_permission_overrides o
      ON d.adjustable AND o.tenant_id = p_tenant AND o.user_id = p_user AND o.permission = d.permission
    WHERE d.access_level = p_level AND coalesce(o.allowed, r.allowed, d.allowed)
    UNION ALL
    SELECT 'owner' WHERE p_owner
  ) x
$$;

-- Scope document for crm_log.ctx_scope() (PERMISSIONS.md §3).
CREATE FUNCTION crm.auth_scope(p_tenant uuid, p_user uuid, p_level text, p_manager_scope text) RETURNS jsonb
  LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE
    WHEN p_level IN ('full', 'operations') THEN '{"m": "all"}'::jsonb
    WHEN p_level = 'sales_manager' AND p_manager_scope = 'all' THEN '{"m": "all"}'::jsonb
    WHEN p_level = 'sales_manager' THEN jsonb_build_object('m', 'list', 'n', true, 'l',
      (SELECT jsonb_agg(DISTINCT u.id ORDER BY u.id) FROM (
         SELECT p_user::text AS id
         UNION
         SELECT m.user_id::text FROM crm.memberships m
         JOIN crm.teams t ON t.tenant_id = m.tenant_id AND t.id = m.team_id
         WHERE t.tenant_id = p_tenant AND t.manager_user_id = p_user) u))
    WHEN p_level = 'sales_rep' THEN jsonb_build_object('m', 'list', 'n', false, 'l', jsonb_build_array(p_user::text))
    ELSE '{"m": "none"}'::jsonb
  END
$$;

-- Ends everything that lets a person in: sessions (except p_keep), pending sign-ins, device cookies (all of them, or
-- all but the kept session's own device), step-up grants, emailed codes, and unused reset and email links (critic #5).
-- Deleting a session row also tells open pages and assistant streams to close (trigger sessions_signed_out, PART
-- 11d). p_user NULL = everyone in the business (owner spared if p_spare_owner).
CREATE FUNCTION crm.auth_end_access(p_tenant uuid, p_user uuid, p_keep text, p_spare_owner boolean DEFAULT false)
  RETURNS integer LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, pg_temp AS $$
DECLARE n integer; spared uuid; kept_device uuid;
BEGIN
  IF p_spare_owner THEN
    SELECT m.user_id INTO spared FROM crm.memberships m WHERE m.tenant_id = p_tenant AND m.is_owner;
  END IF;
  IF p_keep IS NOT NULL THEN
    SELECT s.device_id INTO kept_device FROM crm.sessions s
     WHERE s.tenant_id = p_tenant AND encode(substring(s.token_hash FROM 1 FOR 8), 'hex') = p_keep;
  END IF;
  DELETE FROM crm.sessions s
   WHERE s.tenant_id = p_tenant AND (p_user IS NULL OR s.user_id = p_user)
     AND (spared IS NULL OR s.user_id <> spared)
     AND (p_keep IS NULL OR encode(substring(s.token_hash FROM 1 FOR 8), 'hex') <> p_keep);
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM crm.pending_signins x WHERE x.tenant_id = p_tenant AND (p_user IS NULL OR x.user_id = p_user)
     AND (spared IS NULL OR x.user_id <> spared);
  DELETE FROM crm.trusted_devices x WHERE x.tenant_id = p_tenant AND (p_user IS NULL OR x.user_id = p_user)
     AND (spared IS NULL OR x.user_id <> spared) AND x.id IS DISTINCT FROM kept_device;
  DELETE FROM crm.step_up_grants x WHERE x.tenant_id = p_tenant AND (p_user IS NULL OR x.user_id = p_user)
     AND (spared IS NULL OR x.user_id <> spared) AND (p_keep IS NULL OR x.session_ref <> p_keep);
  DELETE FROM crm.email_codes x WHERE x.tenant_id = p_tenant AND (p_user IS NULL OR x.user_id = p_user)
     AND (spared IS NULL OR x.user_id <> spared) AND (p_keep IS NULL OR x.session_ref <> p_keep);
  DELETE FROM crm.password_reset_tokens x WHERE x.tenant_id = p_tenant AND (p_user IS NULL OR x.user_id = p_user)
     AND (spared IS NULL OR x.user_id <> spared) AND x.used_at IS NULL;
  DELETE FROM crm.email_tokens x WHERE x.tenant_id = p_tenant AND (p_user IS NULL OR x.user_id = p_user)
     AND (spared IS NULL OR x.user_id <> spared) AND x.used_at IS NULL;
  RETURN n;
END $$;

CREATE FUNCTION crm.auth_insert_session(p_token_hash bytea, p_tenant uuid, p_user uuid, p_restriction text,
    p_two_step_ok boolean, p_settings_fresh boolean, p_device_hash bytea, p_device_label text, p_ip inet,
    p_user_agent text) RETURNS text
  LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, pg_temp AS $$
DECLARE dev uuid;
BEGIN
  IF p_token_hash IS NULL OR octet_length(p_token_hash) <> 32 THEN PERFORM crm.auth_refuse('token'); END IF;
  IF p_device_hash IS NOT NULL AND p_restriction IS NULL THEN
    INSERT INTO crm.trusted_devices AS d (token_hash, tenant_id, user_id, label, expires_at)
    VALUES (p_device_hash, p_tenant, p_user, left(p_device_label, 80), now() + interval '180 days')
    ON CONFLICT (token_hash) DO UPDATE SET last_used_at = now(), expires_at = now() + interval '180 days'
      WHERE d.tenant_id = EXCLUDED.tenant_id AND d.user_id = EXCLUDED.user_id
    RETURNING d.id INTO dev;
  END IF;
  INSERT INTO crm.sessions (token_hash, tenant_id, user_id, restriction, two_step_ok, absolute_expires_at,
                            settings_fresh_until, device_id, ip, user_agent)
  VALUES (p_token_hash, p_tenant, p_user, p_restriction, coalesce(p_two_step_ok, false),
          now() + CASE WHEN p_restriction IS NULL THEN interval '12 hours' ELSE interval '30 minutes' END,
          CASE WHEN p_settings_fresh THEN now() + interval '10 minutes' END, dev, p_ip, left(p_user_agent, 256));
  IF p_restriction IS NULL THEN
    UPDATE crm.users u SET failed_signins = 0, last_sign_in_at = now() WHERE u.id = p_user;
  END IF;
  RETURN encode(substring(p_token_hash FROM 1 FOR 8), 'hex');
END $$;

-- ---- 1. begin_request: every signed-in request starts here --------------------------------------------------------
-- p_mode 'active' counts as activity; 'passive' (the live-events stream's 60-second re-check, assistant streams) does
-- not. Statuses: ok, restricted, none (no such session), timed_out (idle: signed out), expired (12 h), ended (paused,
-- deactivated or business suspended). For timed_out/expired/ended a "preauth" context is sealed so the app can write
-- the authn.* log row in the same transaction.
CREATE FUNCTION crm.begin_request(p_token text, p_mode text DEFAULT 'active')
  RETURNS TABLE (status text, tenant_id uuid, user_id uuid, access_level text, is_owner boolean, permissions text[],
                 scope jsonb, restriction text, settings_fresh boolean, session_ref text, brand_version integer,
                 limited_users_present boolean)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
DECLARE
  h  bytea;
  s  crm.sessions;
  m  crm.memberships;
  tn crm.tenants;
  ts crm.tenant_settings;
  ref   text;
  restr text;
  perms text[];
  sc    jsonb;
  fresh boolean;
  idle  integer;
BEGIN
  IF p_mode IS NULL OR p_mode NOT IN ('active', 'passive') THEN PERFORM crm.auth_refuse('mode'); END IF;
  IF p_token IS NULL OR char_length(p_token) NOT BETWEEN 32 AND 128 THEN
    status := 'none'; RETURN NEXT; RETURN;
  END IF;
  h := sha256(convert_to(p_token, 'UTF8'));
  SELECT * INTO s FROM crm.sessions x WHERE x.token_hash = h FOR UPDATE;
  IF NOT FOUND THEN status := 'none'; RETURN NEXT; RETURN; END IF;
  ref := encode(substring(h FROM 1 FOR 8), 'hex');
  SELECT * INTO tn FROM crm.tenants x WHERE x.id = s.tenant_id;
  SELECT * INTO m FROM crm.memberships x WHERE x.tenant_id = s.tenant_id AND x.user_id = s.user_id;
  SELECT * INTO ts FROM crm.tenant_settings x WHERE x.tenant_id = s.tenant_id;
  idle := coalesce(ts.idle_minutes, 30);
  tenant_id := s.tenant_id; user_id := s.user_id; session_ref := ref;

  IF tn.status IS DISTINCT FROM 'active' OR m.status IS DISTINCT FROM 'active' THEN
    DELETE FROM crm.sessions x WHERE x.token_hash = h;
    PERFORM crm_log.seal(jsonb_build_object('k', 'preauth', 't', s.tenant_id, 'u', s.user_id, 'h', ref));
    status := 'ended'; RETURN NEXT; RETURN;
  END IF;
  IF s.absolute_expires_at <= now() OR s.last_activity_at < now() - make_interval(mins => idle) THEN
    DELETE FROM crm.sessions x WHERE x.token_hash = h;
    PERFORM crm_log.seal(jsonb_build_object('k', 'preauth', 't', s.tenant_id, 'u', s.user_id, 'h', ref));
    status := CASE WHEN s.absolute_expires_at <= now() THEN 'expired' ELSE 'timed_out' END;
    RETURN NEXT; RETURN;
  END IF;

  IF p_mode = 'active' THEN
    UPDATE crm.sessions x SET last_activity_at = now() WHERE x.token_hash = h;
  END IF;
  access_level := m.access_level; is_owner := m.is_owner; brand_version := tn.brand_version;

  restr := s.restriction;
  IF restr IS NULL AND EXISTS (SELECT 1 FROM crm.users u WHERE u.id = s.user_id AND u.must_change_password) THEN
    restr := 'change_password';                      -- a temporary password is never a full sign-in (critic #3)
  END IF;
  IF restr IS NULL AND coalesce(ts.require_two_step, false) AND NOT s.two_step_ok THEN
    restr := 'setup_two_step';                       -- the owner turned on "require two-step" after this sign-in
  END IF;
  IF restr IS NOT NULL THEN
    PERFORM crm_log.seal(jsonb_build_object('k', 'restricted', 't', s.tenant_id, 'u', s.user_id, 'h', ref, 'r', restr));
    status := 'restricted'; restriction := restr; permissions := '{}'; scope := '{"m": "none"}'::jsonb;
    settings_fresh := false; limited_users_present := false;
    RETURN NEXT; RETURN;
  END IF;

  perms := crm.auth_permissions(s.tenant_id, s.user_id, m.access_level, m.is_owner);
  sc    := crm.auth_scope(s.tenant_id, s.user_id, m.access_level, coalesce(ts.sales_manager_scope, 'team'));
  fresh := coalesce(s.settings_fresh_until > now(), false);
  PERFORM crm_log.seal(jsonb_build_object('k', 'session', 't', s.tenant_id, 'u', s.user_id, 'l', m.access_level,
                                          'p', to_jsonb(perms), 's', sc, 'h', ref, 'f', fresh));
  status := 'ok'; permissions := perms; scope := sc; settings_fresh := fresh;
  limited_users_present := EXISTS (SELECT 1 FROM crm.memberships x
                                   WHERE x.tenant_id = s.tenant_id AND x.status IN ('active', 'paused')
                                     AND x.access_level <> 'full');
  RETURN NEXT;
END $$;

-- ---- 2. begin_signup: assertion 'signup' | <new business id> -------------------------------------------------------
CREATE FUNCTION crm.begin_signup(p_tenant uuid, p_minute bigint, p_mac bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT crm_log.check_assertion('signup', p_tenant::text, p_minute, p_mac) THEN PERFORM crm.auth_refuse('assertion'); END IF;
  IF EXISTS (SELECT 1 FROM crm.tenants t WHERE t.id = p_tenant) THEN PERFORM crm.auth_refuse('business exists'); END IF;
  PERFORM crm_log.seal(jsonb_build_object('k', 'signup', 't', p_tenant));
END $$;

-- ---- 3. begin_job (crm_jobs only): assertion 'job' | <business id>|<job name> -------------------------------------
CREATE FUNCTION crm.begin_job(p_tenant uuid, p_job text, p_minute bigint, p_mac bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF p_job IS NULL OR p_job !~ '^[a-z_]{1,40}$' THEN PERFORM crm.auth_refuse('job name'); END IF;
  IF NOT crm_log.check_assertion('job', p_tenant::text || '|' || p_job, p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM crm.tenant_registry r WHERE r.tenant_id = p_tenant) THEN
    PERFORM crm.auth_refuse('no such business');
  END IF;
  PERFORM crm_log.seal(jsonb_build_object('k', 'job', 't', p_tenant, 'j', p_job));
END $$;

-- ---- 4. signin_lookup: assertion 'signin' | <normalised email> ----------------------------------------------------
-- Returns the one person with that email (or no row). Seals a preauth context for their business so the app can log
-- authn.* rows and queue the security email in the same transaction.
CREATE FUNCTION crm.signin_lookup(p_email_norm text, p_minute bigint, p_mac bytea)
  RETURNS TABLE (tenant_id uuid, user_id uuid, password_enc text, must_change_password boolean,
                 temp_password_expires_at timestamptz, password_signin_disabled boolean, failed_signins integer,
                 totp_enabled boolean, two_step_locked_until timestamptz, email_verified boolean, member_status text,
                 access_level text, is_owner boolean, require_two_step boolean, tenant_status text, full_name text)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF NOT crm_log.check_assertion('signin', coalesce(p_email_norm, ''), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  RETURN QUERY
    SELECT u.tenant_id, u.id, u.password_enc, u.must_change_password, u.temp_password_expires_at,
           u.password_signin_disabled_at IS NOT NULL, u.failed_signins, u.totp_enabled_at IS NOT NULL,
           u.two_step_locked_until, u.email_verified_at IS NOT NULL, m.status, m.access_level, m.is_owner,
           coalesce(ts.require_two_step, false), t.status, m.full_name
    FROM crm.users u
    JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id
    JOIN crm.tenants t ON t.id = u.tenant_id
    LEFT JOIN crm.tenant_settings ts ON ts.tenant_id = u.tenant_id
    WHERE u.email_norm = p_email_norm AND NOT u.is_sample;
  IF FOUND THEN
    PERFORM crm_log.seal(jsonb_build_object('k', 'preauth',
      't', (SELECT u.tenant_id FROM crm.users u WHERE u.email_norm = p_email_norm),
      'u', (SELECT u.id FROM crm.users u WHERE u.email_norm = p_email_norm)));
  END IF;
END $$;

-- ---- 5. note_signin_failure: assertion 'signin_failure' | <person id> ---------------------------------------------
CREATE FUNCTION crm.note_signin_failure(p_user uuid, p_minute bigint, p_mac bytea) RETURNS integer
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE n integer;
BEGIN
  IF NOT crm_log.check_assertion('signin_failure', p_user::text, p_minute, p_mac) THEN PERFORM crm.auth_refuse('assertion'); END IF;
  UPDATE crm.users u SET failed_signins = u.failed_signins + 1,
         password_signin_disabled_at = CASE WHEN u.failed_signins + 1 >= 50 THEN coalesce(u.password_signin_disabled_at, now())
                                            ELSE u.password_signin_disabled_at END
   WHERE u.id = p_user RETURNING u.failed_signins INTO n;
  RETURN n;
END $$;

-- ---- 6. create_session --------------------------------------------------------------------------------------------
-- assertion 'session' | <hex token hash>|<person id>|<restriction or ->|<two_step_ok>|<settings_fresh>|<hex device or ->
-- (booleans as true/false). The person must be active in an active business.
-- A person with two-step sign-in never gets a session from a password alone (critic #3): for them this function
-- only replaces a session they already hold (rotation after a password change or after setting up two-step), from
-- inside that session, when it passed two-step or two-step was switched on during it. Sign-in goes through
-- create_pending and complete_two_step.
CREATE FUNCTION crm.create_session(p_token_hash bytea, p_user uuid, p_restriction text, p_two_step_ok boolean,
    p_settings_fresh boolean, p_device_hash bytea, p_device_label text, p_ip inet, p_user_agent text,
    p_minute bigint, p_mac bytea) RETURNS text
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t uuid; totp_on timestamptz;
BEGIN
  IF NOT crm_log.check_assertion('session',
       encode(p_token_hash, 'hex') || '|' || p_user::text || '|' || coalesce(p_restriction, '-') || '|'
       || coalesce(p_two_step_ok, false)::text || '|' || coalesce(p_settings_fresh, false)::text || '|'
       || coalesce(encode(p_device_hash, 'hex'), '-'), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  SELECT u.tenant_id, u.totp_enabled_at INTO t, totp_on
    FROM crm.users u
    JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id AND m.status = 'active'
    JOIN crm.tenants b ON b.id = u.tenant_id AND b.status = 'active'
   WHERE u.id = p_user AND NOT u.is_sample;
  IF t IS NULL THEN PERFORM crm.auth_refuse('cannot sign in'); END IF;
  IF totp_on IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM crm.sessions s
        WHERE crm_log.ctx_kind() IN ('session', 'restricted') AND crm_log.ctx_user() = p_user
          AND s.tenant_id = t AND s.user_id = p_user
          AND encode(substring(s.token_hash FROM 1 FOR 8), 'hex') = crm_log.ctx_session_ref()
          AND (s.two_step_ok OR totp_on >= s.created_at)) THEN
    PERFORM crm.auth_refuse('two-step sign-in needs the code');
  END IF;
  RETURN crm.auth_insert_session(p_token_hash, t, p_user, p_restriction, p_two_step_ok, p_settings_fresh,
                                 p_device_hash, p_device_label, p_ip, p_user_agent);
END $$;

-- ---- 7. public_brand: the branded sign-in page (no secret needed: the link itself is unguessable) ------------------
CREATE FUNCTION crm.public_brand(p_link text)
  RETURNS TABLE (tenant_id uuid, name text, logo_kind text, logo_hash text, initials text, initials_color text,
                 accent_color text, brand_version integer)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT t.id, t.name, t.logo_kind, t.logo_hash, t.initials, t.initials_color::text, t.accent_color::text, t.brand_version
  FROM crm.tenants t WHERE t.signin_link = p_link AND t.status = 'active'
$$;

-- ---- 8. request_password_reset: assertion 'reset' | <normalised email>|<hex token hash> ----------------------------
CREATE FUNCTION crm.request_password_reset(p_email_norm text, p_token_hash bytea, p_minute bigint, p_mac bytea)
  RETURNS TABLE (tenant_id uuid, user_id uuid, full_name text, business_name text)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
DECLARE r record;
BEGIN
  IF NOT crm_log.check_assertion('reset', coalesce(p_email_norm, '') || '|' || encode(p_token_hash, 'hex'), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  SELECT u.tenant_id AS t, u.id AS u, m.full_name AS n, b.name AS b INTO r
    FROM crm.users u
    JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id AND m.status = 'active'
    JOIN crm.tenants b ON b.id = u.tenant_id AND b.status = 'active'
   WHERE u.email_norm = p_email_norm AND NOT u.is_sample;
  IF NOT FOUND THEN RETURN; END IF;
  DELETE FROM crm.password_reset_tokens x WHERE x.user_id = r.u;           -- only the newest link works
  INSERT INTO crm.password_reset_tokens (token_hash, tenant_id, user_id, expires_at)
    VALUES (p_token_hash, r.t, r.u, now() + interval '30 minutes');
  PERFORM crm_log.seal(jsonb_build_object('k', 'preauth', 't', r.t, 'u', r.u));
  tenant_id := r.t; user_id := r.u; full_name := r.n; business_name := r.b;
  RETURN NEXT;
END $$;

-- ---- 9. redeem_password_reset: the raw link token is the proof ----------------------------------------------------
-- Sets the new password, clears lockouts, and ends every way in (all sessions, devices, codes).
CREATE FUNCTION crm.redeem_password_reset(p_token text, p_password_enc text)
  RETURNS TABLE (tenant_id uuid, user_id uuid)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
DECLARE r crm.password_reset_tokens;
BEGIN
  IF p_password_enc IS NULL OR p_password_enc !~ '^v1\.' THEN PERFORM crm.auth_refuse('password'); END IF;
  SELECT * INTO r FROM crm.password_reset_tokens x
   WHERE x.token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8')) AND x.used_at IS NULL AND x.expires_at > now()
   FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE crm.users u SET password_enc = p_password_enc, password_set_at = now(), must_change_password = false,
         temp_password_expires_at = NULL, failed_signins = 0, password_signin_disabled_at = NULL
   WHERE u.id = r.user_id;
  PERFORM crm.auth_end_access(r.tenant_id, r.user_id, NULL);
  PERFORM crm_log.seal(jsonb_build_object('k', 'preauth', 't', r.tenant_id, 'u', r.user_id));
  tenant_id := r.tenant_id; user_id := r.user_id;
  RETURN NEXT;
END $$;

-- ---- 10. set_credentials: assertion 'credentials' | <person id>|<hex sha256 of p_fields> --------------------------
-- The only way to change a password, two-step secret or email-confirmed mark. p_fields is the JSON text the server
-- made, e.g. {"password_enc":"v1....","must_change_password":false}. "now" in a time field means now().
--   * Yourself: any listed field (a restricted session only what its restriction is for).
--   * Someone else (team.manage, never the owner unless you are the owner): only a new temporary password
--     (must_change_password true) or re-enabling password sign-in. Their access ends at once.
-- A new password ends every other way in (yourself: other sessions; someone else: everything).
CREATE FUNCTION crm.set_credentials(p_user uuid, p_fields text, p_minute bigint, p_mac bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t      uuid := crm_log.ctx_self_tenant();
  me     uuid := crm_log.ctx_user();
  kind   text := crm_log.ctx_kind();
  f      jsonb;
  k      text;
  is_self boolean;
  target_owner boolean;
  restr  text := crm_log.ctx() ->> 'r';
  self_keys text[] := ARRAY['password_enc', 'must_change_password', 'temp_password_expires_at', 'totp_secret_enc',
                            'totp_enabled_at', 'totp_pending_enc', 'totp_pending_expires_at', 'totp_last_step',
                            'email_verified_at', 'breach_checked_at'];
  other_keys text[] := ARRAY['password_enc', 'must_change_password', 'temp_password_expires_at',
                             'password_signin_disabled_at'];
BEGIN
  IF NOT crm_log.check_assertion('credentials',
       p_user::text || '|' || encode(sha256(convert_to(coalesce(p_fields, ''), 'UTF8')), 'hex'), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  IF t IS NULL THEN PERFORM crm.auth_refuse('no context'); END IF;
  SELECT m.is_owner INTO target_owner FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_user;
  IF NOT FOUND THEN PERFORM crm.auth_refuse('no such person'); END IF;
  f := p_fields::jsonb;
  is_self := (p_user = me);
  FOR k IN SELECT jsonb_object_keys(f) LOOP
    IF is_self AND NOT (k = ANY (self_keys)) THEN PERFORM crm.auth_refuse('field ' || k); END IF;
    IF NOT is_self AND NOT (k = ANY (other_keys)) THEN PERFORM crm.auth_refuse('field ' || k); END IF;
    IF kind = 'restricted' AND NOT (
         (restr = 'change_password' AND k IN ('password_enc', 'must_change_password', 'temp_password_expires_at'))
      OR (restr = 'setup_two_step' AND k IN ('totp_secret_enc', 'totp_enabled_at', 'totp_pending_enc',
                                             'totp_pending_expires_at', 'totp_last_step'))
      OR (restr = 'verify_email' AND k = 'email_verified_at')) THEN
      PERFORM crm.auth_refuse('field ' || k || ' in a restricted session');
    END IF;
  END LOOP;
  IF NOT is_self THEN
    IF NOT (kind IN ('job', 'signup') OR (crm_log.ctx_has('team.manage') AND crm_log.ctx_fresh()
            AND (crm_log.ctx_has('owner') OR NOT target_owner))) THEN
      PERFORM crm.auth_refuse('not allowed for this person');
    END IF;
    IF f ? 'password_enc' AND coalesce((f ->> 'must_change_password')::boolean, false) IS NOT TRUE THEN
      PERFORM crm.auth_refuse('only a temporary password can be set for someone else');
    END IF;
  END IF;
  IF f ? 'password_enc' AND (f ->> 'password_enc') !~ '^v1\.' THEN PERFORM crm.auth_refuse('password'); END IF;
  -- Turning two-step off while the business requires it is refused.
  IF f ? 'totp_secret_enc' AND f -> 'totp_secret_enc' = 'null'::jsonb
     AND EXISTS (SELECT 1 FROM crm.tenant_settings s WHERE s.tenant_id = t AND s.require_two_step) THEN
    PERFORM crm.auth_refuse('two-step sign-in is required in this business');
  END IF;
  UPDATE crm.users u SET
    password_enc = CASE WHEN f ? 'password_enc' THEN f ->> 'password_enc' ELSE u.password_enc END,
    password_set_at = CASE WHEN f ? 'password_enc' THEN now() ELSE u.password_set_at END,
    failed_signins = CASE WHEN f ? 'password_enc' THEN 0 ELSE u.failed_signins END,
    must_change_password = CASE WHEN f ? 'must_change_password' THEN (f ->> 'must_change_password')::boolean
                                ELSE u.must_change_password END,
    temp_password_expires_at = CASE WHEN f ? 'temp_password_expires_at' THEN
        CASE WHEN f ->> 'temp_password_expires_at' IS NULL THEN NULL
             ELSE now() + interval '72 hours' END ELSE u.temp_password_expires_at END,
    password_signin_disabled_at = CASE WHEN f ? 'password_signin_disabled_at' THEN NULL
                                       WHEN f ? 'password_enc' THEN NULL ELSE u.password_signin_disabled_at END,
    totp_secret_enc = CASE WHEN f ? 'totp_secret_enc' THEN f ->> 'totp_secret_enc' ELSE u.totp_secret_enc END,
    totp_enabled_at = CASE WHEN f ? 'totp_enabled_at' THEN CASE WHEN f ->> 'totp_enabled_at' IS NULL THEN NULL ELSE now() END
                           ELSE u.totp_enabled_at END,
    totp_pending_enc = CASE WHEN f ? 'totp_pending_enc' THEN f ->> 'totp_pending_enc' ELSE u.totp_pending_enc END,
    totp_pending_expires_at = CASE WHEN f ? 'totp_pending_expires_at' THEN
        CASE WHEN f ->> 'totp_pending_expires_at' IS NULL THEN NULL ELSE now() + interval '10 minutes' END
        ELSE u.totp_pending_expires_at END,
    totp_last_step = CASE WHEN f ? 'totp_last_step' THEN greatest(u.totp_last_step, (f ->> 'totp_last_step')::bigint)
                          ELSE u.totp_last_step END,
    totp_consecutive_failures = CASE WHEN f ? 'totp_secret_enc' THEN 0 ELSE u.totp_consecutive_failures END,
    email_verified_at = CASE WHEN f ? 'email_verified_at' THEN coalesce(u.email_verified_at, now()) ELSE u.email_verified_at END,
    breach_checked_at = CASE WHEN f ? 'breach_checked_at' THEN now() ELSE u.breach_checked_at END
  WHERE u.tenant_id = t AND u.id = p_user;
  IF f ? 'password_enc' THEN
    PERFORM crm.auth_end_access(t, p_user, CASE WHEN is_self THEN crm_log.ctx_session_ref() END);
  END IF;
END $$;

-- ---- 11. grant_step_up: assertion 'step_up' | <session ref>|<purpose>|<route or ->|<hex filter hash or -> --------
-- Called by POST /api/auth/step-up after the server has checked a code (emailed code, or the authenticator from
-- phase 3). Sign-in never calls it, so a sign-in never counts as fresh.
--   'settings': settings changes allowed for 10 minutes from now (sessions.settings_fresh_until).
--   'download': one single-use grant for this route and these filters, 2 minutes (returns its id).
CREATE FUNCTION crm.grant_step_up(p_purpose text, p_route text, p_filter_hash bytea, p_minute bigint, p_mac bytea)
  RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t   uuid := crm_log.ctx_tenant();
  u   uuid := crm_log.ctx_user();
  ref text := crm_log.ctx_session_ref();
  g   uuid;
BEGIN
  IF t IS NULL OR crm_log.ctx_kind() <> 'session' OR ref IS NULL THEN PERFORM crm.auth_refuse('no session'); END IF;
  IF NOT crm_log.check_assertion('step_up', ref || '|' || coalesce(p_purpose, '') || '|' || coalesce(p_route, '-') || '|'
       || coalesce(encode(p_filter_hash, 'hex'), '-'), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  IF p_purpose = 'settings' THEN
    UPDATE crm.sessions s SET settings_fresh_until = now() + interval '10 minutes', step_up_failures = 0
     WHERE s.tenant_id = t AND s.user_id = u AND encode(substring(s.token_hash FROM 1 FOR 8), 'hex') = ref;
    RETURN NULL;
  ELSIF p_purpose = 'download' THEN
    IF p_route IS NULL OR p_route !~ '^/api/downloads/' OR p_filter_hash IS NULL THEN PERFORM crm.auth_refuse('route'); END IF;
    IF NOT (crm_log.ctx_has('data.download')
            OR (p_route = '/api/downloads/security-log.csv' AND crm_log.ctx_has('security.log'))) THEN
      PERFORM crm.auth_refuse('not allowed (data.download)');
    END IF;
    INSERT INTO crm.step_up_grants (tenant_id, user_id, session_ref, route, filter_hash, expires_at)
      VALUES (t, u, ref, p_route, p_filter_hash, now() + interval '2 minutes') RETURNING id INTO g;
    RETURN g;
  END IF;
  PERFORM crm.auth_refuse('purpose');
  RETURN NULL;
END $$;

-- ---- 12. end_access: "Sign out everywhere" (a person) and "Sign everyone out" (p_user NULL) -----------------------
-- Yourself: always (keeps p_keep, your current session). Someone else: team.manage, never the owner unless you are
-- the owner. Everyone: security.manage; the owner is spared unless the owner presses it.
CREATE FUNCTION crm.end_access(p_user uuid, p_keep text DEFAULT NULL) RETURNS integer
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t uuid := crm_log.ctx_tenant();
  target_owner boolean;
BEGIN
  IF t IS NULL THEN PERFORM crm.auth_refuse('no context'); END IF;
  IF p_user IS NULL THEN
    IF NOT crm_log.ctx_has('security.manage') THEN PERFORM crm.auth_refuse('not allowed (security.manage)'); END IF;
    RETURN crm.auth_end_access(t, NULL, p_keep, NOT crm_log.ctx_has('owner'));
  END IF;
  SELECT m.is_owner INTO target_owner FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_user;
  IF NOT FOUND THEN PERFORM crm.auth_refuse('no such person'); END IF;
  IF NOT (crm_log.ctx_is_system() OR p_user = crm_log.ctx_user()
          OR (crm_log.ctx_has('team.manage') AND (crm_log.ctx_has('owner') OR NOT target_owner))) THEN
    PERFORM crm.auth_refuse('not allowed for this person');
  END IF;
  RETURN crm.auth_end_access(t, p_user, CASE WHEN p_user = crm_log.ctx_user() THEN p_keep END);
END $$;

-- Paused or deactivated: everything ends at once (trigger on memberships; the change itself passed the guards).
CREATE FUNCTION crm.on_membership_ended() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  PERFORM crm.auth_end_access(NEW.tenant_id, NEW.user_id, NULL);
  RETURN NULL;
END $$;
GRANT EXECUTE ON FUNCTION crm.on_membership_ended() TO crm_owner;   -- needed to attach it as a trigger

-- ---- 13. reset_two_step: assertion 'reset_two_step' | <person id>|<hex sha256 of the temporary password envelope> --
-- Full access only (team.manage), with a fresh code, never the owner, never yourself. Always issues a new temporary
-- password too, so whoever knew the old password cannot enrol their own authenticator. Ends all access.
CREATE FUNCTION crm.reset_two_step(p_user uuid, p_temp_password_enc text, p_minute bigint, p_mac bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t uuid := crm_log.ctx_tenant();
  target_owner boolean;
BEGIN
  IF NOT crm_log.check_assertion('reset_two_step',
       p_user::text || '|' || encode(sha256(convert_to(coalesce(p_temp_password_enc, ''), 'UTF8')), 'hex'), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  IF t IS NULL OR NOT crm_log.ctx_has('team.manage') OR NOT crm_log.ctx_fresh() THEN
    PERFORM crm.auth_refuse('not allowed (team.manage, fresh code)');
  END IF;
  SELECT m.is_owner INTO target_owner FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_user;
  IF NOT FOUND OR target_owner OR p_user = crm_log.ctx_user() THEN PERFORM crm.auth_refuse('not allowed for this person'); END IF;
  IF p_temp_password_enc IS NULL OR p_temp_password_enc !~ '^v1\.' THEN PERFORM crm.auth_refuse('password'); END IF;
  UPDATE crm.users u SET totp_secret_enc = NULL, totp_enabled_at = NULL, totp_pending_enc = NULL,
         totp_pending_expires_at = NULL, totp_consecutive_failures = 0, two_step_locked_until = NULL,
         password_enc = p_temp_password_enc, password_set_at = now(), must_change_password = true,
         temp_password_expires_at = now() + interval '72 hours', failed_signins = 0, password_signin_disabled_at = NULL
   WHERE u.tenant_id = t AND u.id = p_user;
  DELETE FROM crm.recovery_codes r WHERE r.tenant_id = t AND r.user_id = p_user;
  PERFORM crm.auth_end_access(t, p_user, NULL);
END $$;

-- ---- 14-17. Two-step sign-in (Phase 3) ------------------------------------------------------------------------------
-- create_pending: assertion 'pending' | <hex pending token hash>|<person id>. Password accepted, code still needed.
CREATE FUNCTION crm.create_pending(p_token_hash bytea, p_user uuid, p_ip inet, p_minute bigint, p_mac bytea) RETURNS void
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t uuid;
BEGIN
  IF NOT crm_log.check_assertion('pending', encode(p_token_hash, 'hex') || '|' || p_user::text, p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  SELECT u.tenant_id INTO t FROM crm.users u
    JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id AND m.status = 'active'
   WHERE u.id = p_user AND u.totp_enabled_at IS NOT NULL;
  IF t IS NULL THEN PERFORM crm.auth_refuse('cannot sign in'); END IF;
  INSERT INTO crm.pending_signins (token_hash, tenant_id, user_id, expires_at, ip)
    VALUES (p_token_hash, t, p_user, now() + interval '5 minutes', p_ip);
END $$;

-- pending_lookup: the pending cookie is the proof. Seals preauth. No row = expired or unknown.
CREATE FUNCTION crm.pending_lookup(p_token text)
  RETURNS TABLE (tenant_id uuid, user_id uuid, totp_secret_enc text, totp_last_step bigint, code_failures integer,
                 two_step_locked_until timestamptz)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
DECLARE p crm.pending_signins;
BEGIN
  SELECT * INTO p FROM crm.pending_signins x WHERE x.token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
  IF NOT FOUND THEN RETURN; END IF;
  IF p.expires_at <= now() THEN DELETE FROM crm.pending_signins x WHERE x.token_hash = p.token_hash; RETURN; END IF;
  PERFORM crm_log.seal(jsonb_build_object('k', 'preauth', 't', p.tenant_id, 'u', p.user_id));
  RETURN QUERY SELECT p.tenant_id, p.user_id, u.totp_secret_enc, u.totp_last_step, p.code_failures::integer,
                      u.two_step_locked_until
               FROM crm.users u WHERE u.id = p.user_id;
END $$;

-- note_code_failure: assertion 'code_failure' | <hex sha256 of the pending cookie>.
-- 5 wrong codes close this pending sign-in. 100 in a row (NIST SP 800-63B): the authenticator is locked with no end
-- date (critic #3). Two-step is never switched off and the password alone never signs in (create_session refuses a
-- person with two-step). Only a recovery code (complete_two_step), a reset by Full access (reset_two_step) or, for
-- the owner, platform support (OWNER-DECISIONS D14) opens it again. Everyone but the owner and the last active
-- Full-access person is also paused; those two stay active so the business is never locked out of its own CRM.
-- Full access is alerted (security_alerts) and the person and the owner are emailed (the route queues both).
CREATE FUNCTION crm.note_code_failure(p_token text, p_minute bigint, p_mac bytea)
  RETURNS TABLE (pending_failures integer, total_failures integer, outcome text)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
DECLARE
  h bytea := sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
  p crm.pending_signins;
  n integer;
  protected boolean;
BEGIN
  IF NOT crm_log.check_assertion('code_failure', encode(h, 'hex'), p_minute, p_mac) THEN PERFORM crm.auth_refuse('assertion'); END IF;
  UPDATE crm.pending_signins x SET code_failures = x.code_failures + 1 WHERE x.token_hash = h RETURNING * INTO p;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE crm.users u SET totp_consecutive_failures = u.totp_consecutive_failures + 1 WHERE u.id = p.user_id
    RETURNING u.totp_consecutive_failures INTO n;
  pending_failures := p.code_failures; total_failures := n; outcome := 'try_again';
  IF p.code_failures >= 5 THEN
    DELETE FROM crm.pending_signins x WHERE x.token_hash = h;
    outcome := 'start_again';
  END IF;
  IF n >= 100 THEN
    SELECT m.is_owner OR (m.access_level = 'full' AND NOT EXISTS (SELECT 1 FROM crm.memberships o
             WHERE o.tenant_id = m.tenant_id AND o.user_id <> m.user_id AND o.access_level = 'full' AND o.status = 'active'))
      INTO protected FROM crm.memberships m WHERE m.tenant_id = p.tenant_id AND m.user_id = p.user_id;
    UPDATE crm.users u SET two_step_locked_until = 'infinity', totp_consecutive_failures = 0 WHERE u.id = p.user_id;
    IF protected THEN
      outcome := 'locked';
    ELSE
      UPDATE crm.memberships m SET status = 'paused', paused_reason = 'two_step_failures', paused_at = now(), paused_by = NULL
       WHERE m.tenant_id = p.tenant_id AND m.user_id = p.user_id;
      outcome := 'paused';
    END IF;
    INSERT INTO crm.security_alerts (tenant_id, kind, user_id, detail, auto_paused)
      VALUES (p.tenant_id, 'two_step_locked', p.user_id, jsonb_build_object('failures', n, 'outcome', outcome),
              outcome = 'paused');
  END IF;
  RETURN NEXT;
END $$;

-- complete_two_step: assertion 'two_step' | <hex sha256 of pending cookie>|<hex new session hash>|<TOTP step or ->|
-- <recovery set or ->|<recovery slot or ->|<hex device hash or ->. The server has checked the code; the database
-- refuses a TOTP step that is not newer than the last one used (replay) and a recovery code already used.
CREATE FUNCTION crm.complete_two_step(p_pending_token text, p_session_hash bytea, p_totp_step bigint,
    p_recovery_set uuid, p_recovery_slot smallint, p_device_hash bytea, p_device_label text, p_ip inet,
    p_user_agent text, p_minute bigint, p_mac bytea) RETURNS text
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  h bytea := sha256(convert_to(coalesce(p_pending_token, ''), 'UTF8'));
  p crm.pending_signins;
  ok boolean;
BEGIN
  IF NOT crm_log.check_assertion('two_step', encode(h, 'hex') || '|' || encode(p_session_hash, 'hex') || '|'
       || coalesce(p_totp_step::text, '-') || '|' || coalesce(p_recovery_set::text, '-') || '|'
       || coalesce(p_recovery_slot::text, '-') || '|' || coalesce(encode(p_device_hash, 'hex'), '-'), p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  DELETE FROM crm.pending_signins x WHERE x.token_hash = h AND x.expires_at > now() RETURNING * INTO p;
  IF NOT FOUND THEN PERFORM crm.auth_refuse('sign-in expired'); END IF;
  IF p_totp_step IS NOT NULL THEN
    UPDATE crm.users u SET totp_last_step = p_totp_step, totp_consecutive_failures = 0
     WHERE u.id = p.user_id AND u.totp_last_step < p_totp_step
       AND (u.two_step_locked_until IS NULL OR u.two_step_locked_until <= now());
    GET DIAGNOSTICS ok = ROW_COUNT;
  ELSE
    UPDATE crm.recovery_codes r SET used_at = now()
     WHERE r.tenant_id = p.tenant_id AND r.user_id = p.user_id AND r.set_id = p_recovery_set
       AND r.slot = p_recovery_slot AND r.used_at IS NULL;
    GET DIAGNOSTICS ok = ROW_COUNT;
    IF ok THEN
      UPDATE crm.users u SET totp_consecutive_failures = 0, two_step_locked_until = NULL WHERE u.id = p.user_id;
    END IF;
  END IF;
  IF NOT ok THEN PERFORM crm.auth_refuse('code already used'); END IF;
  RETURN crm.auth_insert_session(p_session_hash, p.tenant_id, p.user_id, NULL, true, false, p_device_hash,
                                 p_device_label, p_ip, p_user_agent);
END $$;

-- ---- 18-19. Email change (Phase 1, My account): request needs a fresh code; the emailed link is the proof ----------------------
-- request_email_change: assertion 'email_change' | <new normalised email>|<hex token hash>.
CREATE FUNCTION crm.request_email_change(p_new_email_norm text, p_token_hash bytea, p_minute bigint, p_mac bytea)
  RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t uuid := crm_log.ctx_tenant(); u uuid := crm_log.ctx_user();
BEGIN
  IF NOT crm_log.check_assertion('email_change', coalesce(p_new_email_norm, '') || '|' || encode(p_token_hash, 'hex'),
       p_minute, p_mac) THEN
    PERFORM crm.auth_refuse('assertion');
  END IF;
  IF t IS NULL OR crm_log.ctx_kind() <> 'session' OR NOT crm_log.ctx_fresh() THEN PERFORM crm.auth_refuse('fresh code'); END IF;
  DELETE FROM crm.email_tokens x WHERE x.user_id = u AND x.purpose = 'change_email';
  INSERT INTO crm.email_tokens (token_hash, tenant_id, user_id, purpose, new_email_norm, expires_at)
    VALUES (p_token_hash, t, u, 'change_email', p_new_email_norm, now() + interval '30 minutes');
END $$;

CREATE FUNCTION crm.redeem_email_token(p_token text) RETURNS TABLE (tenant_id uuid, user_id uuid)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
#variable_conflict use_column
DECLARE r crm.email_tokens;
BEGIN
  UPDATE crm.email_tokens x SET used_at = now()
   WHERE x.token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8')) AND x.used_at IS NULL AND x.expires_at > now()
   RETURNING * INTO r;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE crm.users u SET email = r.new_email_norm, email_norm = r.new_email_norm, email_verified_at = now()
   WHERE u.id = r.user_id;
  PERFORM crm.auth_end_access(r.tenant_id, r.user_id, NULL);
  PERFORM crm_log.seal(jsonb_build_object('k', 'preauth', 't', r.tenant_id, 'u', r.user_id));
  tenant_id := r.tenant_id; user_id := r.user_id;
  RETURN NEXT;
END $$;

RESET ROLE;
SET ROLE crm_owner;
SET search_path = crm, extensions;

-- =====================================================================================================================
-- PART 11c. Checked business functions (owned by crm_owner: they see the whole business, not the caller's scope, so
--           each one checks the caller's permission and scope itself)                              [Phase 2 / 3]
-- =====================================================================================================================

-- Hand customers to someone else (PERMISSIONS.md §5.1). Needs customers.reassign. The caller may hand over only
-- customers they can see; a sales manager only to someone in their departments; anyone only to an active person.
-- This is how a sales rep (when the owner allows it) hands customers away from themselves: a plain UPDATE would be
-- refused by the scope policy, which only lets a rep write rows they look after.
-- Returns {"customers": n, "deals": n, "tasks": n}. The route writes record.bulk_reassigned in the same transaction.
CREATE FUNCTION crm.reassign_customers(p_ids uuid[], p_to uuid, p_move_deals boolean DEFAULT true,
                                       p_move_tasks boolean DEFAULT true) RETURNS jsonb
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t  uuid  := crm_log.ctx_tenant();
  sc jsonb := crm_log.ctx_scope();
  nc integer; nd integer := 0; nt integer := 0;
BEGIN
  IF t IS NULL OR NOT crm_log.ctx_has('customers.reassign') THEN
    RAISE EXCEPTION 'not allowed (customers.reassign)' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_ids IS NULL OR cardinality(p_ids) = 0 OR cardinality(p_ids) > 5000 THEN
    RAISE EXCEPTION 'between 1 and 5000 customers' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_to AND m.status = 'active') THEN
    RAISE EXCEPTION 'the new person must be active in this business' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF crm_log.ctx_level() = 'sales_manager' AND NOT crm.scope_ok(p_to, sc) THEN
    RAISE EXCEPTION 'a sales manager can hand customers only to someone in their departments'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_ids) i LEFT JOIN crm.customers c ON c.tenant_id = t AND c.id = i
             WHERE c.id IS NULL OR c.deleted_at IS NOT NULL OR NOT crm.scope_ok(c.owner_user_id, sc)) THEN
    RAISE EXCEPTION 'not found' USING ERRCODE = 'no_data_found';     -- same answer for missing and not yours
  END IF;
  -- Deals and follow-ups first, while the customers still show who looked after them.
  IF p_move_deals THEN
    UPDATE crm.deals d SET owner_user_id = p_to FROM crm.customers c
     WHERE c.tenant_id = t AND c.id = ANY (p_ids) AND d.tenant_id = t AND d.customer_id = c.id AND d.status = 'open'
       AND d.deleted_at IS NULL AND d.owner_user_id IS NOT DISTINCT FROM c.owner_user_id
       AND d.owner_user_id IS DISTINCT FROM p_to;
    GET DIAGNOSTICS nd = ROW_COUNT;
  END IF;
  IF p_move_tasks THEN
    UPDATE crm.tasks k SET assigned_to = p_to FROM crm.customers c
     WHERE c.tenant_id = t AND c.id = ANY (p_ids) AND k.tenant_id = t AND k.customer_id = c.id AND k.status = 'open'
       AND k.deleted_at IS NULL AND k.assigned_to = c.owner_user_id AND k.assigned_to <> p_to;
    GET DIAGNOSTICS nt = ROW_COUNT;
  END IF;
  UPDATE crm.customers c SET owner_user_id = p_to, version = c.version + 1
   WHERE c.tenant_id = t AND c.id = ANY (p_ids) AND c.owner_user_id IS DISTINCT FROM p_to;
  GET DIAGNOSTICS nc = ROW_COUNT;
  RETURN jsonb_build_object('customers', nc, 'deals', nd, 'tasks', nt);
END $$;

-- Hand leads or open deals to someone else (critic #10, PERMISSIONS.md §5.1): the same checks as
-- reassign_customers. p_type 'lead' or 'deal'. Open follow-ups on those records that the previous person had move
-- with them. Returns {"records": n, "tasks": n}. The route writes record.bulk_reassigned in the same transaction.
CREATE FUNCTION crm.reassign_records(p_type text, p_ids uuid[], p_to uuid) RETURNS jsonb
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  t  uuid  := crm_log.ctx_tenant();
  sc jsonb := crm_log.ctx_scope();
  nr integer; nt integer;
BEGIN
  IF t IS NULL OR NOT crm_log.ctx_has('customers.reassign') THEN
    RAISE EXCEPTION 'not allowed (customers.reassign)' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_type IS NULL OR p_type NOT IN ('lead', 'deal') THEN
    RAISE EXCEPTION 'type must be lead or deal' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF p_ids IS NULL OR cardinality(p_ids) = 0 OR cardinality(p_ids) > 5000 THEN
    RAISE EXCEPTION 'between 1 and 5000 records' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_to AND m.status = 'active') THEN
    RAISE EXCEPTION 'the new person must be active in this business' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF crm_log.ctx_level() = 'sales_manager' AND NOT crm.scope_ok(p_to, sc) THEN
    RAISE EXCEPTION 'a sales manager can hand records only to someone in their departments'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_type = 'lead' THEN
    IF EXISTS (SELECT 1 FROM unnest(p_ids) i LEFT JOIN crm.leads l ON l.tenant_id = t AND l.id = i
               WHERE l.id IS NULL OR l.deleted_at IS NOT NULL OR NOT crm.scope_ok(l.owner_user_id, sc)) THEN
      RAISE EXCEPTION 'not found' USING ERRCODE = 'no_data_found';   -- same answer for missing and not yours
    END IF;
    UPDATE crm.tasks k SET assigned_to = p_to FROM crm.leads l
     WHERE l.tenant_id = t AND l.id = ANY (p_ids) AND k.tenant_id = t AND k.lead_id = l.id AND k.status = 'open'
       AND k.deleted_at IS NULL AND k.assigned_to = l.owner_user_id AND k.assigned_to <> p_to;
    GET DIAGNOSTICS nt = ROW_COUNT;
    UPDATE crm.leads l SET owner_user_id = p_to, version = l.version + 1
     WHERE l.tenant_id = t AND l.id = ANY (p_ids) AND l.owner_user_id IS DISTINCT FROM p_to;
    GET DIAGNOSTICS nr = ROW_COUNT;
  ELSE
    IF EXISTS (SELECT 1 FROM unnest(p_ids) i LEFT JOIN crm.deals d ON d.tenant_id = t AND d.id = i
               WHERE d.id IS NULL OR d.deleted_at IS NOT NULL OR d.status <> 'open'
                  OR NOT crm.scope_ok(d.owner_user_id, sc)) THEN
      RAISE EXCEPTION 'not found' USING ERRCODE = 'no_data_found';   -- closed deals keep who won or lost them
    END IF;
    UPDATE crm.tasks k SET assigned_to = p_to FROM crm.deals d
     WHERE d.tenant_id = t AND d.id = ANY (p_ids) AND k.tenant_id = t AND k.deal_id = d.id AND k.status = 'open'
       AND k.deleted_at IS NULL AND k.assigned_to = d.owner_user_id AND k.assigned_to <> p_to;
    GET DIAGNOSTICS nt = ROW_COUNT;
    UPDATE crm.deals d SET owner_user_id = p_to, version = d.version + 1
     WHERE d.tenant_id = t AND d.id = ANY (p_ids) AND d.owner_user_id IS DISTINCT FROM p_to;
    GET DIAGNOSTICS nr = ROW_COUNT;
  END IF;
  RETURN jsonb_build_object('records', nr, 'tasks', nt);
END $$;

-- [from phase 3] Deactivate-and-hand-over (PERMISSIONS.md §9): everything a person looks after moves to someone else
-- in one step. team.manage only; the route then sets the person's status to deactivated in the same transaction.
CREATE FUNCTION crm.hand_over_all(p_from uuid, p_to uuid) RETURNS jsonb
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t uuid := crm_log.ctx_tenant(); nc integer; nl integer; nd integer; nt integer;
BEGIN
  IF t IS NULL OR NOT crm_log.ctx_has('team.manage') THEN
    RAISE EXCEPTION 'not allowed (team.manage)' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_from = p_to OR NOT EXISTS (SELECT 1 FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_to AND m.status = 'active')
     OR NOT EXISTS (SELECT 1 FROM crm.memberships m WHERE m.tenant_id = t AND m.user_id = p_from AND NOT m.is_owner) THEN
    RAISE EXCEPTION 'pick an active person other than the one leaving (never the owner)' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  UPDATE crm.customers c SET owner_user_id = p_to, version = c.version + 1 WHERE c.tenant_id = t AND c.owner_user_id = p_from;
  GET DIAGNOSTICS nc = ROW_COUNT;
  UPDATE crm.leads l SET owner_user_id = p_to WHERE l.tenant_id = t AND l.owner_user_id = p_from;
  GET DIAGNOSTICS nl = ROW_COUNT;
  UPDATE crm.deals d SET owner_user_id = p_to WHERE d.tenant_id = t AND d.owner_user_id = p_from AND d.status = 'open';
  GET DIAGNOSTICS nd = ROW_COUNT;
  UPDATE crm.tasks k SET assigned_to = p_to WHERE k.tenant_id = t AND k.assigned_to = p_from AND k.status = 'open';
  GET DIAGNOSTICS nt = ROW_COUNT;
  RETURN jsonb_build_object('customers', nc, 'leads', nl, 'deals', nd, 'tasks', nt);
END $$;

-- [from phase 3] Unusual activity with auto-pause on (PERMISSIONS.md §4.2, THREAT-MODEL T25): the request that
-- crosses the threshold pauses its own person. Never the owner or the last active Full-access person. Returns true if paused.
CREATE FUNCTION crm.pause_self_for_unusual_activity() RETURNS boolean
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE t uuid := crm_log.ctx_tenant(); u uuid := crm_log.ctx_user(); m crm.memberships;
BEGIN
  IF t IS NULL OR crm_log.ctx_kind() <> 'session' THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM crm.tenant_settings s WHERE s.tenant_id = t AND s.anomaly_auto_pause) THEN RETURN false; END IF;
  SELECT * INTO m FROM crm.memberships x WHERE x.tenant_id = t AND x.user_id = u;
  IF m.is_owner OR (m.access_level = 'full' AND NOT EXISTS (SELECT 1 FROM crm.memberships o WHERE o.tenant_id = t
        AND o.user_id <> u AND o.access_level = 'full' AND o.status = 'active')) THEN
    RETURN false;
  END IF;
  UPDATE crm.memberships x SET status = 'paused', paused_reason = 'unusual_activity', paused_at = now(), paused_by = NULL
   WHERE x.tenant_id = t AND x.user_id = u AND x.status = 'active';
  RETURN FOUND;
END $$;

-- =====================================================================================================================
-- PART 11d. Who may change what inside a business: guard triggers (vertical privilege; PERMISSIONS.md §4.3, §5.4)
-- The app checks the same rules first; these make the database refuse even if app code is wrong or injected.
-- crm.require_perm() passes for crm_owner and crm_auth (the checked functions above, which check for themselves).
-- =====================================================================================================================

-- Is this person the owner? (used by the phase-1 sessions and device policies in PART 12d; reads memberships under
-- the caller's own row-level security)
CREATE FUNCTION crm.is_owner_member(p_tenant uuid, p_user uuid) RETURNS boolean
  LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT coalesce((SELECT m.is_owner FROM crm.memberships m WHERE m.tenant_id = p_tenant AND m.user_id = p_user), false)
$$;

-- Businesses: created only by sign-up; business details and branding need settings.business and a fresh code;
-- status and ownership only by the owner (ownership) or the system.
CREATE FUNCTION crm.guard_tenants() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_OP = 'INSERT' THEN
    IF crm_log.ctx_kind() IS DISTINCT FROM 'signup' THEN
      RAISE EXCEPTION 'businesses are created only by sign-up' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'businesses are closed by the closing job, never deleted by a request' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT crm_log.ctx_is_system() THEN
      RAISE EXCEPTION 'not allowed (business status)' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN PERFORM crm.require_perm('owner'); END IF;
  IF (NEW.name, NEW.slug, NEW.signin_link, NEW.country, NEW.currency, NEW.time_zone, NEW.locale, NEW.accent_color,
      NEW.accent_source, NEW.logo_kind, NEW.logo_hash, NEW.initials, NEW.initials_color)
     IS DISTINCT FROM
     (OLD.name, OLD.slug, OLD.signin_link, OLD.country, OLD.currency, OLD.time_zone, OLD.locale, OLD.accent_color,
      OLD.accent_source, OLD.logo_kind, OLD.logo_hash, OLD.initials, OLD.initials_color) THEN
    PERFORM crm.require_perm('settings.business');
    PERFORM crm.require_fresh();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.tenants FOR EACH ROW EXECUTE FUNCTION crm.guard_tenants();

-- Business settings: security choices need security.manage, "Sales managers see" needs access_rules.manage, the rest
-- settings.business. All need a fresh code. Rows are made at sign-up only.
CREATE FUNCTION crm.guard_tenant_settings() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_OP <> 'UPDATE' THEN
    IF NOT crm_log.ctx_is_system() THEN
      RAISE EXCEPTION 'settings rows are made at sign-up' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN coalesce(NEW, OLD);
  END IF;
  IF (NEW.idle_minutes, NEW.require_two_step, NEW.anomaly_floor, NEW.anomaly_ceiling, NEW.anomaly_auto_pause)
     IS DISTINCT FROM (OLD.idle_minutes, OLD.require_two_step, OLD.anomaly_floor, OLD.anomaly_ceiling, OLD.anomaly_auto_pause) THEN
    PERFORM crm.require_perm('security.manage');
  END IF;
  IF NEW.sales_manager_scope IS DISTINCT FROM OLD.sales_manager_scope THEN PERFORM crm.require_perm('access_rules.manage'); END IF;
  IF (NEW.reminders_enabled, NEW.reminder_hour, NEW.target_counts, NEW.retention_default_gap_days,
      NEW.retention_at_risk_factor, NEW.retention_lapsed_factor)
     IS DISTINCT FROM (OLD.reminders_enabled, OLD.reminder_hour, OLD.target_counts, OLD.retention_default_gap_days,
      OLD.retention_at_risk_factor, OLD.retention_lapsed_factor) THEN
    PERFORM crm.require_perm('settings.business');
  END IF;
  PERFORM crm.require_fresh();
  RETURN NEW;
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION crm.guard_tenant_settings();

-- Access rules (per level) and per-person adjustments: access_rules.manage and a fresh code. A Full-access person
-- cannot be narrowed.
CREATE FUNCTION crm.guard_access_rules() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  PERFORM crm.require_perm('access_rules.manage');
  PERFORM crm.require_fresh();
  IF TG_TABLE_NAME = 'person_permission_overrides' AND TG_OP <> 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM crm.memberships m WHERE m.tenant_id = NEW.tenant_id AND m.user_id = NEW.user_id
               AND m.access_level = 'full') THEN
      RAISE EXCEPTION 'Full access cannot be adjusted' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.permission_rules
  FOR EACH ROW EXECUTE FUNCTION crm.guard_access_rules();
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.person_permission_overrides
  FOR EACH ROW EXECUTE FUNCTION crm.guard_access_rules();

-- People in the business. A person may change only their own name, phone, reminder choice and colour. Everything
-- else (level, department, pause, deactivate, job title) needs team.manage. Nobody but the owner touches the owner's
-- row; ownership moves only with the owner permission; the last active Full-access person stays Full and active.
CREATE FUNCTION crm.guard_memberships() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_owner AND crm_log.ctx_kind() IS DISTINCT FROM 'signup' THEN
      RAISE EXCEPTION 'the owner is set at sign-up' USING ERRCODE = 'insufficient_privilege';
    END IF;
    PERFORM crm.require_perm('team.manage');
    PERFORM crm.require_fresh();
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF NOT crm_log.ctx_is_system() THEN
      RAISE EXCEPTION 'people are deactivated, never deleted' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.is_owner IS DISTINCT FROM OLD.is_owner THEN PERFORM crm.require_perm('owner'); PERFORM crm.require_fresh(); END IF;
  IF OLD.is_owner AND NOT (OLD.user_id = crm_log.ctx_user() OR crm_log.ctx_has('owner')) THEN
    RAISE EXCEPTION 'only the owner can change the owner' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF (NEW.job_title, NEW.access_level, NEW.team_id, NEW.status, NEW.paused_reason, NEW.paused_at, NEW.paused_by,
      NEW.deactivated_at, NEW.deactivated_by, NEW.handed_over_to, NEW.is_owner, NEW.sample_batch_id, NEW.created_by)
     IS DISTINCT FROM
     (OLD.job_title, OLD.access_level, OLD.team_id, OLD.status, OLD.paused_reason, OLD.paused_at, OLD.paused_by,
      OLD.deactivated_at, OLD.deactivated_by, OLD.handed_over_to, OLD.is_owner, OLD.sample_batch_id, OLD.created_by)
     OR (OLD.user_id IS DISTINCT FROM crm_log.ctx_user()
         AND (NEW.full_name, NEW.phone, NEW.daily_reminder, NEW.avatar_color)
             IS DISTINCT FROM (OLD.full_name, OLD.phone, OLD.daily_reminder, OLD.avatar_color)) THEN
    PERFORM crm.require_perm('team.manage');
    PERFORM crm.require_fresh();
  END IF;
  IF OLD.access_level = 'full' AND OLD.status = 'active' AND (NEW.access_level <> 'full' OR NEW.status <> 'active')
     AND NOT EXISTS (SELECT 1 FROM crm.memberships o WHERE o.tenant_id = OLD.tenant_id AND o.user_id <> OLD.user_id
                     AND o.access_level = 'full' AND o.status = 'active') THEN
    RAISE EXCEPTION 'the business needs at least one active Full-access person' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.memberships
  FOR EACH ROW EXECUTE FUNCTION crm.guard_memberships();
CREATE TRIGGER memberships_end_access AFTER UPDATE OF status ON crm.memberships
  FOR EACH ROW WHEN (OLD.status = 'active' AND NEW.status IN ('paused', 'deactivated'))
  EXECUTE FUNCTION crm.on_membership_ended();

-- Sign-in identities: added at sign-up or by team.manage with a fresh code; changed only through the checked functions (PART 11b).
CREATE FUNCTION crm.guard_users() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  IF TG_OP = 'INSERT' THEN PERFORM crm.require_perm('team.manage'); PERFORM crm.require_fresh(); RETURN NEW; END IF;
  RAISE EXCEPTION 'sign-in details change only through the checked functions' USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.users FOR EACH ROW EXECUTE FUNCTION crm.guard_users();

-- Logo and icon files belong to the business's branding: settings.business and a fresh code.
CREATE FUNCTION crm.guard_files() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  IF coalesce(NEW.purpose, OLD.purpose) IN ('logo', 'icon') THEN
    PERFORM crm.require_perm('settings.business');
    PERFORM crm.require_fresh();
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.files FOR EACH ROW EXECUTE FUNCTION crm.guard_files();

-- [from phase 2] Choosing who looks after a record: customers.reassign. A direct change may only name an active
-- person inside the caller's own scope; handing work outside it (a sales rep handing his own records away) goes
-- through crm.reassign_customers or crm.reassign_records (critic #10). Deals stay visible through their customer, so
-- without this a rep or manager could hand a deal on their own customer to anyone.
CREATE FUNCTION crm.guard_owner_change() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    PERFORM crm.require_perm('customers.reassign');
    IF current_user NOT IN ('crm_owner', 'crm_auth') AND NEW.owner_user_id IS NOT NULL
       AND (NOT crm.scope_ok(NEW.owner_user_id, (SELECT crm_log.ctx_scope()))
            OR NOT EXISTS (SELECT 1 FROM crm.memberships m WHERE m.tenant_id = NEW.tenant_id
                           AND m.user_id = NEW.owner_user_id AND m.status = 'active')) THEN
      RAISE EXCEPTION 'records are handed to someone else through Reassign' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_guard_owner BEFORE UPDATE OF owner_user_id ON crm.customers FOR EACH ROW EXECUTE FUNCTION crm.guard_owner_change();
CREATE TRIGGER a_guard_owner BEFORE UPDATE OF owner_user_id ON crm.leads FOR EACH ROW EXECUTE FUNCTION crm.guard_owner_change();
CREATE TRIGGER a_guard_owner BEFORE UPDATE OF owner_user_id ON crm.deals FOR EACH ROW EXECUTE FUNCTION crm.guard_owner_change();

-- [from phase 2] Deleting (to Recently deleted) and restoring: records.delete. Hard deletes are limited by policy
-- (PART 12g).
CREATE FUNCTION crm.guard_soft_delete() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN PERFORM crm.require_perm('records.delete'); END IF;
  RETURN NEW;
END $$;
DO $soft$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products', 'customers', 'leads', 'deals', 'activities', 'tasks', 'sales', 'files'] LOOP
    EXECUTE format('CREATE TRIGGER a_guard_delete BEFORE UPDATE OF deleted_at ON crm.%I '
                   'FOR EACH ROW EXECUTE FUNCTION crm.guard_soft_delete()', t);
  END LOOP;
END
$soft$;

-- [from phase 2] The business's industry: settings.business; changing it after the first choice (Settings > Your
-- industry) also needs a fresh code. The first choice at sign-up comes right after the emailed code.
CREATE FUNCTION crm.guard_tenant_industry() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF current_user IN ('crm_owner', 'crm_auth') THEN RETURN coalesce(NEW, OLD); END IF;
  PERFORM crm.require_perm('settings.business');
  IF TG_OP <> 'INSERT' THEN PERFORM crm.require_fresh(); END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER a_guard BEFORE INSERT OR UPDATE OR DELETE ON crm.tenant_industry
  FOR EACH ROW EXECUTE FUNCTION crm.guard_tenant_industry();

-- Ending a session (sign out, idle, paused, reset) tells that page's live-events stream and any assistant stream to
-- close at once. Payload: ids only.
CREATE FUNCTION crm.notify_signed_out() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  PERFORM pg_notify('crm_events', json_build_object('t', OLD.tenant_id, 'e', 'signed_out',
                    's', encode(substring(OLD.token_hash FROM 1 FOR 8), 'hex'), 'u', OLD.user_id)::text);
  RETURN NULL;
END $$;
CREATE TRIGGER sessions_signed_out AFTER DELETE ON crm.sessions FOR EACH ROW EXECUTE FUNCTION crm.notify_signed_out();

-- =====================================================================================================================
-- PART 12. Row-level security. Every policy reads the sealed context through crm_log (never current_setting), wrapped
-- in "(SELECT ...)" so it runs once per statement.
-- =====================================================================================================================
-- 12a. Standard business policy on every table with tenant_id, except the ones with their own policy sets below.
--      [each phase] Every migration repeats this block: it covers the tables that exist and skips any that already
--      have the policy.
DO $rls$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'crm' AND c.relkind = 'r'
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)
      AND c.relname NOT IN ('tenant_registry', 'qbo_realm_directory', 'email_outbox', 'sessions', 'pending_signins',
                            'trusted_devices', 'password_reset_tokens', 'email_tokens', 'email_codes',
                            'step_up_grants', 'recovery_codes')
      AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation')
    ORDER BY c.relname
  LOOP
    EXECUTE format('ALTER TABLE crm.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE crm.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON crm.%I USING (tenant_id = (SELECT crm_log.ctx_tenant())) '
                   'WITH CHECK (tenant_id = (SELECT crm_log.ctx_tenant()))', t);
  END LOOP;
  FOR t IN SELECT unnest(ARRAY['sessions', 'pending_signins', 'trusted_devices', 'password_reset_tokens', 'email_tokens',
                               'email_codes', 'step_up_grants', 'recovery_codes', 'email_outbox'])
  LOOP
    EXECUTE format('ALTER TABLE crm.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE crm.%I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END
$rls$;

-- 12b. Businesses: own row only (a restricted session may read it, for the brand). Sign-in steps read through
--      crm_auth's checked functions.
ALTER TABLE crm.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_self ON crm.tenants
  USING (id = (SELECT crm_log.ctx_tenant())) WITH CHECK (id = (SELECT crm_log.ctx_tenant()));
CREATE POLICY tenant_self_read ON crm.tenants FOR SELECT USING (id = (SELECT crm_log.ctx_self_tenant()));
CREATE POLICY auth_read ON crm.tenants FOR SELECT TO crm_auth USING (true);

-- 12c. crm_auth (the checked entry points in PART 11b only) reaches the sign-in tables across businesses.
CREATE POLICY auth_read ON crm.tenant_settings FOR SELECT TO crm_auth USING (true);
CREATE POLICY auth_read ON crm.teams FOR SELECT TO crm_auth USING (true);
CREATE POLICY auth_read ON crm.permission_rules FOR SELECT TO crm_auth USING (true);
CREATE POLICY auth_read ON crm.person_permission_overrides FOR SELECT TO crm_auth USING (true);
CREATE POLICY auth_read ON crm.memberships FOR SELECT TO crm_auth USING (true);
CREATE POLICY auth_pause ON crm.memberships FOR UPDATE TO crm_auth USING (true) WITH CHECK (true);
CREATE POLICY auth_all ON crm.users TO crm_auth USING (true) WITH CHECK (true);
CREATE POLICY auth_alert ON crm.security_alerts FOR INSERT TO crm_auth WITH CHECK (true);
DO $auth$
DECLARE t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY['sessions', 'pending_signins', 'trusted_devices', 'password_reset_tokens', 'email_tokens',
                               'email_codes', 'step_up_grants', 'recovery_codes'])
  LOOP
    EXECUTE format('CREATE POLICY auth_all ON crm.%I TO crm_auth USING (true) WITH CHECK (true)', t);
  END LOOP;
END
$auth$;

-- 12d. Self rows: reachable from a full session and from a restricted one (which sees no business data).
CREATE POLICY self_row ON crm.users FOR SELECT
  USING (tenant_id = (SELECT crm_log.ctx_self_tenant()) AND id = (SELECT crm_log.ctx_user()));
CREATE POLICY self_row ON crm.memberships FOR SELECT
  USING (tenant_id = (SELECT crm_log.ctx_self_tenant()) AND user_id = (SELECT crm_log.ctx_user()));
-- Email addresses and sign-in details of other people: team.manage only (PERMISSIONS.md §6).
CREATE POLICY users_private ON crm.users AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_has('team.manage')));

-- Sessions and device cookies: your own, or (team.manage) other people's except the owner's. Read and delete only;
-- they are created by crm_auth.
CREATE POLICY own_or_managed ON crm.sessions FOR SELECT TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_self_tenant())
         AND (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system())
              OR ((SELECT crm_log.ctx_has('team.manage'))
                  AND ((SELECT crm_log.ctx_has('owner')) OR NOT crm.is_owner_member(tenant_id, user_id)))));
CREATE POLICY own_or_managed_delete ON crm.sessions FOR DELETE TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_self_tenant())
         AND (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system())
              OR ((SELECT crm_log.ctx_has('team.manage'))
                  AND ((SELECT crm_log.ctx_has('owner')) OR NOT crm.is_owner_member(tenant_id, user_id)))));
CREATE POLICY own_or_managed ON crm.trusted_devices FOR SELECT TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_tenant())
         AND (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system())
              OR ((SELECT crm_log.ctx_has('team.manage'))
                  AND ((SELECT crm_log.ctx_has('owner')) OR NOT crm.is_owner_member(tenant_id, user_id)))));
CREATE POLICY own_or_managed_delete ON crm.trusted_devices FOR DELETE TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_tenant())
         AND (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system())
              OR ((SELECT crm_log.ctx_has('team.manage'))
                  AND ((SELECT crm_log.ctx_has('owner')) OR NOT crm.is_owner_member(tenant_id, user_id)))));
-- Emailed codes: your own, for this session. Step-up grants: this session's only (read and use up).
CREATE POLICY own_session ON crm.email_codes TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_self_tenant()) AND user_id = (SELECT crm_log.ctx_user())
         AND session_ref = (SELECT crm_log.ctx_session_ref()))
  WITH CHECK (tenant_id = (SELECT crm_log.ctx_self_tenant()) AND user_id = (SELECT crm_log.ctx_user())
         AND session_ref = (SELECT crm_log.ctx_session_ref()));
CREATE POLICY job_cleanup ON crm.email_codes FOR DELETE TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_is_system()));
CREATE POLICY own_session ON crm.step_up_grants FOR SELECT TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND session_ref = (SELECT crm_log.ctx_session_ref()));
CREATE POLICY own_session_use ON crm.step_up_grants FOR DELETE TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_tenant())
         AND (session_ref = (SELECT crm_log.ctx_session_ref()) OR (SELECT crm_log.ctx_is_system())));
-- Recovery codes: your own (made at enrolment, possibly from a restricted "set up two-step" session).
CREATE POLICY own_codes ON crm.recovery_codes TO crm_scoped
  USING (tenant_id = (SELECT crm_log.ctx_self_tenant()) AND user_id = (SELECT crm_log.ctx_user()))
  WITH CHECK (tenant_id = (SELECT crm_log.ctx_self_tenant()) AND user_id = (SELECT crm_log.ctx_user()));

-- [from phase 2] The hourly clean-up (OWNER-DECISIONS D25). A job context of one business (crm_jobs only) may read
-- that business's expired or used emailed codes and expired step-up grants (the phase-1 policies above already let
-- a job delete them), and may read and delete its expired pending sign-ins and expired or used reset and
-- email-change links, never one that still works and never another business's. Before this, the clean-up's
-- DELETE ... WHERE expires_at < now() matched nothing (a job could not read the rows), so they stayed until the
-- person's next sign-in or reset. (The phase-1 note below is about every other role: still no policy, no grant.)
CREATE POLICY job_cleanup_read ON crm.email_codes FOR SELECT TO crm_jobs
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_kind()) = 'job'
         AND (expires_at < now() OR used_at IS NOT NULL));
CREATE POLICY job_cleanup_read ON crm.step_up_grants FOR SELECT TO crm_jobs
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_kind()) = 'job' AND expires_at < now());
CREATE POLICY job_cleanup ON crm.pending_signins TO crm_jobs
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_kind()) = 'job' AND expires_at < now())
  WITH CHECK (false);
CREATE POLICY job_cleanup ON crm.password_reset_tokens TO crm_jobs
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_kind()) = 'job'
         AND (expires_at < now() OR used_at IS NOT NULL))
  WITH CHECK (false);
CREATE POLICY job_cleanup ON crm.email_tokens TO crm_jobs
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_kind()) = 'job'
         AND (expires_at < now() OR used_at IS NOT NULL))
  WITH CHECK (false);
-- pending_signins, password_reset_tokens, email_tokens: crm_auth only (no policy, and no grant, for anyone else).

-- 12e. Email outbox: any sealed context of the business may queue a message (also before sign-in: reset links,
--      security notices); only jobs read, send and clear them. Before full sign-in (preauth, restricted) a context
--      may queue only for its own person, at the address on file (finding T6).
CREATE POLICY queue ON crm.email_outbox FOR INSERT
  WITH CHECK (tenant_id = (SELECT crm_log.ctx_log_tenant())
              AND ((SELECT crm_log.ctx_kind()) NOT IN ('preauth', 'restricted')
                   OR (to_user_id = (SELECT crm_log.ctx_user()) AND to_email_enc IS NULL)));
CREATE POLICY send ON crm.email_outbox FOR SELECT
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_is_system()));
CREATE POLICY send_update ON crm.email_outbox FOR UPDATE
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_is_system()))
  WITH CHECK (tenant_id = (SELECT crm_log.ctx_tenant()));
CREATE POLICY send_delete ON crm.email_outbox FOR DELETE
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_is_system()));

-- 12f. Realm directory: global lookup (HMAC -> business id) for webhook routing; each business writes only its own
--      row, with qbo.manage.
--      [from phase 5]
ALTER TABLE crm.qbo_realm_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.qbo_realm_directory FORCE ROW LEVEL SECURITY;
CREATE POLICY realm_lookup ON crm.qbo_realm_directory FOR SELECT USING (true);
CREATE POLICY realm_insert ON crm.qbo_realm_directory FOR INSERT
  WITH CHECK (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_has('qbo.manage')));
CREATE POLICY realm_delete ON crm.qbo_realm_directory FOR DELETE
  USING (tenant_id = (SELECT crm_log.ctx_tenant()) AND (SELECT crm_log.ctx_has('qbo.manage')));

-- 12g. Who may change what (RESTRICTIVE, for the app, jobs and the assistant reader). Jobs and sign-up pass every
--      permission check inside their one business. One block per phase, so each migration takes its own unchanged.
DO $perm$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('teams', 'team.manage'), ('targets', 'team.manage'), ('tenant_plans', 'plan.manage'),
      ('seat_snapshots', 'plan.manage'), ('sample_batches', 'sample_data.manage')) AS v(tbl, perm)
  LOOP
    EXECUTE format('CREATE POLICY perm_insert ON crm.%I AS RESTRICTIVE FOR INSERT TO crm_scoped '
                   'WITH CHECK ((SELECT crm_log.ctx_has(%L)))', r.tbl, r.perm);
    EXECUTE format('CREATE POLICY perm_update ON crm.%I AS RESTRICTIVE FOR UPDATE TO crm_scoped '
                   'USING ((SELECT crm_log.ctx_has(%L))) WITH CHECK ((SELECT crm_log.ctx_has(%L)))', r.tbl, r.perm, r.perm);
    EXECUTE format('CREATE POLICY perm_delete ON crm.%I AS RESTRICTIVE FOR DELETE TO crm_scoped '
                   'USING ((SELECT crm_log.ctx_has(%L)))', r.tbl, r.perm);
  END LOOP;
END
$perm$;

-- [from phase 2] Lists, products, and hard deletes of the main records: records.delete (soft delete is guarded by
-- trigger, PART 11d).
DO $perm2$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
      ('pipelines', 'settings.business'), ('pipeline_stages', 'settings.business'),
      ('lead_sources', 'settings.business'), ('customer_types', 'settings.business'),
      ('outcome_reasons', 'settings.business'), ('products', 'products.manage'),
      ('tenant_industry', 'settings.business'), ('extra_fields', 'settings.business')) AS v(tbl, perm)
  LOOP
    EXECUTE format('CREATE POLICY perm_insert ON crm.%I AS RESTRICTIVE FOR INSERT TO crm_scoped '
                   'WITH CHECK ((SELECT crm_log.ctx_has(%L)))', r.tbl, r.perm);
    EXECUTE format('CREATE POLICY perm_update ON crm.%I AS RESTRICTIVE FOR UPDATE TO crm_scoped '
                   'USING ((SELECT crm_log.ctx_has(%L))) WITH CHECK ((SELECT crm_log.ctx_has(%L)))', r.tbl, r.perm, r.perm);
    EXECUTE format('CREATE POLICY perm_delete ON crm.%I AS RESTRICTIVE FOR DELETE TO crm_scoped '
                   'USING ((SELECT crm_log.ctx_has(%L)))', r.tbl, r.perm);
  END LOOP;
  FOR r IN SELECT unnest(ARRAY['customers', 'leads', 'deals', 'activities', 'tasks', 'sales']) AS tbl LOOP
    EXECUTE format('CREATE POLICY perm_delete ON crm.%I AS RESTRICTIVE FOR DELETE TO crm_scoped '
                   'USING ((SELECT crm_log.ctx_has(%L)))', r.tbl, 'records.delete');
  END LOOP;
END
$perm2$;
-- [from phase 2] Stored bytes are kept by the files trigger (crm.count_file_bytes, owned by crm_owner) and nothing
-- else; an attached photo or PDF is finally removed only with records.delete (the purge job passes as a job).
CREATE POLICY perm_insert ON crm.tenant_storage AS RESTRICTIVE FOR INSERT TO crm_scoped WITH CHECK (false);
CREATE POLICY perm_update ON crm.tenant_storage AS RESTRICTIVE FOR UPDATE TO crm_scoped USING (false);
CREATE POLICY perm_delete ON crm.tenant_storage AS RESTRICTIVE FOR DELETE TO crm_scoped USING (false);
CREATE POLICY perm_delete ON crm.files AS RESTRICTIVE FOR DELETE TO crm_scoped
  USING (attached_id IS NULL OR (SELECT crm_log.ctx_has('records.delete')));

-- [from phase 5] The QuickBooks connection: qbo.manage.
CREATE POLICY perm_insert ON crm.qbo_connections AS RESTRICTIVE FOR INSERT TO crm_scoped
  WITH CHECK ((SELECT crm_log.ctx_has('qbo.manage')));
CREATE POLICY perm_update ON crm.qbo_connections AS RESTRICTIVE FOR UPDATE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('qbo.manage'))) WITH CHECK ((SELECT crm_log.ctx_has('qbo.manage')));
CREATE POLICY perm_delete ON crm.qbo_connections AS RESTRICTIVE FOR DELETE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('qbo.manage')));

-- [from phase 6] Assistant settings and per-person limits: assistant.settings.
CREATE POLICY perm_insert ON crm.ai_settings AS RESTRICTIVE FOR INSERT TO crm_scoped
  WITH CHECK ((SELECT crm_log.ctx_has('assistant.settings')));
CREATE POLICY perm_update ON crm.ai_settings AS RESTRICTIVE FOR UPDATE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('assistant.settings'))) WITH CHECK ((SELECT crm_log.ctx_has('assistant.settings')));
CREATE POLICY perm_delete ON crm.ai_settings AS RESTRICTIVE FOR DELETE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('assistant.settings')));
CREATE POLICY perm_insert ON crm.ai_person_limits AS RESTRICTIVE FOR INSERT TO crm_scoped
  WITH CHECK ((SELECT crm_log.ctx_has('assistant.settings')));
CREATE POLICY perm_update ON crm.ai_person_limits AS RESTRICTIVE FOR UPDATE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('assistant.settings'))) WITH CHECK ((SELECT crm_log.ctx_has('assistant.settings')));
CREATE POLICY perm_delete ON crm.ai_person_limits AS RESTRICTIVE FOR DELETE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('assistant.settings')));

-- Plan and seat counts are read only by plan.manage.
CREATE POLICY perm_read ON crm.tenant_plans AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING ((SELECT crm_log.ctx_has('plan.manage')));
CREATE POLICY perm_read ON crm.seat_snapshots AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING ((SELECT crm_log.ctx_has('plan.manage')));
-- Unusual-activity alerts: anyone's request may raise one; only security.manage reads or dismisses them.
CREATE POLICY perm_read ON crm.security_alerts AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING ((SELECT crm_log.ctx_has('security.manage')));
CREATE POLICY perm_update ON crm.security_alerts AS RESTRICTIVE FOR UPDATE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('security.manage')));
CREATE POLICY perm_delete ON crm.security_alerts AS RESTRICTIVE FOR DELETE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('security.manage')));
-- Access counts: your own, or security.manage.
CREATE POLICY own_or_security ON crm.record_access AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_has('security.manage')));
CREATE POLICY own_or_security ON crm.access_hourly AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_has('security.manage')));
CREATE POLICY own_or_security ON crm.user_access_baseline AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_has('security.manage')));

-- 12h. Private to one person: notifications (anyone may send one), assistant conversations and drafts, QuickBooks
--      connect states, imports and assistant usage.
CREATE POLICY own_read ON crm.notifications AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));
CREATE POLICY own_update ON crm.notifications AS RESTRICTIVE FOR UPDATE TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));
CREATE POLICY own_delete ON crm.notifications AS RESTRICTIVE FOR DELETE TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));

-- [from phase 2] Imports.
CREATE POLICY own ON crm.imports AS RESTRICTIVE TO crm_scoped
  USING (created_by = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));

-- [from phase 5] QuickBooks connect states.
CREATE POLICY own ON crm.qbo_oauth_states AS RESTRICTIVE TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));

-- [from phase 6] Assistant conversations, messages, drafts and usage.
CREATE POLICY own ON crm.ai_conversations AS RESTRICTIVE TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));
CREATE POLICY own ON crm.ai_drafts AS RESTRICTIVE TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_is_system()));
CREATE POLICY own ON crm.ai_messages AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.ai_conversations c WHERE c.tenant_id = ai_messages.tenant_id
                 AND c.id = ai_messages.conversation_id));
CREATE POLICY own_read ON crm.ai_daily_usage AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_has('assistant.settings')));
CREATE POLICY own_read ON crm.ai_usage AS RESTRICTIVE FOR SELECT TO crm_scoped
  USING (user_id = (SELECT crm_log.ctx_user()) OR (SELECT crm_log.ctx_has('assistant.settings')));

-- 12i. Accounting ("See accounting", accounting.view): QuickBooks documents and what customers owe. Applies to the
--      assistant's reader role as well, so the assistant cannot read balances for a person who may not see them.
--      [from phase 5]
CREATE POLICY accounting ON crm.qbo_documents AS RESTRICTIVE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('accounting.view')));
CREATE POLICY accounting ON crm.customer_balances AS RESTRICTIVE TO crm_scoped
  USING ((SELECT crm_log.ctx_has('accounting.view')));

-- 12j. Access scope (third lock, PERMISSIONS.md §3): RESTRICTIVE, so it narrows the business policy.
--      Applies to crm_app, crm_jobs and crm_ai_reader (members of crm_scoped), not to crm_owner.
--      Children follow their parent: EXISTS on the parent is itself filtered by the parent's policies.
--      [from phase 2] Customers, leads, deals and their children; sales and lines; activities and follow-ups.
CREATE POLICY scope ON crm.customers AS RESTRICTIVE TO crm_scoped
  USING (crm.scope_ok(owner_user_id, (SELECT crm_log.ctx_scope())))
  WITH CHECK (crm.scope_ok(owner_user_id, (SELECT crm_log.ctx_scope())));
CREATE POLICY scope ON crm.leads AS RESTRICTIVE TO crm_scoped
  USING (crm.scope_ok(owner_user_id, (SELECT crm_log.ctx_scope())))
  WITH CHECK (crm.scope_ok(owner_user_id, (SELECT crm_log.ctx_scope())));
CREATE POLICY scope ON crm.deals AS RESTRICTIVE TO crm_scoped
  USING (crm.scope_ok(owner_user_id, (SELECT crm_log.ctx_scope()))
         OR EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = deals.tenant_id AND c.id = deals.customer_id))
  WITH CHECK (crm.scope_ok(owner_user_id, (SELECT crm_log.ctx_scope()))
         OR EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = deals.tenant_id AND c.id = deals.customer_id));
CREATE POLICY scope ON crm.contacts AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = contacts.tenant_id AND c.id = contacts.customer_id));
CREATE POLICY scope ON crm.customer_tags AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = customer_tags.tenant_id AND c.id = customer_tags.customer_id));
CREATE POLICY scope ON crm.customer_products AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = customer_products.tenant_id AND c.id = customer_products.customer_id));
CREATE POLICY scope ON crm.extra_field_values AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = extra_field_values.tenant_id AND c.id = extra_field_values.customer_id));
CREATE POLICY scope ON crm.sales AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = sales.tenant_id AND c.id = sales.customer_id));
CREATE POLICY scope ON crm.sale_lines AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.sales s WHERE s.tenant_id = sale_lines.tenant_id AND s.id = sale_lines.sale_id));
CREATE POLICY scope ON crm.deal_lines AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.deals d WHERE d.tenant_id = deal_lines.tenant_id AND d.id = deal_lines.deal_id));
CREATE POLICY scope ON crm.deal_stage_history AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.deals d WHERE d.tenant_id = deal_stage_history.tenant_id AND d.id = deal_stage_history.deal_id));
CREATE POLICY scope ON crm.activities AS RESTRICTIVE TO crm_scoped
  USING ((customer_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = activities.tenant_id AND c.id = activities.customer_id))
      OR (lead_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.leads l WHERE l.tenant_id = activities.tenant_id AND l.id = activities.lead_id))
      OR (deal_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.deals d WHERE d.tenant_id = activities.tenant_id AND d.id = activities.deal_id)));
CREATE POLICY scope ON crm.tasks AS RESTRICTIVE TO crm_scoped
  USING (crm.scope_ok(assigned_to, (SELECT crm_log.ctx_scope()))
      OR (customer_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = tasks.tenant_id AND c.id = tasks.customer_id))
      OR (lead_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.leads l WHERE l.tenant_id = tasks.tenant_id AND l.id = tasks.lead_id))
      OR (deal_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.deals d WHERE d.tenant_id = tasks.tenant_id AND d.id = tasks.deal_id)));

-- [from phase 5] QuickBooks documents and balances follow their customer.
CREATE POLICY scope ON crm.customer_balances AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = customer_balances.tenant_id AND c.id = customer_balances.customer_id));
CREATE POLICY scope ON crm.qbo_documents AS RESTRICTIVE TO crm_scoped
  USING ((customer_id IS NULL AND crm.scope_ok(NULL, (SELECT crm_log.ctx_scope())))
      OR EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = qbo_documents.tenant_id AND c.id = qbo_documents.customer_id));

-- Files follow what they are attached to. Unattached files: logos and icons for the business; photos and import
-- files only for the person who added them (and jobs). Phase 1 has no records to attach a file to, so 0001 makes
-- only the unattached part (a file pointing at a record is refused); phase 2 replaces it with the whole rule below,
-- once customers, leads, deals, sales and activities exist (PHASE-1-BRIEF.md §4).
CREATE POLICY scope ON crm.files AS RESTRICTIVE TO crm_scoped
  USING (attached_id IS NULL AND (purpose IN ('logo', 'icon') OR created_by = (SELECT crm_log.ctx_user())
                                  OR (SELECT crm_log.ctx_is_system())));

-- [from phase 2] The whole rule: attached files follow their record.
DROP POLICY scope ON crm.files;
CREATE POLICY scope ON crm.files AS RESTRICTIVE TO crm_scoped
  USING ((attached_id IS NULL AND (purpose IN ('logo', 'icon') OR created_by = (SELECT crm_log.ctx_user())
                                   OR (SELECT crm_log.ctx_is_system())))
      OR (attached_type = 'customer' AND EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = files.tenant_id AND c.id = files.attached_id))
      OR (attached_type = 'lead' AND EXISTS (SELECT 1 FROM crm.leads l WHERE l.tenant_id = files.tenant_id AND l.id = files.attached_id))
      OR (attached_type = 'deal' AND EXISTS (SELECT 1 FROM crm.deals d WHERE d.tenant_id = files.tenant_id AND d.id = files.attached_id))
      OR (attached_type = 'sale' AND EXISTS (SELECT 1 FROM crm.sales s WHERE s.tenant_id = files.tenant_id AND s.id = files.attached_id))
      OR (attached_type = 'activity' AND EXISTS (SELECT 1 FROM crm.activities a WHERE a.tenant_id = files.tenant_id AND a.id = files.attached_id)));

-- =====================================================================================================================
-- PART 13. Grants. Nothing is granted to PUBLIC. No TRUNCATE, REFERENCES or TRIGGER for app roles.
-- =====================================================================================================================
-- [each phase] Nothing for PUBLIC on any table or crm_owner function that exists.
REVOKE ALL ON ALL TABLES IN SCHEMA crm FROM PUBLIC;
DO $own$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p
           WHERE p.pronamespace = 'crm'::regnamespace AND p.proowner = current_user::regrole LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
END
$own$;

-- 13a. App group: read and write business tables, minus the special ones.
--      [each phase]
DO $grants$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'crm' AND c.relkind = 'r'
      AND c.relname NOT IN ('schema_migrations', 'tenant_registry', 'platform_log', 'tenants', 'users',
                            'qbo_realm_directory', 'permission_defaults', 'sessions', 'trusted_devices',
                            'pending_signins', 'password_reset_tokens', 'email_tokens', 'step_up_grants')
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON crm.%I TO crm_rw', t);
  END LOOP;
END
$grants$;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA crm TO crm_rw;

GRANT SELECT, INSERT, UPDATE ON crm.tenants TO crm_rw;                     -- never deleted by the app
GRANT SELECT, INSERT ON crm.users TO crm_rw;                                -- changes only via PART 11b functions
GRANT SELECT, DELETE ON crm.sessions, crm.trusted_devices, crm.step_up_grants TO crm_rw;
GRANT SELECT ON crm.permission_defaults TO crm_rw, crm_ai_reader;
GRANT INSERT ON crm.platform_log TO crm_rw;
GRANT SELECT ON crm.tenant_registry TO crm_jobs;                            -- jobs only, not web requests

-- [from phase 2] The hourly clean-up reads and deletes expired sign-in rows (policies in PART 12d).
GRANT SELECT, DELETE ON crm.pending_signins, crm.password_reset_tokens, crm.email_tokens TO crm_jobs;

-- [from phase 5]
GRANT SELECT, INSERT, DELETE ON crm.qbo_realm_directory TO crm_rw;

-- 13b. Functions. Entry points (PART 11b) for the app; begin_job for jobs only.
GRANT EXECUTE ON FUNCTION crm.scope_ok(uuid, jsonb), crm.require_perm(text), crm.require_fresh(),
  crm.touch_updated_at(), crm.is_owner_member(uuid, uuid) TO crm_rw;
GRANT EXECUTE ON FUNCTION crm.scope_ok(uuid, jsonb), crm.is_owner_member(uuid, uuid) TO crm_ai_reader;

-- [from phase 2] Duplicate check, sale numbers, handing customers, leads and deals to someone else.
GRANT EXECUTE ON FUNCTION crm.customer_exists_in_business(text, text), crm.next_sale_number(),
  crm.reassign_customers(uuid[], uuid, boolean, boolean), crm.reassign_records(text, uuid[], uuid) TO crm_rw;

-- [from phase 3] Hand-over when someone leaves; the unusual-activity pause.
GRANT EXECUTE ON FUNCTION crm.hand_over_all(uuid, uuid), crm.pause_self_for_unusual_activity() TO crm_rw;

RESET ROLE;
SET ROLE crm_auth;
-- crm_auth's own functions: nothing for PUBLIC (default privileges already say so; this makes it explicit).
DO $own$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p
           WHERE p.pronamespace = 'crm'::regnamespace AND p.proowner = current_user::regrole LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
END
$own$;
GRANT EXECUTE ON FUNCTION
  crm.begin_request(text, text), crm.begin_signup(uuid, bigint, bytea),
  crm.signin_lookup(text, bigint, bytea), crm.note_signin_failure(uuid, bigint, bytea),
  crm.create_session(bytea, uuid, text, boolean, boolean, bytea, text, inet, text, bigint, bytea),
  crm.public_brand(text), crm.request_password_reset(text, bytea, bigint, bytea), crm.redeem_password_reset(text, text),
  crm.set_credentials(uuid, text, bigint, bytea), crm.grant_step_up(text, text, bytea, bigint, bytea),
  crm.end_access(uuid, text), crm.reset_two_step(uuid, text, bigint, bytea),
  crm.create_pending(bytea, uuid, inet, bigint, bytea), crm.pending_lookup(text),
  crm.note_code_failure(text, bigint, bytea),
  crm.complete_two_step(text, bytea, bigint, uuid, smallint, bytea, text, inet, text, bigint, bytea),
  crm.request_email_change(text, bytea, bigint, bytea), crm.redeem_email_token(text)
  TO crm_rw;
GRANT EXECUTE ON FUNCTION crm.begin_job(uuid, text, bigint, bytea) TO crm_jobs;
RESET ROLE;

-- 13c. crm_log: context accessors for everyone who runs policies; seal and assertions for crm_auth only; the log
--      for the app (read and append), anchors and the tripwire for jobs, keys for the deploy login, retention for the
--      maintenance login.
SET ROLE crm_log_owner;
REVOKE ALL ON ALL TABLES IN SCHEMA crm_log FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA crm_log FROM PUBLIC;
GRANT SELECT, INSERT ON crm_log.security_log TO crm_rw;
GRANT EXECUTE ON FUNCTION crm_log.ctx(), crm_log.ctx_tenant(), crm_log.ctx_self_tenant(), crm_log.ctx_log_tenant(),
  crm_log.ctx_user(), crm_log.ctx_kind(), crm_log.ctx_is_system(), crm_log.ctx_has(text), crm_log.ctx_level(),
  crm_log.ctx_session_ref(), crm_log.ctx_fresh(), crm_log.ctx_scope()
  TO crm_rw, crm_ai_reader, crm_auth, crm_owner;
GRANT EXECUTE ON FUNCTION crm_log.seal(jsonb), crm_log.check_assertion(text, text, bigint, bytea) TO crm_auth;
GRANT EXECUTE ON FUNCTION crm_log.verify(bigint, bytea), crm_log.latest_anchor() TO crm_rw;
GRANT EXECUTE ON FUNCTION crm_log.heads_for_anchor(), crm_log.record_anchor(uuid, bigint, bytea, text),
  crm_log.integrity_check() TO crm_jobs;
GRANT EXECUTE ON FUNCTION crm_log.set_assert_key(bytea), crm_log.rotate_context_key() TO crm_migrator;
GRANT EXECUTE ON FUNCTION crm_log.purge_expired() TO crm_maint;        -- retention only; never the deploy login
RESET ROLE;

-- 13d. Assistant reader: SELECT on allow-listed columns only, always inside a sealed context and a READ ONLY
--      transaction. No users, sessions, codes, QuickBooks connection, security log, email, files or assistant tables
--      (AI-ASSISTANT.md §6.1). Accounting tables are readable only when the person has accounting.view (12i).
SET ROLE crm_owner;
GRANT SELECT (id, name, country, currency, time_zone, locale) ON crm.tenants TO crm_ai_reader;
GRANT SELECT (tenant_id, user_id, full_name, job_title, access_level, team_id, status) ON crm.memberships TO crm_ai_reader;
GRANT SELECT (tenant_id, id, name, manager_user_id) ON crm.teams TO crm_ai_reader;
GRANT SELECT (tenant_id, user_id, month, amount_minor) ON crm.targets TO crm_ai_reader;

-- [from phase 6] The business records the assistant may read, when the assistant arrives.
GRANT SELECT (tenant_id, id, name, customer_type_id, phone, phone_digits, whatsapp, whatsapp_digits, email, email_norm,
              address_line1, address_line2, city, region, postal_code, country, notes, owner_user_id, order_count,
              first_order_on, last_order_on, usual_gap_days, usual_gap_override_days, next_order_due_on,
              retention_status, retention_excluded, created_at, deleted_at)
  ON crm.customers TO crm_ai_reader;
GRANT SELECT ON crm.customer_types, crm.tags, crm.customer_tags, crm.products, crm.customer_products, crm.contacts,
  crm.lead_sources, crm.leads, crm.pipelines, crm.pipeline_stages, crm.outcome_reasons, crm.deals, crm.deal_lines,
  crm.deal_stage_history, crm.activities, crm.tasks, crm.sales, crm.sale_lines, crm.retention_snapshots,
  crm.qbo_documents, crm.customer_balances
  TO crm_ai_reader;

-- 13e. Backups: read everything (BYPASSRLS role, SELECT only).
--      [each phase]
DO $backup$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_backup') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA crm TO crm_backup';
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA crm TO crm_backup';
    EXECUTE 'GRANT SELECT ON ALL SEQUENCES IN SCHEMA crm TO crm_backup';
  END IF;
END
$backup$;

RESET ROLE;
SET ROLE crm_log_owner;
DO $backup_log$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_backup') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA crm_log TO crm_backup';
    EXECUTE 'GRANT SELECT ON crm_log.security_log, crm_log.security_log_head, crm_log.security_log_anchors TO crm_backup';
  END IF;
END
$backup_log$;
RESET ROLE;

-- crm_auth needed CREATE on schema crm only while this file ran.
SET ROLE crm_owner;
REVOKE CREATE ON SCHEMA crm FROM crm_auth;
RESET ROLE;

-- [each phase] 13f. The last step of every migration: seal the catalogue as it now stands (the tripwire compares
-- against it; PART 6). It runs as crm_log_owner, which no login can act as, so the deploy login cannot re-seal.
SET ROLE crm_log_owner;
REFRESH MATERIALIZED VIEW crm_log.catalogue_seal;
RESET ROLE;

-- =====================================================================================================================
-- PART 14. Checks. They run at the end of this file (the file fails if any finds a row) and again in the test suite
-- (test/rls/coverage.test.js).
-- =====================================================================================================================
-- [each phase] Every migration ends with these checks.
DO $checks$
DECLARE bad text;
BEGIN
  -- (a) Every table with tenant_id (crm and crm_log) has RLS enabled AND forced AND at least one policy.
  SELECT string_agg(n.nspname || '.' || c.relname, ', ') INTO bad
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log') AND c.relkind = 'r'
     AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)
     AND c.relname <> 'tenant_registry'
     AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity
          OR NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = n.nspname AND p.tablename = c.relname));
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (a) RLS missing: %', bad; END IF;
  -- (b) Every foreign key between crm tables that carry tenant_id includes tenant_id.
  SELECT string_agg(conrelid::regclass::text || '.' || conname, ', ') INTO bad FROM pg_constraint
   WHERE contype = 'f' AND connamespace = 'crm'::regnamespace
     AND confrelid <> 'crm.tenants'::regclass AND conrelid <> 'crm.tenants'::regclass
     AND NOT EXISTS (SELECT 1 FROM unnest(conkey) k JOIN pg_attribute a ON a.attrelid = conrelid AND a.attnum = k
                     WHERE a.attname = 'tenant_id');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (b) single-column FK: %', bad; END IF;
  -- (c) App roles are not superuser or BYPASSRLS and own nothing (the server also checks at boot).
  SELECT string_agg(rolname, ', ') INTO bad FROM pg_roles
   WHERE rolname IN ('crm_app', 'crm_jobs', 'crm_migrator', 'crm_maint', 'crm_auth', 'crm_log_owner', 'crm_owner',
                     'crm_ai_reader')
     AND (rolsuper OR rolbypassrls);
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (c) role flags: %', bad; END IF;
  SELECT string_agg(schemaname || '.' || tablename, ', ') INTO bad FROM pg_tables
   WHERE schemaname IN ('crm', 'crm_log') AND tableowner IN ('crm_app', 'crm_jobs', 'crm_migrator', 'crm_maint', 'crm_ai_reader');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (c) app role owns: %', bad; END IF;
  -- (d) No app role holds TRUNCATE, REFERENCES or TRIGGER on any crm or crm_log table.
  SELECT string_agg(table_schema || '.' || table_name || ':' || privilege_type || ':' || grantee, ', ') INTO bad
    FROM information_schema.role_table_grants
   WHERE table_schema IN ('crm', 'crm_log') AND grantee IN ('crm_app', 'crm_jobs', 'crm_rw', 'crm_ai_reader', 'crm_auth')
     AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (d) dangerous grant: %', bad; END IF;
  -- (e) Every SECURITY DEFINER function in crm and crm_log pins its search_path.
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO bad FROM pg_proc p
   WHERE p.pronamespace IN ('crm'::regnamespace, 'crm_log'::regnamespace) AND p.prosecdef
     AND NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (e) definer without search_path: %', bad; END IF;
  -- (f) No function in crm or crm_log is executable by PUBLIC.
  SELECT string_agg(p.oid::regprocedure::text, ', ') INTO bad FROM pg_proc p
   WHERE p.pronamespace IN ('crm'::regnamespace, 'crm_log'::regnamespace)
     AND (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) x WHERE x.grantee = 0 AND x.privilege_type = 'EXECUTE'));
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (f) PUBLIC can execute: %', bad; END IF;
  -- (g) No role can act as crm_log_owner or crm_auth (a superuser can; on a managed host the admin may keep the
  --     ADMIN option it got when it created them, but not SET or INHERIT: migrate.mjs grants itself SET for the run
  --     and revokes it at the end).
  SELECT string_agg(r.rolname || ' in ' || g.rolname, ', ') INTO bad
    FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid JOIN pg_roles r ON r.oid = m.member
   WHERE g.rolname IN ('crm_log_owner', 'crm_auth') AND NOT r.rolsuper AND (m.set_option OR m.inherit_option);
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (g) members: %', bad; END IF;
  -- (h) The app roles cannot create temporary tables.
  IF has_database_privilege('crm_app', current_database(), 'TEMP') OR has_database_privilege('crm_jobs', current_database(), 'TEMP') THEN
    RAISE EXCEPTION 'check (h) app roles can create temporary tables';
  END IF;
  -- (i) No policy reads a setting directly (only the sealed context through crm_log).
  SELECT string_agg(schemaname || '.' || tablename || '.' || policyname, ', ') INTO bad FROM pg_policies
   WHERE schemaname IN ('crm', 'crm_log')
     AND (coalesce(qual, '') ~* 'current_setting' OR coalesce(with_check, '') ~* 'current_setting');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (i) policy reads a setting: %', bad; END IF;
  -- (j) No app role may create objects in crm, crm_log or public.
  SELECT string_agg(r || ':' || s, ', ') INTO bad
    FROM unnest(ARRAY['crm_app', 'crm_jobs', 'crm_ai_reader', 'crm_auth', 'crm_maint']) r,
         unnest(ARRAY['crm', 'crm_log', 'public']) s
   WHERE has_schema_privilege(r, s, 'CREATE');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (j) can create objects: %', bad; END IF;
  -- (k) Only the CRM's own logins may connect (critic #18).
  IF has_database_privilege('public', current_database(), 'CONNECT') THEN
    RAISE EXCEPTION 'check (k) PUBLIC can connect';
  END IF;
  -- (l) The tripwire finds nothing on a fresh load (critic #4).
  SELECT string_agg(problem, ', ') INTO bad FROM crm_log.integrity_check();
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'check (l) integrity: %', bad; END IF;
  -- (m) No CRM login can make a large object (finding T7). Only the functions' owner can take the right away: on a
  --     host whose admin is not a superuser this is a notice for the platform operator, not a failure.
  SELECT string_agg(r || ':' || f, ', ') INTO bad
    FROM unnest(ARRAY['crm_app', 'crm_jobs', 'crm_maint', 'crm_migrator']) r,
         unnest(ARRAY['lo_create(oid)', 'lo_creat(integer)', 'lo_from_bytea(oid,bytea)', 'lo_import(text)',
                      'lo_import(text,oid)']) f
   WHERE has_function_privilege(r, 'pg_catalog.' || f, 'EXECUTE');
  IF bad IS NOT NULL THEN
    IF (SELECT rolsuper FROM pg_roles WHERE rolname = session_user) THEN
      RAISE EXCEPTION 'check (m) can make large objects: %', bad;
    END IF;
    RAISE NOTICE 'check (m) the host keeps large objects open to every login (ask the host to revoke): %', bad;
  END IF;
END
$checks$;
-- =====================================================================================================================
