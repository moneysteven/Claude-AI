-- =====================================================================================================================
-- Conroy CRM: full PostgreSQL 16 schema for all six phases.
-- Design date: 12 December 2026. Read with ARCHITECTURE.md, PERMISSIONS.md and THREAT-MODEL.md.
--
-- How to run (once, on an empty database, as an admin role that may create roles; locally: the postgres OS user):
--   psql -v ON_ERROR_STOP=1 -d crm -f schema.sql
-- In the real build this file is split into numbered migrations (server/db/migrations/0001_*.sql ...), one per phase.
-- The build keeps this file as the reference and a test checks that the migrations produce the same catalogue.
--
-- Rules every table follows (see THREAT-MODEL.md T1-T4):
--   * Every business table has tenant_id uuid NOT NULL. Tenant = one business.
--   * Primary key is a random uuid. UNIQUE (tenant_id, id) exists on every table that others point to.
--   * Every reference between business tables is a composite foreign key (tenant_id, x_id), so a row can never point
--     at another business's row (Postgres checks foreign keys without row-level security).
--   * Row-level security is ENABLED and FORCED on every table with tenant_id. Without app.tenant_id set, no rows.
--   * The app connects as crm_app: not superuser, not BYPASSRLS, not the table owner.
--   * Money is bigint in minor units (cents) plus a currency code. Dates without time are `date` in the business's
--     time zone. Moments are timestamptz (stored in UTC).
--   * Secret values (password hashes, TOTP secrets, QuickBooks tokens and company id, email bodies, assistant
--     conversations) are stored as AES-256-GCM envelopes "v1.<keyId>.<iv>.<ciphertext>.<tag>" made by the server.
--     The key is never in the database. Column names end in _enc.
-- =====================================================================================================================

\set ON_ERROR_STOP on

-- =====================================================================================================================
-- PART 0. Roles (cluster level, idempotent). Passwords are set out of band by the deploy script, never in this file.
-- =====================================================================================================================
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_owner') THEN
    CREATE ROLE crm_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;           -- owns every object; used only by migrations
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
GRANT crm_owner  TO crm_migrator;
-- The app may switch to the reader role inside an assistant tool transaction (SET LOCAL ROLE crm_ai_reader),
-- but does not inherit its rights (PostgreSQL 16 grant options).
GRANT crm_ai_reader TO crm_app WITH INHERIT FALSE, SET TRUE;

ALTER ROLE crm_app  SET statement_timeout = '10s';
ALTER ROLE crm_app  SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE crm_app  SET lock_timeout = '5s';
ALTER ROLE crm_jobs SET statement_timeout = '120s';
ALTER ROLE crm_jobs SET idle_in_transaction_session_timeout = '60s';

-- =====================================================================================================================
-- PART 1. Schemas, extensions, helper functions
-- =====================================================================================================================
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;     -- fuzzy name search
GRANT USAGE ON SCHEMA extensions TO crm_rw, crm_ai_reader, crm_owner;

CREATE SCHEMA crm AUTHORIZATION crm_owner;
REVOKE ALL ON SCHEMA crm FROM PUBLIC;
GRANT USAGE ON SCHEMA crm TO crm_rw, crm_ai_reader;

ALTER ROLE crm_app  SET search_path = crm, extensions;
ALTER ROLE crm_jobs SET search_path = crm, extensions;

SET ROLE crm_owner;
SET search_path = crm, extensions;

-- Request context, set per transaction by the server with set_config(name, value, true).
--   app.tenant_id         business of the signed-in person (the only tenant source: the session row)
--   app.user_id           the signed-in person
--   app.scope             'all' | 'list'  (anything else, or unset: nothing visible in scoped tables)
--   app.scope_users       comma-separated user ids whose records are visible when scope = 'list'
--   app.scope_unassigned  'on' when records with no owner are visible (sales manager)
--   app.login_email       normalised email, only during sign-in and password reset (one users row visible)
--   app.token_hash        hex SHA-256 of a session / sign-in / reset token, only during the lookup
--   app.signin_link       the /s/<link> value, only on the branded sign-in page lookup

CREATE FUNCTION crm.current_tenant() RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;

CREATE FUNCTION crm.current_user_id() RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION crm.current_token_hash() RETURNS bytea LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT decode(NULLIF(current_setting('app.token_hash', true), ''), 'hex') $$;

-- Access scope (third lock, PERMISSIONS.md §3). Fails closed: unset scope means false.
CREATE FUNCTION crm.in_scope(owner uuid) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT CASE NULLIF(current_setting('app.scope', true), '')
    WHEN 'all'  THEN true
    WHEN 'list' THEN CASE
      WHEN owner IS NULL THEN coalesce(current_setting('app.scope_unassigned', true), '') = 'on'
      ELSE owner = ANY (coalesce(string_to_array(NULLIF(current_setting('app.scope_users', true), ''), ',')::uuid[],
                                 '{}'::uuid[]))
    END
    ELSE false
  END
$$;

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

CREATE FUNCTION crm.tenants_check_and_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.time_zone) THEN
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
CREATE FUNCTION crm.tenant_registry_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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

-- Daily seat count (active people, owner included unless the owner decides otherwise), for fair monthly totals.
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
  bytes         integer NOT NULL CHECK (bytes > 0 AND bytes <= 5242880),
  sha256        bytea NOT NULL CHECK (octet_length(sha256) = 32),
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz,                                  -- temporary photos and imports
  attached_type text CHECK (attached_type IN ('customer', 'lead', 'deal', 'sale', 'activity')),
  attached_id   uuid,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  CHECK (key LIKE 't/' || tenant_id::text || '/%')
);
CREATE INDEX files_expiry_idx ON crm.files (expires_at) WHERE expires_at IS NOT NULL;

-- =====================================================================================================================
-- PART 4. People: sign-in identity, place in the business, departments (teams)         [Phase 1 owner, Phase 3 staff]
-- =====================================================================================================================
-- One email = one account = one business (spec part B: "open another account ... under another email").
-- users holds sign-in secrets only; memberships holds the person's place in the business. The assistant's reader
-- role can read memberships but has no rights on users at all.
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
  password_signin_disabled_at  timestamptz,                             -- 50 consecutive failures (until reset)
  breach_checked_at            timestamptz,
  totp_secret_enc              text,                                    -- active two-step secret
  totp_enabled_at              timestamptz,
  totp_last_step               bigint NOT NULL DEFAULT 0,               -- replay guard (RFC 6238 time step)
  totp_pending_enc             text,                                    -- during set-up only
  totp_pending_expires_at      timestamptz,
  totp_consecutive_failures    integer NOT NULL DEFAULT 0,              -- NIST cap of 100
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

-- =====================================================================================================================
-- PART 5. Sign-in, sessions, two-step, recovery codes                           [Phase 1 password, Phase 3 two-step]
-- =====================================================================================================================
CREATE TABLE crm.sessions (
  token_hash          bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),   -- SHA-256 of the cookie value
  tenant_id           uuid NOT NULL,
  user_id             uuid NOT NULL,
  restriction         text CHECK (restriction IN ('change_password', 'setup_two_step')),  -- NULL = full session
  two_step_ok         boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  last_activity_at    timestamptz NOT NULL DEFAULT now(),
  absolute_expires_at timestamptz NOT NULL,                                       -- 12 h after full sign-in
  idle_locked_at      timestamptz,                                                -- "Welcome back" unlock screen
  stepped_up_at       timestamptz,                                                -- fresh code within 5 minutes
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

-- Trusted-device cookie: failures from elsewhere never lock the real person out on their own phone. Not a bypass.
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

-- =====================================================================================================================
-- PART 6. Security log (append-only, hash-chained), unusual-activity monitoring, alerts, notifications [Phase 1 / 3]
-- =====================================================================================================================
CREATE TABLE crm.security_log (
  tenant_id     uuid NOT NULL REFERENCES crm.tenants (id),
  seq           bigint NOT NULL,                       -- set by trigger
  at            timestamptz NOT NULL DEFAULT now(),    -- set by trigger (clock_timestamp)
  actor_user_id uuid,                                  -- no FK: the log outlives everything it mentions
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
CREATE INDEX security_log_at_idx ON crm.security_log (tenant_id, at DESC);
CREATE INDEX security_log_actor_idx ON crm.security_log (tenant_id, actor_user_id, at DESC);
CREATE INDEX security_log_event_idx ON crm.security_log (tenant_id, event, at DESC);

CREATE TABLE crm.security_log_head (
  tenant_id        uuid PRIMARY KEY REFERENCES crm.tenants (id),
  seq              bigint NOT NULL,
  hash             bytea NOT NULL,
  oldest_kept_seq  bigint NOT NULL DEFAULT 1,           -- after the 13-month purge, verification starts here
  oldest_prev_hash bytea NOT NULL DEFAULT '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea
);

-- What the hourly anchor job shipped outside the database (write-once store). The outside copy is the real anchor.
CREATE TABLE crm.security_log_anchors (
  tenant_id    uuid NOT NULL REFERENCES crm.tenants (id),
  anchored_at  timestamptz NOT NULL DEFAULT now(),
  seq          bigint NOT NULL,
  hash         bytea NOT NULL,
  external_ref text NOT NULL,
  PRIMARY KEY (tenant_id, anchored_at)
);

CREATE FUNCTION crm.security_log_canonical(r crm.security_log) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_array(r.tenant_id, r.seq, to_char(r.at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           r.actor_user_id, r.actor_level, r.actor_label, r.event, r.target_type, r.target_id, r.target_label,
           r.outcome, host(r.ip), r.user_agent, r.session_ref, r.request_id, r.detail)::text
$$;

-- Assigns seq and the chain hash. Runs as crm_owner (the app has no rights on the head table).
-- Serialised per business by the head row lock; other businesses never wait.
CREATE FUNCTION crm.security_log_chain() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  h_seq  bigint;
  h_hash bytea;
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM crm.current_tenant() THEN
    RAISE EXCEPTION 'security_log: tenant context mismatch' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO crm.security_log_head (tenant_id, seq, hash)
    VALUES (NEW.tenant_id, 0, '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea)
    ON CONFLICT (tenant_id) DO NOTHING;
  SELECT seq, hash INTO h_seq, h_hash FROM crm.security_log_head WHERE tenant_id = NEW.tenant_id FOR UPDATE;
  NEW.seq       := h_seq + 1;
  NEW.at        := clock_timestamp();
  NEW.prev_hash := h_hash;
  NEW.hash      := sha256(h_hash || convert_to(crm.security_log_canonical(NEW), 'UTF8'));
  UPDATE crm.security_log_head SET seq = NEW.seq, hash = NEW.hash WHERE tenant_id = NEW.tenant_id;
  RETURN NEW;
END $$;
CREATE TRIGGER security_log_chain BEFORE INSERT ON crm.security_log
  FOR EACH ROW EXECUTE FUNCTION crm.security_log_chain();

-- Nobody edits the log. Even crm_owner and a superuser are refused unless they drop the trigger first, and the
-- chain plus the outside anchors then show the edit. The only exception is the 13-month retention purge.
CREATE FUNCTION crm.security_log_deny() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_user = 'crm_owner'
     AND current_setting('crm.retention_purge', true) = 'on'
     AND OLD.at < now() - interval '13 months' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'security_log is append-only' USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER security_log_no_update BEFORE UPDATE OR DELETE ON crm.security_log
  FOR EACH ROW EXECUTE FUNCTION crm.security_log_deny();
CREATE TRIGGER security_log_no_truncate BEFORE TRUNCATE ON crm.security_log
  FOR EACH STATEMENT EXECUTE FUNCTION crm.security_log_deny();

-- Recomputes the current business's chain. Returns NULL when intact, else the first bad or missing seq.
CREATE FUNCTION crm.security_log_verify() RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = '' AS $$
DECLARE
  r        crm.security_log;
  expected bigint;
  prev     bytea;
  head_seq bigint;
  head_hash bytea;
BEGIN
  SELECT oldest_kept_seq, oldest_prev_hash, seq, hash INTO expected, prev, head_seq, head_hash
    FROM crm.security_log_head WHERE tenant_id = crm.current_tenant();
  IF NOT FOUND THEN RETURN NULL; END IF;
  FOR r IN SELECT * FROM crm.security_log WHERE tenant_id = crm.current_tenant() AND seq >= expected ORDER BY seq LOOP
    IF r.seq <> expected OR r.prev_hash <> prev
       OR r.hash <> sha256(r.prev_hash || convert_to(crm.security_log_canonical(r), 'UTF8')) THEN
      RETURN expected;
    END IF;
    prev := r.hash;
    expected := expected + 1;
  END LOOP;
  IF expected - 1 <> head_seq OR prev <> head_hash THEN RETURN expected; END IF;   -- rows cut off the end
  RETURN NULL;
END $$;

-- 13-month retention, run by the maintenance job as crm_owner (via crm_migrator), one business at a time.
CREATE FUNCTION crm.security_log_purge() RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  n integer;
  keep_from bigint;
  keep_prev bytea;
BEGIN
  SELECT min(seq) INTO keep_from FROM crm.security_log
    WHERE tenant_id = crm.current_tenant() AND at >= now() - interval '13 months';
  IF keep_from IS NULL THEN RETURN 0; END IF;
  SELECT prev_hash INTO keep_prev FROM crm.security_log WHERE tenant_id = crm.current_tenant() AND seq = keep_from;
  PERFORM set_config('crm.retention_purge', 'on', true);
  DELETE FROM crm.security_log WHERE tenant_id = crm.current_tenant() AND seq < keep_from;
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE crm.security_log_head SET oldest_kept_seq = keep_from, oldest_prev_hash = keep_prev
    WHERE tenant_id = crm.current_tenant();
  PERFORM set_config('crm.retention_purge', 'off', true);
  RETURN n;
END $$;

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
  listed    integer NOT NULL DEFAULT 0,
  alerted   boolean NOT NULL DEFAULT false,
  PRIMARY KEY (tenant_id, user_id, hour),
  FOREIGN KEY (tenant_id, user_id) REFERENCES crm.memberships (tenant_id, user_id)
);

-- Per-person threshold = min(ceiling, max(floor, 3 x p95 of the last 28 days)), recomputed nightly.
CREATE TABLE crm.user_access_baseline (
  tenant_id     uuid NOT NULL,
  user_id       uuid NOT NULL,
  p95_opened    integer NOT NULL DEFAULT 0,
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
                 'qbo_emailed', 'qbo_needs_reconnect', 'two_step_disabled_by_failures')),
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
  -- Phase 5: from QuickBooks (open invoice balances, per currency summed on the server)
  balance_owed_minor     bigint,
  balance_currency       char(3),
  balance_synced_at      timestamptz,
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
  repeat            text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'weekly', 'monthly')),
  repeat_day        smallint CHECK (repeat_day BETWEEN 1 AND 31),   -- monthly: the day first chosen (31 -> month end)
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
  CHECK (repeat = 'none' OR series_id IS NOT NULL)
);
CREATE INDEX tasks_open_idx ON crm.tasks (tenant_id, assigned_to, due_on) WHERE status = 'open' AND deleted_at IS NULL;
CREATE INDEX tasks_customer_idx ON crm.tasks (tenant_id, customer_id) WHERE customer_id IS NOT NULL;
CREATE UNIQUE INDEX tasks_one_open_per_series ON crm.tasks (tenant_id, series_id)
  WHERE status = 'open' AND series_id IS NOT NULL AND deleted_at IS NULL;   -- a double tap on Done adds one repeat
CREATE TRIGGER tasks_touch BEFORE UPDATE ON crm.tasks FOR EACH ROW EXECUTE FUNCTION crm.touch_updated_at();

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

-- Month-end retention figures for the trend chart (spec §4).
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
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  sent_at         timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES crm.qbo_connections (tenant_id)
);
CREATE UNIQUE INDEX qbo_outbox_one_pending ON crm.qbo_outbox (tenant_id, kind, crm_id)
  WHERE status IN ('waiting_approval', 'queued', 'in_progress', 'failed');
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
  to_email_enc    text NOT NULL,
  kind            text NOT NULL CHECK (kind IN ('verify_email', 'password_reset', 'security_notice', 'daily_reminder',
                    'owner_alert', 'welcome', 'qbo_notice')),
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
  UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX email_outbox_dedupe ON crm.email_outbox (tenant_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX email_outbox_due_idx ON crm.email_outbox (status, next_attempt_at) WHERE status = 'queued';

-- Duplicate check across the whole business for people who cannot see every customer (sales reps).
-- Returns only yes/no, never the record. Runs as crm_owner, which gets the business policy but not the scope policy.
CREATE FUNCTION crm.customer_exists_in_business(p_phone_digits text, p_email_norm text) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM crm.customers c
    WHERE c.tenant_id = crm.current_tenant() AND c.deleted_at IS NULL
      AND ((p_phone_digits IS NOT NULL AND (c.phone_digits = p_phone_digits OR c.whatsapp_digits = p_phone_digits))
        OR (p_email_norm IS NOT NULL AND c.email_norm = p_email_norm)))
$$;

-- Next per-business number (S-000123). Row lock keeps numbers unique and in order.
CREATE FUNCTION crm.next_sale_number() RETURNS text LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v bigint;
BEGIN
  INSERT INTO crm.tenant_counters (tenant_id, name, value) VALUES (crm.current_tenant(), 'sale_number', 1)
  ON CONFLICT (tenant_id, name) DO UPDATE SET value = crm.tenant_counters.value + 1
  RETURNING value INTO v;
  RETURN 'S-' || lpad(v::text, 6, '0');
END $$;

-- =====================================================================================================================
-- PART 12. Row-level security
-- =====================================================================================================================
-- 12a. Standard business policy on every table with tenant_id, except the ones with their own policy sets below.
DO $rls$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'crm' AND c.relkind = 'r'
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)
      AND c.relname NOT IN ('tenant_registry', 'security_log', 'qbo_realm_directory')
    ORDER BY c.relname
  LOOP
    EXECUTE format('ALTER TABLE crm.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE crm.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON crm.%I USING (tenant_id = crm.current_tenant()) '
                   'WITH CHECK (tenant_id = crm.current_tenant())', t);
  END LOOP;
END
$rls$;

-- 12b. Businesses: own row only; plus the branded sign-in page lookup by its unguessable link (SELECT only).
ALTER TABLE crm.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_self ON crm.tenants USING (id = crm.current_tenant()) WITH CHECK (id = crm.current_tenant());
CREATE POLICY signin_link_lookup ON crm.tenants FOR SELECT
  USING (signin_link = NULLIF(current_setting('app.signin_link', true), ''));

-- 12c. Sign-in before the business is known: exactly one users row (by email) or one token row (by hash).
CREATE POLICY login_lookup ON crm.users FOR SELECT
  USING (email_norm = NULLIF(current_setting('app.login_email', true), ''));
CREATE POLICY token_lookup ON crm.sessions FOR SELECT USING (token_hash = crm.current_token_hash());
CREATE POLICY token_lookup ON crm.pending_signins FOR SELECT USING (token_hash = crm.current_token_hash());
CREATE POLICY token_lookup ON crm.trusted_devices FOR SELECT USING (token_hash = crm.current_token_hash());
CREATE POLICY token_lookup ON crm.password_reset_tokens FOR SELECT USING (token_hash = crm.current_token_hash());
CREATE POLICY token_lookup ON crm.email_tokens FOR SELECT USING (token_hash = crm.current_token_hash());

-- 12d. Security log: read and append only. No UPDATE or DELETE policy, so those match no rows even for the owner role.
ALTER TABLE crm.security_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.security_log FORCE ROW LEVEL SECURITY;
CREATE POLICY log_read ON crm.security_log FOR SELECT USING (tenant_id = crm.current_tenant());
CREATE POLICY log_append ON crm.security_log FOR INSERT WITH CHECK (tenant_id = crm.current_tenant());
-- The 13-month purge (crm_owner only, see security_log_purge) needs a delete policy for that role alone.
CREATE POLICY log_retention ON crm.security_log FOR DELETE TO crm_owner
  USING (tenant_id = crm.current_tenant() AND at < now() - interval '13 months');

-- 12e. Realm directory: global lookup (HMAC -> business id), but each business writes only its own row.
ALTER TABLE crm.qbo_realm_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.qbo_realm_directory FORCE ROW LEVEL SECURITY;
CREATE POLICY realm_lookup ON crm.qbo_realm_directory FOR SELECT USING (true);
CREATE POLICY realm_insert ON crm.qbo_realm_directory FOR INSERT WITH CHECK (tenant_id = crm.current_tenant());
CREATE POLICY realm_delete ON crm.qbo_realm_directory FOR DELETE USING (tenant_id = crm.current_tenant());

-- 12f. Access scope (third lock, PERMISSIONS.md §3): RESTRICTIVE, so it narrows the business policy.
--      Applies to crm_app, crm_jobs and crm_ai_reader (members of crm_scoped), not to crm_owner.
--      Children follow their parent: EXISTS on the parent is itself filtered by the parent's policies.
CREATE POLICY scope ON crm.customers AS RESTRICTIVE TO crm_scoped
  USING (crm.in_scope(owner_user_id)) WITH CHECK (crm.in_scope(owner_user_id));
CREATE POLICY scope ON crm.leads AS RESTRICTIVE TO crm_scoped
  USING (crm.in_scope(owner_user_id)) WITH CHECK (crm.in_scope(owner_user_id));
CREATE POLICY scope ON crm.deals AS RESTRICTIVE TO crm_scoped
  USING (crm.in_scope(owner_user_id)
         OR EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = deals.tenant_id AND c.id = deals.customer_id))
  WITH CHECK (crm.in_scope(owner_user_id)
         OR EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = deals.tenant_id AND c.id = deals.customer_id));
CREATE POLICY scope ON crm.contacts AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = contacts.tenant_id AND c.id = contacts.customer_id));
CREATE POLICY scope ON crm.customer_tags AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = customer_tags.tenant_id AND c.id = customer_tags.customer_id));
CREATE POLICY scope ON crm.customer_products AS RESTRICTIVE TO crm_scoped
  USING (EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = customer_products.tenant_id AND c.id = customer_products.customer_id));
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
  USING (crm.in_scope(assigned_to)
      OR (customer_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = tasks.tenant_id AND c.id = tasks.customer_id))
      OR (lead_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.leads l WHERE l.tenant_id = tasks.tenant_id AND l.id = tasks.lead_id))
      OR (deal_id IS NOT NULL AND EXISTS (SELECT 1 FROM crm.deals d WHERE d.tenant_id = tasks.tenant_id AND d.id = tasks.deal_id)));
CREATE POLICY scope ON crm.qbo_documents AS RESTRICTIVE TO crm_scoped
  USING ((customer_id IS NULL AND crm.in_scope(NULL))
      OR EXISTS (SELECT 1 FROM crm.customers c WHERE c.tenant_id = qbo_documents.tenant_id AND c.id = qbo_documents.customer_id));

-- =====================================================================================================================
-- PART 13. Grants. Nothing is granted to PUBLIC. No TRUNCATE or REFERENCES for app roles (not subject to RLS).
-- =====================================================================================================================
REVOKE ALL ON ALL TABLES IN SCHEMA crm FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA crm FROM PUBLIC;

-- 13a. App group: read and write business tables.
DO $grants$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'crm' AND c.relkind = 'r'
      AND c.relname NOT IN ('schema_migrations', 'tenant_registry', 'security_log', 'security_log_head',
                            'security_log_anchors', 'platform_log', 'tenants', 'users', 'qbo_realm_directory')
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON crm.%I TO crm_rw', t);
  END LOOP;
END
$grants$;
GRANT SELECT, INSERT, UPDATE ON crm.tenants, crm.users TO crm_rw;          -- never deleted by the app
GRANT SELECT, INSERT ON crm.security_log TO crm_rw;                         -- append-only
GRANT SELECT ON crm.security_log_anchors TO crm_rw;
GRANT INSERT ON crm.security_log_anchors TO crm_jobs;
GRANT INSERT ON crm.platform_log TO crm_rw;
GRANT SELECT, INSERT, DELETE ON crm.qbo_realm_directory TO crm_rw;
GRANT SELECT ON crm.tenant_registry TO crm_jobs;                            -- jobs only, not web requests
GRANT USAGE ON ALL SEQUENCES IN SCHEMA crm TO crm_rw;

GRANT EXECUTE ON FUNCTION crm.current_tenant(), crm.current_user_id(), crm.current_token_hash(), crm.in_scope(uuid),
  crm.security_log_verify(), crm.security_log_canonical(crm.security_log), crm.customer_exists_in_business(text, text),
  crm.next_sale_number(), crm.touch_updated_at()
  TO crm_rw;
GRANT EXECUTE ON FUNCTION crm.current_tenant(), crm.current_user_id(), crm.in_scope(uuid) TO crm_ai_reader;

-- 13b. Assistant reader: SELECT on allow-listed columns only. No users, sessions, two-step, recovery codes,
--      QuickBooks connection, security log, email, files or assistant tables (AI-ASSISTANT.md §6.1).
GRANT SELECT (id, name, country, currency, time_zone, locale) ON crm.tenants TO crm_ai_reader;
GRANT SELECT (tenant_id, user_id, full_name, job_title, access_level, team_id, status) ON crm.memberships TO crm_ai_reader;
GRANT SELECT (tenant_id, id, name, manager_user_id) ON crm.teams TO crm_ai_reader;
GRANT SELECT (tenant_id, user_id, month, amount_minor) ON crm.targets TO crm_ai_reader;
GRANT SELECT (tenant_id, id, name, customer_type_id, phone, phone_digits, whatsapp, whatsapp_digits, email, email_norm,
              address_line1, address_line2, city, region, postal_code, country, notes, owner_user_id, order_count,
              first_order_on, last_order_on, usual_gap_days, usual_gap_override_days, next_order_due_on,
              retention_status, retention_excluded, balance_owed_minor, balance_currency, created_at, deleted_at)
  ON crm.customers TO crm_ai_reader;
GRANT SELECT ON crm.customer_types, crm.tags, crm.customer_tags, crm.products, crm.customer_products, crm.contacts,
  crm.lead_sources, crm.leads, crm.pipelines, crm.pipeline_stages, crm.outcome_reasons, crm.deals, crm.deal_lines,
  crm.deal_stage_history, crm.activities, crm.tasks, crm.sales, crm.sale_lines, crm.retention_snapshots,
  crm.qbo_documents
  TO crm_ai_reader;

-- 13c. Backups: read everything (BYPASSRLS role, SELECT only).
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

-- =====================================================================================================================
-- PART 14. Checks used by the test suite (test/rls/coverage.test.js runs these; each must return zero rows)
-- =====================================================================================================================
-- (a) Every table with tenant_id has RLS enabled AND forced AND at least one policy:
--   SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
--   WHERE n.nspname = 'crm' AND c.relkind = 'r'
--     AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id')
--     AND c.relname <> 'tenant_registry'
--     AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity
--          OR NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'crm' AND p.tablename = c.relname));
-- (b) Every foreign key between crm tables that carry tenant_id includes tenant_id (no single-column FKs):
--   SELECT conrelid::regclass, conname FROM pg_constraint
--   WHERE contype = 'f' AND connamespace = 'crm'::regnamespace
--     AND confrelid <> 'crm.tenants'::regclass AND conrelid <> 'crm.tenants'::regclass
--     AND NOT EXISTS (SELECT 1 FROM unnest(conkey) k JOIN pg_attribute a ON a.attrelid = conrelid AND a.attnum = k
--                     WHERE a.attname = 'tenant_id');
-- (c) App roles are safe (the server also checks this at boot and refuses to start):
--   SELECT rolname FROM pg_roles WHERE rolname IN ('crm_app', 'crm_jobs') AND (rolsuper OR rolbypassrls);
--   SELECT tablename FROM pg_tables WHERE schemaname = 'crm' AND tableowner IN ('crm_app', 'crm_jobs');
-- (d) No app role holds TRUNCATE, REFERENCES or TRIGGER on any crm table:
--   SELECT table_name, privilege_type, grantee FROM information_schema.role_table_grants
--   WHERE table_schema = 'crm' AND grantee IN ('crm_app', 'crm_jobs', 'crm_rw', 'crm_ai_reader')
--     AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER');
-- =====================================================================================================================
