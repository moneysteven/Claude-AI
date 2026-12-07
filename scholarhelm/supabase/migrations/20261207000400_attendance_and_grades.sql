-- ScholarHelm JA - migration 0400: attendance registers, absence notes,
-- assessments, marks (with SBA progress) and term report cards.
-- Every change to a mark or attendance record is kept with its old
-- value in the audit log (triggers added in Stage 3).

-- One register per class per day (or per morning/afternoon session).
create table public.attendance_registers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  class_id uuid not null,
  register_date date not null,
  session public.register_session not null default 'day',
  taken_by uuid not null references public.profiles(id),
  taken_at timestamptz not null default now(),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (class_id, register_date, session),
  foreign key (school_id, class_id) references public.classes(school_id, id)
);
create trigger attendance_registers_updated_at before update on public.attendance_registers
  for each row execute function private.set_updated_at();
create trigger attendance_registers_version before update on public.attendance_registers
  for each row execute function private.bump_version();

-- One mark per student per register. The teacher taps only absent or
-- late students; the server fills 'present' for everyone else.
create table public.attendance_marks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  register_id uuid not null,
  student_id uuid not null,
  status public.attendance_status not null,
  minutes_late smallint check (minutes_late between 1 and 600),
  reason text check (reason is null or char_length(reason) <= 300),
  version integer not null default 1,
  updated_by uuid not null references public.profiles(id),
  updated_at timestamptz not null default now(),
  unique (register_id, student_id),
  foreign key (school_id, register_id) references public.attendance_registers(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id),
  check (minutes_late is null or status = 'late')
);
create index attendance_marks_student on public.attendance_marks (student_id);
create trigger attendance_marks_updated_at before update on public.attendance_marks
  for each row execute function private.set_updated_at();
create trigger attendance_marks_version before update on public.attendance_marks
  for each row execute function private.bump_version();

-- Absence note from a parent (text and an optional photo), approved
-- or rejected by the teacher. The photo lives in a private bucket.
create table public.absence_notes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  submitted_by uuid not null references public.profiles(id),
  from_date date not null,
  to_date date not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/absence-notes/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  status public.review_status not null default 'pending',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_comment text check (review_comment is null or char_length(review_comment) <= 500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (school_id, student_id) references public.students(school_id, id),
  check (to_date >= from_date),
  check (to_date - from_date <= 60),
  check ((status = 'pending') = (reviewed_at is null))
);
create index absence_notes_student on public.absence_notes (student_id, status);

-- An assessment for one subject in one class and term. 'sba' is a
-- school-based assessment task tracked through its stages.
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  class_subject_id uuid not null,
  term_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  kind public.assessment_kind not null,
  max_score numeric(6,2) not null check (max_score > 0),
  weight_percent numeric(5,2) check (weight_percent between 0 and 100),
  due_on date,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, class_subject_id) references public.class_subjects(school_id, id),
  foreign key (school_id, term_id) references public.terms(school_id, id)
);
create trigger assessments_updated_at before update on public.assessments
  for each row execute function private.set_updated_at();

-- A student's mark. score <= max_score is checked by the server
-- function in Stage 3 (it needs the assessment row).
create table public.marks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  assessment_id uuid not null,
  student_id uuid not null,
  score numeric(6,2) check (score >= 0),
  sba_status public.sba_status,
  comment text check (comment is null or char_length(comment) <= 500),
  version integer not null default 1,
  updated_by uuid not null references public.profiles(id),
  updated_at timestamptz not null default now(),
  unique (assessment_id, student_id),
  foreign key (school_id, assessment_id) references public.assessments(school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index marks_student on public.marks (student_id);
create trigger marks_updated_at before update on public.marks
  for each row execute function private.set_updated_at();
create trigger marks_version before update on public.marks
  for each row execute function private.bump_version();

-- Term report card. The printable PDF is generated in the browser from
-- published data and can be stored in the private reports bucket.
create table public.report_cards (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  term_id uuid not null,
  status public.report_status not null default 'draft',
  form_teacher_comment text check (form_teacher_comment is null or char_length(form_teacher_comment) <= 1000),
  principal_comment text check (principal_comment is null or char_length(principal_comment) <= 1000),
  published_at timestamptz,
  published_by uuid references public.profiles(id),
  pdf_path text,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (student_id, term_id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  foreign key (school_id, term_id) references public.terms(school_id, id),
  check ((status = 'published') = (published_at is not null))
);
create trigger report_cards_updated_at before update on public.report_cards
  for each row execute function private.set_updated_at();
create trigger report_cards_version before update on public.report_cards
  for each row execute function private.bump_version();
