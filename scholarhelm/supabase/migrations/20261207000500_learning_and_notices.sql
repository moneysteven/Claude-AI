-- ScholarHelm JA - migration 0500: timetable, homework, notices with
-- read receipts, and the school calendar.

create table public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  class_subject_id uuid not null,
  weekday smallint not null check (weekday between 1 and 5),
  starts_at time not null,
  ends_at time not null,
  room text check (room is null or char_length(room) <= 20),
  foreign key (school_id, class_subject_id) references public.class_subjects(school_id, id) on delete cascade,
  check (ends_at > starts_at)
);
create index timetable_slots_cs on public.timetable_slots (class_subject_id, weekday);

create table public.homework (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  class_subject_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  details text check (details is null or char_length(details) <= 4000),
  set_on date not null default current_date,
  due_on date not null,
  attachment_path text,
  posted_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, class_subject_id) references public.class_subjects(school_id, id),
  check (due_on >= set_on)
);
create index homework_cs_due on public.homework (class_subject_id, due_on) where deleted_at is null;
create trigger homework_updated_at before update on public.homework
  for each row execute function private.set_updated_at();

-- A student ticks homework as done. Nothing else is sent by students.
create table public.homework_completions (
  homework_id uuid not null,
  student_id uuid not null,
  school_id uuid not null,
  done_at timestamptz not null default now(),
  primary key (homework_id, student_id),
  foreign key (school_id, homework_id) references public.homework(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id)
);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 4000),
  audience public.audience not null,
  class_id uuid,
  publish_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, class_id) references public.classes(school_id, id),
  check ((audience = 'class') = (class_id is not null)),
  check (expires_at is null or expires_at > publish_at)
);
create index notices_school_publish on public.notices (school_id, publish_at desc) where deleted_at is null;
create trigger notices_updated_at before update on public.notices
  for each row execute function private.set_updated_at();

create table public.notice_reads (
  notice_id uuid not null,
  user_id uuid not null references public.profiles(id),
  school_id uuid not null,
  read_at timestamptz not null default now(),
  primary key (notice_id, user_id),
  foreign key (school_id, notice_id) references public.notices(school_id, id) on delete cascade
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  title text not null check (char_length(title) between 1 and 120),
  details text check (details is null or char_length(details) <= 2000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  audience public.audience not null default 'everyone',
  class_id uuid,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (school_id, class_id) references public.classes(school_id, id),
  check ((audience = 'class') = (class_id is not null)),
  check (ends_at >= starts_at)
);
create index calendar_events_school_start on public.calendar_events (school_id, starts_at) where deleted_at is null;
create trigger calendar_events_updated_at before update on public.calendar_events
  for each row execute function private.set_updated_at();
