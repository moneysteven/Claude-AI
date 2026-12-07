-- ScholarHelm JA - migration 0600: parent-teacher messaging.
-- Safe by design: a conversation always has exactly one guardian and
-- one staff member, and is about one child. Students are never part
-- of a conversation, so no private student-adult messages can exist.
-- School hours, moderation and the report button are enforced by the
-- server functions in Stage 3.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  guardian_user_id uuid not null references public.profiles(id),
  staff_membership_id uuid not null,
  subject text not null check (char_length(subject) between 1 and 120),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references public.profiles(id),
  unique (school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  foreign key (school_id, staff_membership_id) references public.memberships(school_id, id)
);
create index conversations_guardian on public.conversations (guardian_user_id);
create index conversations_staff on public.conversations (staff_membership_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  conversation_id uuid not null,
  sender_user_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  -- Moderation hides a message; it is never deleted, so the record stays visible to the admin.
  hidden_at timestamptz,
  hidden_by uuid references public.profiles(id),
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 300),
  unique (school_id, id),
  foreign key (school_id, conversation_id) references public.conversations(school_id, id),
  check ((hidden_at is null) = (hidden_by is null))
);
create index messages_conversation on public.messages (conversation_id, created_at);

create table public.message_reports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  message_id uuid not null,
  reported_by uuid not null references public.profiles(id),
  reason text not null check (char_length(reason) between 3 and 500),
  status public.report_review not null default 'open',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (school_id, message_id) references public.messages(school_id, id),
  check ((status = 'open') = (reviewed_at is null))
);
create unique index message_reports_once on public.message_reports (message_id, reported_by);
