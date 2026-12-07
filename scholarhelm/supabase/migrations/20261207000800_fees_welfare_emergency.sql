-- ScholarHelm JA - migration 0800: fees and payments, optional canteen
-- balance, incidents and behaviour, counsellor confidential notes,
-- emergency broadcasts, in-app notifications and web push.

-- ---------------------------------------------------------------
-- Fees. No online payment yet: 'online' payments and provider_reference
-- exist so a provider can be added later.
-- [Owner to fill in: payment provider, if any]
-- ---------------------------------------------------------------
create table public.fee_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  academic_year_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  amount_jmd numeric(12,2) not null check (amount_jmd > 0),
  grade_level smallint check (grade_level between 1 and 13),
  active boolean not null default true,
  unique (school_id, id),
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id)
);

create table public.fee_charges (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  fee_item_id uuid not null,
  amount_jmd numeric(12,2) not null check (amount_jmd > 0),
  due_on date,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles(id),
  void_reason text,
  unique (fee_item_id, student_id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  foreign key (school_id, fee_item_id) references public.fee_items(school_id, id),
  check ((voided_at is null) = (void_reason is null))
);

-- Payments are never edited or deleted. A mistake is voided with a
-- reason and a new payment is recorded.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  amount_jmd numeric(12,2) not null check (amount_jmd > 0),
  method public.payment_method not null,
  receipt_number text not null check (receipt_number ~ '^[A-Z0-9-]{3,30}$'),
  received_on date not null,
  recorded_by uuid not null references public.profiles(id),
  recorded_at timestamptz not null default now(),
  provider_reference text,
  voided_at timestamptz,
  voided_by uuid references public.profiles(id),
  void_reason text check (void_reason is null or char_length(void_reason) between 3 and 300),
  unique (school_id, receipt_number),
  foreign key (school_id, student_id) references public.students(school_id, id),
  check ((voided_at is null) = (void_reason is null)),
  check (method <> 'online' or provider_reference is not null)
);
create index payments_student on public.payments (student_id);

-- Optional lunch and canteen balance (school_settings.feature_canteen,
-- off by default). Balance = sum of amounts; purchases are negative.
create table public.canteen_ledger (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  kind public.canteen_entry_kind not null,
  amount_jmd numeric(10,2) not null check (amount_jmd <> 0),
  recorded_by uuid not null references public.profiles(id),
  recorded_at timestamptz not null default now(),
  note text check (note is null or char_length(note) <= 200),
  foreign key (school_id, student_id) references public.students(school_id, id),
  check ((kind = 'purchase') = (amount_jmd < 0) or kind = 'adjustment')
);

-- ---------------------------------------------------------------
-- Student welfare
-- ---------------------------------------------------------------

-- Teacher enters, admin or behaviour lead reviews, parent sees only
-- parent_summary and only when share_with_parent is true.
create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  reported_by uuid not null references public.profiles(id),
  occurred_at timestamptz not null,
  category text not null check (char_length(category) between 2 and 40),
  description text not null check (char_length(description) between 3 and 2000),
  action_taken text check (action_taken is null or char_length(action_taken) <= 1000),
  status public.incident_status not null default 'open',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  share_with_parent boolean not null default false,
  parent_summary text check (parent_summary is null or char_length(parent_summary) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (school_id, student_id) references public.students(school_id, id),
  check (not share_with_parent or parent_summary is not null)
);
create index incidents_student on public.incidents (student_id) where deleted_at is null;
create trigger incidents_updated_at before update on public.incidents
  for each row execute function private.set_updated_at();

-- Counsellor confidential notes. The text is stored ENCRYPTED
-- (ciphertext only); the key is held in Supabase Vault and used only
-- inside server functions (Stage 3). Visible only to the counsellor
-- and, if school_settings allows, the principal. Every open is logged.
-- Never shown to parents or students and never included in exports.
create table public.counsellor_notes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  author_membership_id uuid not null,
  body_ciphertext bytea not null,
  key_version smallint not null default 1,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (school_id, student_id) references public.students(school_id, id),
  foreign key (school_id, author_membership_id) references public.memberships(school_id, id)
);
create index counsellor_notes_student on public.counsellor_notes (student_id) where deleted_at is null;

-- ---------------------------------------------------------------
-- Emergency broadcast
-- ---------------------------------------------------------------
create table public.broadcast_templates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id),  -- null = platform template
  kind public.broadcast_kind not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 1000)
);

create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  kind public.broadcast_kind not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 1000),
  to_parents boolean not null default true,
  to_staff boolean not null default true,
  to_drivers boolean not null default true,
  sent_by uuid not null references public.profiles(id),
  sent_at timestamptz not null default now(),
  unique (school_id, id),
  check (to_parents or to_staff or to_drivers)
);

create table public.broadcast_receipts (
  broadcast_id uuid not null,
  user_id uuid not null references public.profiles(id),
  school_id uuid not null,
  delivered_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (broadcast_id, user_id),
  foreign key (school_id, broadcast_id) references public.broadcasts(school_id, id) on delete cascade
);

-- ---------------------------------------------------------------
-- In-app notifications and web push (both free)
-- ---------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind ~ '^[a-z_]{3,40}$'),
  title text not null check (char_length(title) between 1 and 120),
  body text check (body is null or char_length(body) <= 500),
  link text check (link is null or link ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user on public.notifications (user_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth_secret text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
