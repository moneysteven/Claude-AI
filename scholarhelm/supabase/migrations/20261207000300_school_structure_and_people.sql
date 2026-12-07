-- ScholarHelm JA - migration 0300: school year, terms, classes,
-- subjects, students, guardians, invitations, privacy notices, consent.
--
-- Tenant safety: child tables reference parents through (school_id, id)
-- composite foreign keys, so the database itself refuses a row that
-- points at another school's class, student or staff member.

create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  label text not null check (label ~ '^[0-9]{4}-[0-9]{4}$'),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, label),
  check (ends_on > starts_on)
);

-- Three terms per year: September to December, January to April,
-- April to July. Dates are set per year by the school.
create table public.terms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  academic_year_id uuid not null,
  term_no smallint not null check (term_no between 1 and 3),
  name text not null check (char_length(name) <= 40),
  starts_on date not null,
  ends_on date not null,
  unique (school_id, id),
  unique (academic_year_id, term_no),
  check (ends_on > starts_on),
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id)
);

-- Grade levels 1 to 13 (primary, lower and upper secondary, sixth form).
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  academic_year_id uuid not null,
  name text not null check (char_length(name) between 1 and 20),
  grade_level smallint not null check (grade_level between 1 and 13),
  form_teacher_id uuid,
  room text check (room is null or char_length(room) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  unique (school_id, academic_year_id, name),
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id),
  foreign key (school_id, form_teacher_id) references public.memberships(school_id, id)
);
create trigger classes_updated_at before update on public.classes
  for each row execute function private.set_updated_at();

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  name text not null check (char_length(name) between 1 and 60),
  code text not null check (code ~ '^[A-Z0-9-]{2,12}$'),
  exam_track public.exam_track not null default 'school',
  unique (school_id, id),
  unique (school_id, code)
);

-- Who teaches which subject to which class. A teacher can see a class
-- only if they are its form teacher or teach one of its subjects.
create table public.class_subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  class_id uuid not null,
  subject_id uuid not null,
  teacher_id uuid,
  unique (school_id, id),
  unique (class_id, subject_id),
  foreign key (school_id, class_id) references public.classes(school_id, id),
  foreign key (school_id, subject_id) references public.subjects(school_id, id),
  foreign key (school_id, teacher_id) references public.memberships(school_id, id)
);

-- [Owner to fill in: grading scales used by the pilot school].
-- bands is a list like [{"min":80,"max":100,"label":"A"}]; nothing is
-- pre-filled, because official scales must not be invented.
create table public.grading_scales (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  name text not null check (char_length(name) <= 60),
  bands jsonb not null check (jsonb_typeof(bands) = 'array'),
  is_default boolean not null default false,
  note text,
  unique (school_id, id)
);
create unique index grading_scales_one_default on public.grading_scales (school_id) where is_default;

-- Students are created by the school (bulk CSV import), never by
-- self sign-up. Data minimisation: no home address, no health data,
-- no national ID. user_id is set only if the student gets a sign-in.
create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  student_number text not null check (student_number ~ '^[A-Z0-9-]{3,20}$'),
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name text not null check (char_length(last_name) between 1 and 60),
  preferred_name text check (preferred_name is null or char_length(preferred_name) <= 60),
  date_of_birth date check (date_of_birth is null or date_of_birth > date '1990-01-01'),
  class_id uuid,
  user_id uuid unique references public.profiles(id),
  status public.student_status not null default 'enrolled',
  enrolled_on date not null default current_date,
  left_on date,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  unique (school_id, student_number),
  foreign key (school_id, class_id) references public.classes(school_id, id),
  check (left_on is null or left_on >= enrolled_on)
);
create index students_class on public.students (class_id) where deleted_at is null;
create trigger students_updated_at before update on public.students
  for each row execute function private.set_updated_at();
create trigger students_version before update on public.students
  for each row execute function private.bump_version();

-- A parent or guardian linked to a child. Links are made only by the
-- school (verified) or by accepting a school-issued invitation.
create table public.guardian_links (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  guardian_user_id uuid not null references public.profiles(id),
  relationship public.guardian_relationship not null,
  is_primary boolean not null default false,
  receives_alerts boolean not null default true,
  emergency_contact boolean not null default false,
  verified_at timestamptz not null default now(),
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create unique index guardian_links_unique on public.guardian_links (student_id, guardian_user_id) where deleted_at is null;
create index guardian_links_guardian on public.guardian_links (guardian_user_id) where deleted_at is null;

-- School-issued invitation. Only a hash of the code is stored.
create table public.guardian_invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  relationship public.guardian_relationship not null,
  contact_email text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text check (contact_phone is null or contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  code_hash text not null,
  attempts smallint not null default 0 check (attempts between 0 and 10),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  foreign key (school_id, student_id) references public.students(school_id, id),
  check (contact_email is not null or contact_phone is not null),
  check (expires_at > created_at)
);

-- Plain-English privacy notice, versioned. school_id null = the
-- platform-wide notice from Steven Scale Solutions.
create table public.privacy_notices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id),
  version text not null check (version ~ '^[0-9]+\.[0-9]+$'),
  body_md text not null,
  attorney_reviewed boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index privacy_notices_version on public.privacy_notices
  (coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid), version);

-- Consent from a parent or guardian for a child's data, with the
-- notice version and date. Withdrawal is recorded, never deleted.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  guardian_user_id uuid not null references public.profiles(id),
  privacy_notice_id uuid not null references public.privacy_notices(id),
  purposes text[] not null check (cardinality(purposes) > 0),
  given_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  withdrawn_reason text check (withdrawn_reason is null or char_length(withdrawn_reason) <= 500),
  foreign key (school_id, student_id) references public.students(school_id, id),
  check (withdrawn_at is null or withdrawn_at >= given_at)
);
create index consents_student on public.consents (student_id);
