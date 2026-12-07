-- ScholarHelm JA - migration 0200: schools, accounts, memberships and
-- the production switch.

-- ---------------------------------------------------------------
-- Production switch and the "Before real data" gate
-- ---------------------------------------------------------------

-- One row only. live_mode starts OFF, and the app shows a
-- "Demo data - not real" banner while it is off. Only the owner can
-- turn it on, by running SQL in the Supabase dashboard; no app screen
-- or API can change it.
create table public.app_settings (
  id boolean primary key default true check (id),
  live_mode boolean not null default false,
  live_mode_changed_at timestamptz,
  live_mode_changed_by text,
  demo_banner_text text not null default 'Demo data - not real',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (true);

-- The seven items of BEFORE-REAL-DATA.md. Each must be confirmed
-- (with a name and evidence) before live_mode can be turned on.
create table public.go_live_checks (
  key text primary key,
  label text not null,
  confirmed_at timestamptz,
  confirmed_by text,
  evidence text,
  check ((confirmed_at is null) = (confirmed_by is null))
);
insert into public.go_live_checks (key, label) values
  ('attorney_documents', 'Attorney has reviewed the privacy notice, consent forms, terms and data processing agreement.'),
  ('attorney_dpa_requirements', 'Attorney has confirmed Data Protection Act requirements, including registration, the data protection officer, breach notification and where the data may be stored.'),
  ('security_review', 'Security review done and all Critical and High issues fixed.'),
  ('cross_role_tests', 'Cross-role access tests pass.'),
  ('backup_restore', 'Backups and restore tested.'),
  ('demo_logins_removed', 'Demo logins removed from production.'),
  ('pilot_agreement_consent', 'Pilot school has signed the agreement and parents have given consent.');

-- ---------------------------------------------------------------
-- Schools (tenants)
-- ---------------------------------------------------------------
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 120),
  short_code text not null unique check (short_code ~ '^[A-Z0-9]{2,8}$'),
  parish public.parish not null,
  -- [Owner to fill in: Ministry region names]. Free text until confirmed.
  region text check (region is null or char_length(region) <= 60),
  school_type public.school_type not null,
  is_demo boolean not null default false,
  timezone text not null default 'America/Jamaica',
  crest_path text,
  -- Data protection officer for this school.
  -- [Owner to fill in: data protection officer name and contact]
  dpo_name text check (dpo_name is null or char_length(dpo_name) <= 120),
  dpo_email text check (dpo_email is null or dpo_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  dpo_phone text check (dpo_phone is null or dpo_phone ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger schools_updated_at before update on public.schools
  for each row execute function private.set_updated_at();

-- Typed settings per school (safer than free JSON: every value is checked).
create table public.school_settings (
  school_id uuid primary key references public.schools(id) on delete cascade,
  -- [Owner to fill in: school or Ministry attendance threshold]. Null = no alerts.
  attendance_alert_percent numeric(5,2) check (attendance_alert_percent between 0 and 100),
  -- Parent-teacher messaging is closed until the school sets its hours.
  messaging_opens time,
  messaging_closes time,
  messaging_weekdays smallint[] not null default '{1,2,3,4,5}',
  -- School policy: may the principal read counsellor notes?
  counsellor_notes_principal_access boolean not null default false,
  -- Optional features. Paid ones stay off.
  feature_bus boolean not null default true,
  feature_canteen boolean not null default false,
  feature_sms boolean not null default false,             -- [Owner to fill in: SMS provider and monthly budget]
  feature_online_payments boolean not null default false, -- [Owner to fill in: payment provider, if any]
  -- Session timeouts in minutes. GUESS defaults; the owner can change them.
  timeout_admin_minutes integer not null default 15 check (timeout_admin_minutes between 5 and 120),
  timeout_staff_minutes integer not null default 30 check (timeout_staff_minutes between 5 and 240),
  timeout_family_minutes integer not null default 10080 check (timeout_family_minutes between 15 and 43200),
  timeout_sensitive_minutes integer not null default 5 check (timeout_sensitive_minutes between 1 and 30),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check ((messaging_opens is null) = (messaging_closes is null)),
  check (messaging_opens is null or messaging_closes > messaging_opens),
  check (messaging_weekdays <@ '{1,2,3,4,5,6,7}'::smallint[])
);
create trigger school_settings_updated_at before update on public.school_settings
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------
-- People and accounts
-- ---------------------------------------------------------------

-- One profile per sign-in account (auth.users is managed by Supabase Auth).
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name text not null check (char_length(last_name) between 1 and 60),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- A membership gives an account a role at one school. Ministry viewers
-- have no school; their reach is set in ministry_scopes.
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid references public.schools(id),
  role public.member_role not null,
  capabilities public.staff_capability[] not null default '{}',
  title text check (title is null or char_length(title) <= 60),
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  check ((role = 'ministry_viewer') = (school_id is null)),
  check (capabilities = '{}' or role in ('teacher', 'school_admin')),
  check (not ('principal' = any(capabilities)) or role = 'school_admin'),
  check (not ('vice_principal' = any(capabilities)) or role = 'school_admin')
);
create unique index memberships_one_role_per_school
  on public.memberships (user_id, coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid), role)
  where deleted_at is null;
create index memberships_school_role on public.memberships (school_id, role) where deleted_at is null;
create trigger memberships_updated_at before update on public.memberships
  for each row execute function private.set_updated_at();

-- Which schools a Ministry viewer may see in aggregate.
create table public.ministry_scopes (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid not null references public.memberships(id) on delete cascade,
  scope_level public.ministry_scope_level not null,
  region text,
  parish public.parish,
  created_at timestamptz not null default now(),
  check (
    (scope_level = 'national' and region is null and parish is null) or
    (scope_level = 'region' and region is not null and parish is null) or
    (scope_level = 'parish' and parish is not null and region is null)
  )
);

-- Steven Scale Solutions staff who create schools and Ministry accounts.
-- Being an operator gives NO access to any school's pupil data.
create table public.platform_operators (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  note text,
  added_at timestamptz not null default now()
);
