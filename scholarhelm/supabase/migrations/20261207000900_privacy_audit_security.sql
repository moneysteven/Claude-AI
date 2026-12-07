-- ScholarHelm JA - migration 0900: data subject requests, retention
-- rules, breach records, the append-only audit log, sign-in attempt
-- tracking (lockout) and rate-limit counters.
-- Designed to support compliance with the Data Protection Act, 2020,
-- pending attorney review.

-- A parent or guardian asks to see, correct or delete a child's data.
-- due_on is set by the server function from a deadline the attorney
-- confirms: [Owner to fill in: response deadline confirmed by attorney].
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  requested_by uuid not null references public.profiles(id),
  kind public.data_request_kind not null,
  details text not null check (char_length(details) between 3 and 2000),
  status public.data_request_status not null default 'received',
  due_on date,
  assigned_to uuid references public.profiles(id),
  outcome text check (outcome is null or char_length(outcome) <= 2000),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (school_id, student_id) references public.students(school_id, id),
  check ((status in ('completed', 'refused', 'withdrawn')) = (closed_at is not null))
);
create trigger data_requests_updated_at before update on public.data_requests
  for each row execute function private.set_updated_at();

-- How long each kind of data is kept. A nightly job (Stage 3) cleans
-- up anything older. Days are set per school; no default is invented.
create table public.retention_rules (
  school_id uuid not null references public.schools(id),
  data_kind public.retention_data_kind not null,
  keep_days integer not null check (keep_days between 1 and 36500),
  set_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  primary key (school_id, data_kind)
);

-- Breach record: detect, contain, record, notify.
-- [Owner to fill in: exact notification deadline confirmed by attorney]
create table public.breach_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id), -- null = platform-wide
  detected_at timestamptz not null,
  detected_by text not null,
  description text not null,
  data_affected text,
  people_affected_estimate integer check (people_affected_estimate >= 0),
  contained_at timestamptz,
  containment_steps text,
  commissioner_notified_at timestamptz,
  people_notified_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Audit log: append-only. Written only by triggers and server
-- functions. Nobody, not even the school admin, can change or delete
-- a row. (The database owner can still drop the table; that is why
-- backups and the off-site export matter.)
-- ---------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  school_id uuid,
  actor_user_id uuid,
  actor_role text,
  action public.audit_action not null,
  table_name text,
  row_id text,
  old_data jsonb,
  new_data jsonb,
  device text check (device is null or char_length(device) <= 200),
  ip inet,
  note text check (note is null or char_length(note) <= 500)
);
create index audit_log_school_at on public.audit_log (school_id, at desc);
create index audit_log_row on public.audit_log (table_name, row_id);

create or replace function private.audit_log_is_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only: % is not allowed', tg_op
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function private.audit_log_is_append_only();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function private.audit_log_is_append_only();

-- ---------------------------------------------------------------
-- Sign-in lockout and rate limits (used by Stage 3 functions).
-- identifier_hash is a SHA-256 of the lower-cased sign-in name, so
-- the table does not hold readable phone numbers or emails.
-- ---------------------------------------------------------------
create table public.sign_in_attempts (
  id bigint generated always as identity primary key,
  identifier_hash text not null check (identifier_hash ~ '^[0-9a-f]{64}$'),
  succeeded boolean not null,
  ip inet,
  at timestamptz not null default now()
);
create index sign_in_attempts_recent on public.sign_in_attempts (identifier_hash, at desc);

create table public.rate_limit_counters (
  bucket text not null check (bucket ~ '^[a-z_]{3,40}$'),
  subject text not null check (char_length(subject) <= 100),
  window_start timestamptz not null,
  hits integer not null default 0 check (hits >= 0),
  primary key (bucket, subject, window_start)
);
