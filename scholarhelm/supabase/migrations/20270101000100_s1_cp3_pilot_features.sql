-- Stage 1, Checkpoint 3 of the owner's all-in-one prompt (Friday 1 January 2027):
-- the must-have pilot features, demo data only.
--
--  1. Late notes: a parent's note can say "late" as well as "absent" (absence_notes.kind);
--     approving a late note never changes a mark to "excused".
--  3. Medical & Safety: allergies, medical notes and two emergency contacts per student.
--     Parents read their own child's card and ask for an update; only the school admin edits.
--  5. Homework feedback: a teacher marks one student's homework as graded, with a short grade
--     and feedback that the student and their parents see.
--  6. Spotlight and concern notes: a teacher logs a short positive Spotlight (parents and the
--     student see it; it feeds the parent's Home) or a concern note (staff only) from a student row.
--  7. Term Calendar & Holiday Manager: one list of the year's terms, school holidays and
--     breaks, Jamaican public holidays and exams; the school admin edits the term dates.
--  8. Fee categories: auxiliary, exam (CSEC, CAPE, PEP), uniform and booklist, other; the
--     statement carries the category and the school's name for the parent's receipt view.
--  9. PATH attendance watchlist: students under 85% this term, or close to it (85% to 89%).
--
-- The same rules as every other table: RLS on, no browser writes (every change goes through a
-- function that checks the signed-in person's role first, using auth.uid(), never a service
-- key), reads filtered by row rules, every change in the audit log, and every function that
-- returns names logs what it listed. Items 2 and 4 need no database change (permission slips
-- are already signed; the quick lock lives only on the phone).

-- =====================================================================
-- 1. Late notes
-- =====================================================================
alter table public.absence_notes
  add column kind text not null default 'absence' check (kind in ('absence', 'late'));

comment on column public.absence_notes.kind is
  'absence: the child was away (approving excuses absent marks). late: the child arrived late (one day; marks are not changed).';

create or replace function public.submit_family_note(
  p_student_id uuid, p_kind text, p_from date, p_to date, p_reason text, p_photo_path text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform private.require_signed_in();
  if p_kind is null or p_kind not in ('absence', 'late') then
    perform private.fail('invalid_input', 'Choose absent or late.');
  end if;
  if p_kind = 'late' and p_to is distinct from p_from then
    perform private.fail('invalid_input', 'A late note is for one day.');
  end if;
  -- The same checks as before (guardian, dates, photo switch, rate limit).
  v_id := public.submit_absence_note(p_student_id, p_from, p_to, p_reason, p_photo_path);
  update public.absence_notes set kind = p_kind where id = v_id;
  return v_id;
end;
$$;

create or replace function public.review_absence_note(p_note_id uuid, p_approve boolean, p_comment text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_note public.absence_notes; v_word text;
begin
  select * into v_note from public.absence_notes where id = p_note_id and deleted_at is null for update;
  if not found or not (rls.teaches_student(v_note.student_id) or rls.is_admin(v_note.school_id)) then
    perform private.fail('not_allowed');
  end if;
  if v_note.status <> 'pending' then perform private.fail('conflict', 'This note was already reviewed.'); end if;
  update public.absence_notes
     set status = case when p_approve then 'approved' else 'rejected' end::public.review_status,
         reviewed_by = v_uid, reviewed_at = now(),
         review_comment = private.clean_text(p_comment, 'Comment', 0, 500)
   where id = p_note_id;
  -- Only an absence note excuses absent marks; a late note leaves the marks as they are.
  if p_approve and v_note.kind = 'absence' then
    perform set_config('app.change_reason', 'Absence note approved', true);
    update public.attendance_marks m set status = 'excused', minutes_late = null, updated_by = v_uid
      from public.attendance_registers r
     where r.id = m.register_id and m.student_id = v_note.student_id and m.status = 'absent'
       and r.register_date between v_note.from_date and v_note.to_date;
    perform set_config('app.change_reason', '', true);
  end if;
  v_word := case when v_note.kind = 'late' then 'Late note' else 'Absence note' end;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_note.school_id, v_note.submitted_by, 'absence_note_reviewed',
          v_word || case when p_approve then ' approved' else ' not approved' end,
          coalesce(p_comment, 'Open the app for details.'), '/attendance');
end;
$$;

-- =====================================================================
-- 3. Medical & Safety
-- =====================================================================
create table public.student_safety (
  student_id uuid primary key,
  school_id uuid not null,
  allergies text check (allergies is null or char_length(allergies) <= 300),
  medical_notes text check (medical_notes is null or char_length(medical_notes) <= 600),
  contact1_name text check (contact1_name is null or char_length(contact1_name) between 2 and 80),
  contact1_relationship text check (contact1_relationship is null or char_length(contact1_relationship) <= 40),
  contact1_phone text check (contact1_phone is null or contact1_phone ~ '^\+?[0-9][0-9 ()-]{6,19}$'),
  contact2_name text check (contact2_name is null or char_length(contact2_name) between 2 and 80),
  contact2_relationship text check (contact2_relationship is null or char_length(contact2_relationship) <= 40),
  contact2_phone text check (contact2_phone is null or contact2_phone ~ '^\+?[0-9][0-9 ()-]{6,19}$'),
  updated_by uuid not null references public.profiles(id),
  updated_at timestamptz not null default now(),
  unique (school_id, student_id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  check ((contact1_name is null) = (contact1_phone is null)),
  check ((contact2_name is null) = (contact2_phone is null))
);

create table public.safety_update_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  requested_by uuid not null references public.profiles(id),
  note text not null check (char_length(note) between 3 and 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  foreign key (school_id, student_id) references public.students(school_id, id),
  check ((resolved_at is null) = (resolved_by is null))
);
create index safety_update_requests_open on public.safety_update_requests (school_id, created_at) where resolved_at is null;

-- =====================================================================
-- 6. Spotlight and concern notes
-- =====================================================================
create table public.student_notes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  student_id uuid not null,
  kind text not null check (kind in ('spotlight', 'concern')),
  body text not null check (char_length(body) between 3 and 400),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index student_notes_student on public.student_notes (student_id, created_at desc) where deleted_at is null;

-- =====================================================================
-- 5. Homework feedback
-- =====================================================================
create table public.homework_feedback (
  homework_id uuid not null,
  student_id uuid not null,
  school_id uuid not null,
  grade text check (grade is null or char_length(grade) between 1 and 12),
  feedback text check (feedback is null or char_length(feedback) between 2 and 500),
  graded_by uuid not null references public.profiles(id),
  graded_at timestamptz not null default now(),
  primary key (homework_id, student_id),
  foreign key (school_id, homework_id) references public.homework(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id),
  check (grade is not null or feedback is not null)
);

-- =====================================================================
-- 8. Fee categories
-- =====================================================================
alter table public.fee_items
  add column category text not null default 'other'
    check (category in ('auxiliary', 'exam', 'uniform_booklist', 'other'));

-- =====================================================================
-- Lock down, read rules, audit trail
-- =====================================================================
alter table public.student_safety enable row level security;
alter table public.safety_update_requests enable row level security;
alter table public.student_notes enable row level security;
alter table public.homework_feedback enable row level security;
revoke all on public.student_safety, public.safety_update_requests, public.student_notes, public.homework_feedback
  from anon, authenticated;

-- Medical & Safety: the child's own parents and the school admin. (Not teachers or other
-- parents; the owner may widen this to teachers later.)
create policy student_safety_read on public.student_safety for select to authenticated
  using (rls.is_guardian_of(student_id) or rls.is_admin(school_id));
-- A request: the parent who sent it and the school admin.
create policy safety_update_requests_read on public.safety_update_requests for select to authenticated
  using (requested_by = (select auth.uid()) or rls.is_admin(school_id));
-- Spotlights: anyone who may read the student (the student, their parents, their teachers,
-- the admin). Concern notes: staff only (the student's teachers and the admin).
create policy student_notes_read on public.student_notes for select to authenticated
  using (deleted_at is null and (
    (kind = 'spotlight' and rls.can_read_student(student_id))
    or (kind = 'concern' and (rls.teaches_student(student_id) or rls.is_admin(school_id)))));
-- Homework feedback: the student, their parents, their teachers, the admin.
create policy homework_feedback_read on public.homework_feedback for select to authenticated
  using (rls.can_read_student(student_id));

grant select on public.student_safety, public.safety_update_requests, public.student_notes, public.homework_feedback
  to authenticated;

create trigger zz_audit after insert or update or delete on public.student_safety for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.safety_update_requests for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.student_notes for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.homework_feedback for each row execute function private.write_audit();

-- =====================================================================
-- 3. Medical & Safety functions
-- =====================================================================
create or replace function private.safety_phone(p text)
returns text language plpgsql immutable set search_path = ''
as $$
declare v text := nullif(btrim(coalesce(p, '')), '');
begin
  if v is not null and v !~ '^\+?[0-9][0-9 ()-]{6,19}$' then
    perform private.fail('invalid_input', 'Enter a phone number with digits only, like 876-555-0101.');
  end if;
  return v;
end;
$$;

-- One student's card, for a parent of the child or the school admin. Logged (one record).
create or replace function public.student_safety_card(p_student uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student); v public.student_safety; v_open int;
begin
  perform private.require_signed_in();
  if v_school is null or not (rls.is_guardian_of(p_student) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  perform private.log_list('student_safety_card', v_school, 1);
  select * into v from public.student_safety where student_id = p_student;
  select count(*)::int into v_open from public.safety_update_requests r
   where r.student_id = p_student and r.resolved_at is null
     and (rls.is_admin(v_school) or r.requested_by = auth.uid());
  return jsonb_build_object(
    'student_id', p_student,
    'name', private.student_name(p_student),
    'allergies', v.allergies,
    'medical_notes', v.medical_notes,
    'contacts', (
      select coalesce(jsonb_agg(c order by c ->> 'n'), '[]'::jsonb) from (
        select jsonb_build_object('n', 1, 'name', v.contact1_name, 'relationship', v.contact1_relationship, 'phone', v.contact1_phone) as c
         where v.contact1_name is not null
        union all
        select jsonb_build_object('n', 2, 'name', v.contact2_name, 'relationship', v.contact2_relationship, 'phone', v.contact2_phone)
         where v.contact2_name is not null) q),
    'updated_at', v.updated_at,
    'open_requests', v_open,
    'can_edit', rls.is_admin(v_school));
end;
$$;

-- Only the school admin edits. Saving resolves the child's open update requests.
create or replace function public.set_student_safety(
  p_student uuid, p_allergies text, p_medical_notes text,
  p_contact1_name text, p_contact1_relationship text, p_contact1_phone text,
  p_contact2_name text default null, p_contact2_relationship text default null, p_contact2_phone text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student);
        n1 text; n2 text; ph1 text; ph2 text;
begin
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed', 'Only the school admin edits the medical and safety card.'); end if;
  perform private.hit_rate_limit('set_student_safety', v_uid::text, 120, interval '1 hour');
  n1 := private.clean_text(p_contact1_name, 'First contact''s name', 0, 80);
  n2 := private.clean_text(p_contact2_name, 'Second contact''s name', 0, 80);
  ph1 := private.safety_phone(p_contact1_phone);
  ph2 := private.safety_phone(p_contact2_phone);
  if (n1 is null) <> (ph1 is null) or (n2 is null) <> (ph2 is null) then
    perform private.fail('invalid_input', 'Each emergency contact needs a name and a phone number.');
  end if;
  insert into public.student_safety (student_id, school_id, allergies, medical_notes,
                                     contact1_name, contact1_relationship, contact1_phone,
                                     contact2_name, contact2_relationship, contact2_phone, updated_by, updated_at)
  values (p_student, v_school, private.clean_text(p_allergies, 'Allergies', 0, 300), private.clean_text(p_medical_notes, 'Medical notes', 0, 600),
          n1, private.clean_text(p_contact1_relationship, 'Relationship', 0, 40), ph1,
          n2, private.clean_text(p_contact2_relationship, 'Relationship', 0, 40), ph2, v_uid, now())
  on conflict (student_id) do update set
    allergies = excluded.allergies, medical_notes = excluded.medical_notes,
    contact1_name = excluded.contact1_name, contact1_relationship = excluded.contact1_relationship, contact1_phone = excluded.contact1_phone,
    contact2_name = excluded.contact2_name, contact2_relationship = excluded.contact2_relationship, contact2_phone = excluded.contact2_phone,
    updated_by = v_uid, updated_at = now();
  update public.safety_update_requests set resolved_at = now(), resolved_by = v_uid
   where student_id = p_student and resolved_at is null;
  perform private.notify_guardians(p_student, 'safety_card_updated',
    left('Medical and safety card updated for ' || private.student_name(p_student), 120),
    'The school office updated the card. Open the app to check it.', '/children');
end;
$$;

-- A parent asks the office to change the card. The admin gets a notification.
create or replace function public.request_safety_update(p_student uuid, p_note text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student); v_id uuid;
begin
  if v_school is null or not rls.is_guardian_of(p_student) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('request_safety_update', v_uid::text, 5, interval '1 day');
  insert into public.safety_update_requests (school_id, student_id, requested_by, note)
  values (v_school, p_student, v_uid, private.clean_text(p_note, 'What to change', 3, 500))
  returning id into v_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_school, m.user_id, 'safety_update_request',
         left('Medical and safety update asked for ' || private.student_name(p_student), 120),
         'A parent asked the office to update the medical and safety card.', '/people'
    from public.memberships m
   where m.school_id = v_school and m.role = 'school_admin' and m.active and m.deleted_at is null;
  return v_id;
end;
$$;

-- The admin's list of open requests (names, so it is logged).
create or replace function public.safety_update_requests_open(p_school uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'student_id', r.student_id, 'name', private.student_name(r.student_id),
                                                'note', r.note, 'created_at', r.created_at) order by r.created_at), '[]'::jsonb)
    into v
    from (select * from public.safety_update_requests where school_id = p_school and resolved_at is null order by created_at limit 100) r;
  perform private.log_list('safety_update_requests_open', p_school, jsonb_array_length(v));
  return v;
end;
$$;

-- =====================================================================
-- 6. Spotlight and concern notes
-- =====================================================================
create or replace function public.log_student_note(p_student uuid, p_kind text, p_body text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students; v_id uuid; v_body text;
begin
  select * into v_st from public.students where id = p_student and deleted_at is null and status = 'enrolled';
  if not found or not (rls.teaches_student(p_student) or rls.is_admin(v_st.school_id)) then
    perform private.fail('not_allowed', 'Teachers write notes for students they teach.');
  end if;
  if p_kind is null or p_kind not in ('spotlight', 'concern') then perform private.fail('invalid_input', 'Choose Spotlight or Concern.'); end if;
  perform private.hit_rate_limit('log_student_note', v_uid::text, 200, interval '1 hour');
  v_body := private.clean_text(p_body, 'The note', 3, 400);
  insert into public.student_notes (school_id, student_id, kind, body, created_by)
  values (v_st.school_id, p_student, p_kind, v_body, v_uid)
  returning id into v_id;
  if p_kind = 'spotlight' then
    perform private.notify_guardians(p_student, 'spotlight',
      left('Spotlight for ' || coalesce(v_st.preferred_name, v_st.first_name), 120), left(v_body, 500), '/today');
  end if;
  return v_id;
end;
$$;

-- =====================================================================
-- 5. Homework feedback
-- =====================================================================
create or replace function public.grade_homework(p_homework uuid, p_student uuid, p_grade text, p_feedback text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_hw public.homework; v_grade text; v_fb text;
begin
  select * into v_hw from public.homework where id = p_homework and deleted_at is null;
  if not found or not (rls.teaches_subject(v_hw.class_subject_id) or rls.is_admin(v_hw.school_id)) then
    perform private.fail('not_allowed');
  end if;
  if rls.class_of_student(p_student) is distinct from rls.class_of_class_subject(v_hw.class_subject_id) then
    perform private.fail('not_allowed', 'This student is not in the class.');
  end if;
  v_grade := private.clean_text(p_grade, 'Grade', 0, 12);
  v_fb := private.clean_text(p_feedback, 'Feedback', 0, 500);
  if v_grade is null and v_fb is null then perform private.fail('invalid_input', 'Write a grade or some feedback.'); end if;
  if v_fb is not null and char_length(v_fb) < 2 then perform private.fail('invalid_input', 'Feedback must be 2 to 500 characters.'); end if;
  perform private.hit_rate_limit('grade_homework', v_uid::text, 400, interval '1 hour');
  insert into public.homework_feedback (homework_id, student_id, school_id, grade, feedback, graded_by, graded_at)
  values (p_homework, p_student, v_hw.school_id, v_grade, v_fb, v_uid, now())
  on conflict (homework_id, student_id) do update set grade = excluded.grade, feedback = excluded.feedback,
                                                       graded_by = v_uid, graded_at = now();
end;
$$;

-- =====================================================================
-- 7. Term Calendar & Holiday Manager
-- =====================================================================
-- The year's terms, school holidays and breaks, Jamaican public holidays and exams, as one
-- list, for everyone at the school (the same calendar drives every Home screen through
-- private.ck3_no_school). No personal information.
create or replace function public.term_calendar(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_year public.academic_years;
begin
  perform private.require_signed_in();
  if p_school is null or not (rls.has_role(p_school, '{student,parent,teacher,school_admin}') or rls.guardian_at_school(p_school)) then
    perform private.fail('not_allowed');
  end if;
  select * into v_year from public.academic_years y where y.id = private.current_year(p_school);
  if v_year.id is null then
    return jsonb_build_object('year', null, 'terms', '[]'::jsonb, 'breaks', '[]'::jsonb, 'public_holidays', '[]'::jsonb,
                              'exams', '[]'::jsonb, 'can_edit', rls.is_admin(p_school));
  end if;
  return jsonb_build_object(
    'year', jsonb_build_object('label', v_year.label, 'starts_on', v_year.starts_on, 'ends_on', v_year.ends_on),
    'terms', coalesce((select jsonb_agg(jsonb_build_object('term_no', t.term_no, 'name', t.name, 'starts_on', t.starts_on, 'ends_on', t.ends_on)
                                        order by t.term_no)
                         from public.terms t where t.academic_year_id = v_year.id), '[]'::jsonb),
    'breaks', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title,
                                                            'from', (e.starts_at at time zone 'America/Jamaica')::date,
                                                            'to', (e.ends_at at time zone 'America/Jamaica')::date)
                                         order by e.starts_at)
                          from public.calendar_events e
                         where e.school_id = p_school and e.deleted_at is null and e.kind = 'holiday'
                           and rls.in_audience(e.school_id, e.audience, e.class_id)
                           and (e.ends_at at time zone 'America/Jamaica')::date >= v_year.starts_on
                           and (e.starts_at at time zone 'America/Jamaica')::date <= v_year.ends_on), '[]'::jsonb),
    'public_holidays', coalesce((select jsonb_agg(jsonb_build_object('on', h.holiday_on, 'name', h.name, 'confirmed', h.confirmed)
                                                  order by h.holiday_on)
                                   from public.public_holidays h where h.holiday_on between v_year.starts_on and v_year.ends_on), '[]'::jsonb),
    'exams', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'details', e.details,
                                                           'from', (e.starts_at at time zone 'America/Jamaica')::date,
                                                           'to', (e.ends_at at time zone 'America/Jamaica')::date)
                                        order by e.starts_at)
                         from public.calendar_events e
                        where e.school_id = p_school and e.deleted_at is null and e.kind = 'exam'
                          and rls.in_audience(e.school_id, e.audience, e.class_id)
                          and (e.ends_at at time zone 'America/Jamaica')::date >= v_year.starts_on
                          and (e.starts_at at time zone 'America/Jamaica')::date <= v_year.ends_on + 120), '[]'::jsonb),
    'can_edit', rls.is_admin(p_school));
end;
$$;

-- The school admin sets (or changes) one term of the current year. Terms may not overlap and
-- must sit inside the school year.
create or replace function public.save_term(p_school uuid, p_term_no int, p_name text, p_starts_on date, p_ends_on date)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_year public.academic_years; v_name text;
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  select * into v_year from public.academic_years y where y.id = private.current_year(p_school);
  if v_year.id is null then perform private.fail('invalid_input', 'Set up the current school year first.'); end if;
  if p_term_no is null or p_term_no not between 1 and 3 then perform private.fail('invalid_input', 'Choose term 1, 2 or 3.'); end if;
  v_name := private.clean_text(p_name, 'Term name', 1, 40);
  if p_starts_on is null or p_ends_on is null or p_ends_on <= p_starts_on then
    perform private.fail('invalid_input', 'The term must end after it starts.');
  end if;
  if p_starts_on < v_year.starts_on or p_ends_on > v_year.ends_on then
    perform private.fail('invalid_input', 'The term must be inside the school year.');
  end if;
  if exists (select 1 from public.terms t where t.academic_year_id = v_year.id and t.term_no <> p_term_no
                and daterange(t.starts_on, t.ends_on, '[]') && daterange(p_starts_on, p_ends_on, '[]')) then
    perform private.fail('invalid_input', 'Terms cannot overlap.');
  end if;
  perform private.hit_rate_limit('save_term', v_uid::text, 30, interval '1 hour');
  insert into public.terms (school_id, academic_year_id, term_no, name, starts_on, ends_on)
  values (p_school, v_year.id, p_term_no, v_name, p_starts_on, p_ends_on)
  on conflict (academic_year_id, term_no) do update set name = excluded.name, starts_on = excluded.starts_on, ends_on = excluded.ends_on;
end;
$$;

-- =====================================================================
-- 8. Fee categories and the parent's receipt
-- =====================================================================
-- public.fee_statement is the logging wrapper (round_list_watch); its body lives here.
create or replace function private.fee_statement_unlogged(p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student_id); v jsonb;
begin
  perform private.require_signed_in();
  if v_school is null or not (rls.is_guardian_of(p_student_id) or private.can_handle_fees(v_school)) then
    perform private.fail('not_allowed');
  end if;
  select jsonb_build_object(
    'student', jsonb_build_object('id', s.id, 'name', coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name,
                                  'student_number', s.student_number, 'class', c.name),
    'school', jsonb_build_object('name', sc.name, 'short_code', sc.short_code),
    'charges', coalesce((
      select jsonb_agg(jsonb_build_object('id', fc.id, 'name', fi.name, 'amount_jmd', fc.amount_jmd, 'due_on', fc.due_on,
                                          'category', fi.category)
                       order by fc.due_on nulls last, fi.name)
        from public.fee_charges fc join public.fee_items fi on fi.id = fc.fee_item_id
       where fc.student_id = s.id and fc.voided_at is null), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'amount_jmd', p.amount_jmd, 'method', p.method,
                                          'receipt_number', p.receipt_number, 'received_on', p.received_on,
                                          'recorded_at', p.recorded_at,
                                          'voided', p.voided_at is not null, 'void_reason', p.void_reason)
                       order by p.received_on desc, p.recorded_at desc)
        from public.payments p where p.student_id = s.id), '[]'::jsonb),
    'charged', coalesce((select sum(amount_jmd) from public.fee_charges where student_id = s.id and voided_at is null), 0),
    'paid', coalesce((select sum(amount_jmd) from public.payments where student_id = s.id and voided_at is null), 0)
  ) into v
  from public.students s left join public.classes c on c.id = s.class_id join public.schools sc on sc.id = s.school_id
  where s.id = p_student_id and s.deleted_at is null;
  return v || jsonb_build_object('balance', (v->>'charged')::numeric - (v->>'paid')::numeric);
end;
$$;

drop function public.create_fee_item(uuid, text, numeric, smallint, date);
create function public.create_fee_item(
  p_school uuid, p_name text, p_amount_jmd numeric, p_grade_level smallint default null, p_due_on date default null,
  p_category text default 'other')
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_year uuid; v_id uuid; v_count int;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_amount_jmd is null or p_amount_jmd <= 0 or p_amount_jmd > 1000000 then
    perform private.fail('invalid_input', 'Enter an amount between J$1 and J$1,000,000.');
  end if;
  if p_grade_level is not null and p_grade_level not between 1 and 13 then
    perform private.fail('invalid_input', 'Choose a grade from 1 to 13.');
  end if;
  if p_due_on is not null and (p_due_on < private.today_jm() - 30 or p_due_on > private.today_jm() + 400) then
    perform private.fail('invalid_input', 'Choose a due date within the next year.');
  end if;
  if p_category is null or p_category not in ('auxiliary', 'exam', 'uniform_booklist', 'other') then
    perform private.fail('invalid_input', 'Choose a kind of fee.');
  end if;
  v_year := private.current_year(p_school);
  if v_year is null then perform private.fail('invalid_input', 'Set up the current school year first.'); end if;
  perform private.hit_rate_limit('fee_item', p_school::text, 20, interval '1 hour');

  insert into public.fee_items (school_id, academic_year_id, name, amount_jmd, grade_level, due_on, category)
  values (p_school, v_year, private.clean_text(p_name, 'Name', 1, 80), round(p_amount_jmd, 2), p_grade_level, p_due_on, p_category)
  returning id into v_id;

  insert into public.fee_charges (school_id, student_id, fee_item_id, amount_jmd, due_on, created_by)
  select p_school, s.id, v_id, round(p_amount_jmd, 2), p_due_on, v_uid
    from public.students s left join public.classes c on c.id = s.class_id
   where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
     and (p_grade_level is null or c.grade_level = p_grade_level);
  get diagnostics v_count = row_count;
  return jsonb_build_object('fee_item_id', v_id, 'charged', v_count);
end;
$$;

-- =====================================================================
-- 9. PATH attendance watchlist
-- =====================================================================
-- Students whose attendance this term is under 90%: "below" under 85% (the owner's PATH line),
-- "approaching" from 85% up to 90%. Late counts as present, excused days are left out (the same
-- rule as the attendance summary). The school admin (whole school) only. Names, so logged.
create or replace function public.path_watchlist(p_school uuid, p_class uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_term public.terms; v_to date; v_rows jsonb;
begin
  perform private.require_signed_in();
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  select * into v_term from public.terms t where t.id = private.current_term(p_school);
  if v_term.id is null then
    return jsonb_build_object('term', null, 'line', 85, 'students', '[]'::jsonb, 'classes', '[]'::jsonb);
  end if;
  v_to := least(v_term.ends_on, private.today_jm());
  with pct as (
    select s.id, private.student_name(s.id) as name, c.id as class_id, c.name as class,
           count(*) filter (where m.status <> 'excused') as days,
           count(*) filter (where m.status in ('present', 'late')) as present
      from public.students s
      left join public.classes c on c.id = s.class_id
      join public.attendance_marks m on m.student_id = s.id
      join public.attendance_registers r on r.id = m.register_id and r.register_date between v_term.starts_on and v_to
     where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
       and (p_class is null or s.class_id = p_class)
     group by s.id, c.id, c.name
  ), listed as (
    select *, round(100.0 * present / nullif(days, 0), 1) as percent from pct where days > 0
  )
  select coalesce(jsonb_agg(jsonb_build_object('student_id', l.id, 'name', l.name, 'class_id', l.class_id, 'class', l.class,
                                               'percent', l.percent, 'days', l.days, 'missed', l.days - l.present,
                                               'band', case when l.percent < 85 then 'below' else 'approaching' end)
                            order by l.percent, l.name), '[]'::jsonb)
    into v_rows
    from (select * from listed where percent < 90 order by percent, name limit 300) l;
  perform private.log_list('path_watchlist', p_school, jsonb_array_length(v_rows));
  return jsonb_build_object(
    'term', jsonb_build_object('name', v_term.name, 'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on),
    'line', 85,
    'students', v_rows,
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.grade_level, c.name)
                           from public.classes c where c.school_id = p_school and c.deleted_at is null), '[]'::jsonb));
end;
$$;

-- =====================================================================
-- Who may run what
-- =====================================================================
revoke all on function private.safety_phone(text), private.fee_statement_unlogged(uuid) from public, anon, authenticated;
revoke all on function
  public.submit_family_note(uuid, text, date, date, text, text),
  public.review_absence_note(uuid, boolean, text),
  public.student_safety_card(uuid),
  public.set_student_safety(uuid, text, text, text, text, text, text, text, text),
  public.request_safety_update(uuid, text),
  public.safety_update_requests_open(uuid),
  public.log_student_note(uuid, text, text),
  public.grade_homework(uuid, uuid, text, text),
  public.term_calendar(uuid),
  public.save_term(uuid, int, text, date, date),
  public.create_fee_item(uuid, text, numeric, smallint, date, text),
  public.path_watchlist(uuid, uuid)
  from public, anon;
grant execute on function
  public.submit_family_note(uuid, text, date, date, text, text),
  public.review_absence_note(uuid, boolean, text),
  public.student_safety_card(uuid),
  public.set_student_safety(uuid, text, text, text, text, text, text, text, text),
  public.request_safety_update(uuid, text),
  public.safety_update_requests_open(uuid),
  public.log_student_note(uuid, text, text),
  public.grade_homework(uuid, uuid, text, text),
  public.term_calendar(uuid),
  public.save_term(uuid, int, text, date, date),
  public.create_fee_item(uuid, text, numeric, smallint, date, text),
  public.path_watchlist(uuid, uuid)
  to authenticated;
