-- ScholarHelm JA, owner decisions of Friday 1 January 2027: the school ID code, the family ID card, lost cards,
-- and School setup (uniform, booklist and exam topics kept by the school admin).
--
--   1. public.student_id_codes: every student gets a school-only ID code (ID-XXXX-XXXX-XXXX, 12 Crockford
--      symbols, never the parent code's SH-XXXX-XXXX-XX shape). It is for attendance, library, canteen and
--      gate check-in only. It can never link a parent: the parent-linking functions refuse it exactly like a
--      wrong code. Only the student and the admins of the student's school can read it; parents never.
--      Teachers and admins check a code with public.lookup_student_id_code (their own school only, rate
--      limited, logged). The admin reissues a code with public.reissue_student_id_code: the old code stops
--      working at once (it is kept only as a hash, so a check can say "this card was replaced").
--   2. public.family_id_cards(): the family's view of each child's ID card: name, grade, class, school and
--      initials. No code of any kind, and no photo (the app has no student photos).
--   3. public.id_card_reports: a parent or the student reports the card lost; the school admins get an alert
--      (public.notifications) and reissue the code from School setup.
--   4. public.revision_topics: the PEP, CSEC and CAPE topics move into the database, per school, kept by the
--      school admin. The demo school gets the sample topics (still marked "[Owner to fill in: ...]"). The
--      topic keys stay the same, so public.set_revision_check and existing ticks keep working unchanged.
--   5. public.edit_supply_item: the admin can now edit an item of the uniform and booklist, not only add and
--      remove one.
--
-- Every write goes through a checked, rate-limited function and is written to the audit log; the browser
-- cannot write any of these tables directly.

-- =====================================================================
-- 1. School ID codes
-- =====================================================================
create table public.student_id_codes (
  student_id uuid primary key references public.students(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  code text not null check (code ~ '^ID-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  version int not null default 1 check (version >= 1),
  issued_at timestamptz not null default now(),
  issued_by uuid references public.profiles(id)
);
create unique index student_id_codes_code on public.student_id_codes (code);
create index student_id_codes_school on public.student_id_codes (school_id);
create index student_id_codes_issued_by on public.student_id_codes (issued_by);
alter table public.student_id_codes enable row level security;
revoke all on public.student_id_codes from public, anon, authenticated;
grant select on public.student_id_codes to authenticated;
-- The student themselves (to show the card) and the admins of the student's school (to print a card).
-- Never a parent, and not a teacher either: a teacher checks a code with lookup_student_id_code.
create policy student_id_codes_read on public.student_id_codes for select to authenticated
  using (student_id = any ((select rls.my_self_students())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[]));

-- Logged when made, reissued or removed, without the code itself.
create or replace function private.audit_id_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_row public.student_id_codes := case when tg_op = 'DELETE' then old else new end;
begin
  perform private.audit(case tg_op when 'INSERT' then 'create' when 'DELETE' then 'delete' else 'update' end::public.audit_action,
    v_row.school_id, 'student_id_codes', v_row.student_id::text,
    case when tg_op = 'UPDATE' then jsonb_build_object('version', old.version, 'issued_at', old.issued_at) end,
    jsonb_build_object('student_id', v_row.student_id, 'version', v_row.version, 'issued_at', v_row.issued_at, 'issued_by', v_row.issued_by),
    coalesce(nullif(current_setting('app.change_reason', true), ''), 'School ID code made') || ' (the code is not logged)');
  return null;
end;
$$;
create trigger zz_audit after insert or update or delete on public.student_id_codes
  for each row execute function private.audit_id_code();

-- Codes that were replaced: only a hash, so a check can say "this card was replaced" without keeping the code.
create table private.retired_id_codes (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  student_id uuid not null,
  school_id uuid not null,
  version int not null,
  retired_at timestamptz not null default now()
);
create index retired_id_codes_student on private.retired_id_codes (student_id);
alter table private.retired_id_codes enable row level security;

-- 12 Crockford symbols (60 random bits), grouped 4-4-4 after "ID-".
create or replace function private.random_id_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare v_alpha constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
        v_b bytea := extensions.gen_random_bytes(12); v text := '';
begin
  for i in 0..11 loop v := v || substr(v_alpha, 1 + (get_byte(v_b, i) & 31), 1); end loop;
  return 'ID-' || substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 4);
end;
$$;

-- What a scanner read or a person typed, in the stored form, or null. The "ID" at the front is required
-- (so a parent code can never be read as an ID code); spaces, dashes and case do not matter; I and L are
-- read as 1 and O as 0.
create or replace function private.normalise_id_code(p_code text)
returns text language plpgsql immutable set search_path = ''
as $$
declare v text := upper(btrim(coalesce(p_code, '')));
begin
  if v !~ '^ID' then return null; end if;
  v := regexp_replace(substr(v, 3), '[^A-Z0-9]', '', 'g');
  v := translate(v, 'ILO', '110');
  if v !~ '^[0-9A-HJKMNP-TV-Z]{12}$' then return null; end if;
  return 'ID-' || substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 4);
end;
$$;

-- The parent code reader refuses anything that starts "ID" and a separator: a school ID code can never be
-- read as a parent code. (It could not match before either: an ID code has 12 symbols, a parent code 10.)
-- Otherwise unchanged from 20261228000100_qr_parent_linking.sql.
create or replace function private.normalise_link_code(p_code text)
returns text language plpgsql immutable set search_path = ''
as $$
declare v text := upper(btrim(coalesce(p_code, '')));
begin
  if v ~ '^ID[^A-Z0-9]' then return null; end if;
  if v ~ '^SH[^A-Z0-9]' then v := substr(v, 3); end if;
  v := regexp_replace(v, '[^A-Z0-9]', '', 'g');
  if char_length(v) = 12 and left(v, 2) = 'SH' then v := substr(v, 3); end if;
  v := translate(v, 'ILO', '110');
  if v !~ '^[0-9A-HJKMNP-TV-Z]{10}$' then return null; end if;
  return 'SH-' || substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 2);
end;
$$;

-- Gives a student their ID code (or returns the one they have). A clash is retried up to 20 times.
-- p_first_try is for the database tests only (private: the browser cannot call it).
create or replace function private.issue_id_code(p_student uuid, p_first_try text default null)
returns text language plpgsql volatile security definer set search_path = ''
as $$
declare v_code text; v_school uuid;
begin
  select code into v_code from public.student_id_codes where student_id = p_student;
  if v_code is not null then return v_code; end if;
  select school_id into v_school from public.students where id = p_student;
  if v_school is null then return null; end if;
  for i in 1..20 loop
    v_code := case when i = 1 and p_first_try is not null then p_first_try else private.random_id_code() end;
    begin
      insert into public.student_id_codes (student_id, school_id, code) values (p_student, v_school, v_code);
      return v_code;
    exception when unique_violation then
      select code into v_code from public.student_id_codes where student_id = p_student;
      if v_code is not null then return v_code; end if;
    end;
  end loop;
  raise exception 'Could not make a unique school ID code';
end;
$$;

create or replace function private.students_issue_id_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.issue_id_code(new.id);
  return null;
end;
$$;
create trigger students_id_code after insert on public.students
  for each row execute function private.students_issue_id_code();

select private.issue_id_code(id) from public.students;

-- The student's own ID card code.
create or replace function public.my_student_id_code()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students; v_row public.student_id_codes;
begin
  select st.* into v_st from public.students st
   where st.user_id = v_uid and st.id = any (rls.my_self_students()) limit 1;
  if v_st.id is null then perform private.fail('not_allowed'); end if;
  perform private.issue_id_code(v_st.id);
  select * into v_row from public.student_id_codes where student_id = v_st.id;
  return jsonb_build_object('student_id', v_st.id, 'code', v_row.code, 'version', v_row.version, 'issued_at', v_row.issued_at);
end;
$$;

-- A teacher or admin checks an ID code (scanned or typed) for attendance, the library, the canteen or the gate.
-- Only codes of the caller's own school are found: another school's code answers exactly like a wrong one.
-- Every check is logged (who, which student, what for), never the code itself.
create or replace function public.lookup_student_id_code(p_code text, p_purpose text default 'check')
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_norm text := private.normalise_id_code(p_code);
        v_schools uuid[] := rls.my_staff_schools(); v_row public.student_id_codes; v_st public.students;
        v_retired private.retired_id_codes; v_purpose text := coalesce(nullif(btrim(p_purpose), ''), 'check');
begin
  if cardinality(v_schools) = 0 then perform private.fail('not_allowed', 'Only school staff can check a school ID code.'); end if;
  if v_purpose not in ('check', 'attendance', 'library', 'canteen', 'gate') then
    perform private.fail('invalid_input', 'Choose attendance, library, canteen, gate or check.');
  end if;
  perform private.hit_rate_limit('id_code_lookup', v_uid::text, 300, interval '10 minutes');
  if v_norm is not null then
    select * into v_row from public.student_id_codes c where c.code = v_norm and c.school_id = any (v_schools);
  end if;
  if v_row.student_id is null then
    if v_norm is not null then
      select * into v_retired from private.retired_id_codes r
       where r.code_hash = encode(extensions.digest(v_norm, 'sha256'), 'hex') and r.school_id = any (v_schools);
    end if;
    perform private.audit('record_open', coalesce(v_retired.school_id, v_schools[1]), 'student_id_codes', v_retired.student_id::text, null,
      jsonb_build_object('found', false, 'replaced', v_retired.student_id is not null, 'purpose', v_purpose),
      'School ID code checked: not found (the code is not logged)');
    if v_retired.student_id is not null then
      return jsonb_build_object('found', false, 'reason', 'replaced', 'purpose', v_purpose,
        'message', 'This card was replaced. Ask the student for their new card or send them to the office.');
    end if;
    return jsonb_build_object('found', false, 'reason', 'no_match', 'purpose', v_purpose,
      'message', 'No student at this school has that ID code. Check the code and try again.');
  end if;
  select * into v_st from public.students st where st.id = v_row.student_id;
  perform private.audit('record_open', v_row.school_id, 'student_id_codes', v_row.student_id::text, null,
    jsonb_build_object('found', true, 'purpose', v_purpose, 'version', v_row.version),
    'School ID code checked (the code is not logged)');
  return jsonb_build_object(
    'found', true, 'purpose', v_purpose, 'student_id', v_st.id,
    'first_name', coalesce(v_st.preferred_name, v_st.first_name), 'last_name', v_st.last_name,
    'class', (select c.name from public.classes c where c.id = v_st.class_id),
    'grade', (select c.grade_level from public.classes c where c.id = v_st.class_id),
    'student_number', v_st.student_number, 'enrolled', v_st.deleted_at is null and v_st.status = 'enrolled',
    'card_version', v_row.version,
    'lost_reported', exists (select 1 from public.id_card_reports r where r.student_id = v_st.id and r.status = 'open'));
end;
$$;

-- =====================================================================
-- 3. Lost cards
-- =====================================================================
create table public.id_card_reports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  student_id uuid not null,
  reported_by uuid not null references public.profiles(id),
  reported_at timestamptz not null default now(),
  note text check (note is null or char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'reissued', 'closed')),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  check ((status = 'open') = (resolved_at is null)),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create unique index id_card_reports_one_open on public.id_card_reports (student_id) where status = 'open';
create index id_card_reports_school on public.id_card_reports (school_id, status, reported_at desc);
create index id_card_reports_school_student on public.id_card_reports (school_id, student_id);
create index id_card_reports_student on public.id_card_reports (student_id);
create index id_card_reports_reported_by on public.id_card_reports (reported_by);
create index id_card_reports_resolved_by on public.id_card_reports (resolved_by);
alter table public.id_card_reports enable row level security;
revoke all on public.id_card_reports from public, anon, authenticated;
grant select on public.id_card_reports to authenticated;
create policy id_card_reports_read on public.id_card_reports for select to authenticated
  using (student_id = any ((select rls.my_family_students())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[]));
create trigger zz_audit after insert or update or delete on public.id_card_reports
  for each row execute function private.write_audit();

-- The family's ID cards: each child the caller may see as family (their children, or themselves).
-- Name, grade, class, school and initials only. No parent code, no school ID code, no student number.
create or replace function public.family_id_cards()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_out jsonb; v_school uuid;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
           'student_id', st.id, 'first_name', coalesce(st.preferred_name, st.first_name), 'last_name', st.last_name,
           'initials', upper(left(coalesce(st.preferred_name, st.first_name), 1) || left(st.last_name, 1)),
           'grade', c.grade_level, 'class', c.name, 'school_id', sc.id, 'school', sc.name, 'short_code', sc.short_code,
           'lost_report', (select jsonb_build_object('id', r.id, 'reported_at', r.reported_at)
                             from public.id_card_reports r where r.student_id = st.id and r.status = 'open'))
           order by st.first_name, st.last_name), '[]'::jsonb), min(st.school_id::text)::uuid
    into v_out, v_school
    from public.students st
    join public.schools sc on sc.id = st.school_id and sc.deleted_at is null
    left join public.classes c on c.id = st.class_id
   where st.id = any (rls.my_family_students()) and st.deleted_at is null;
  perform private.log_list('family_id_cards', v_school, jsonb_array_length(v_out));
  return v_out;
end;
$$;

-- A parent or the student reports the card lost. The school admins are told at once. A second report while
-- one is open answers with the open one (and no second alert).
create or replace function public.report_id_card_lost(p_student uuid, p_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students; v_rep public.id_card_reports;
        v_first text; v_class text; v_who text;
begin
  if p_student is null or not (p_student = any (rls.my_family_students())) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('id_card_lost', v_uid::text, 10, interval '1 day');
  select * into v_st from public.students where id = p_student and deleted_at is null;
  if v_st.id is null then perform private.fail('not_allowed'); end if;
  select * into v_rep from public.id_card_reports where student_id = p_student and status = 'open';
  if v_rep.id is not null then
    return jsonb_build_object('report_id', v_rep.id, 'reported_at', v_rep.reported_at, 'already', true);
  end if;
  insert into public.id_card_reports (school_id, student_id, reported_by, note)
  values (v_st.school_id, v_st.id, v_uid, nullif(btrim(coalesce(p_note, '')), ''))
  returning * into v_rep;
  v_first := coalesce(v_st.preferred_name, v_st.first_name);
  select c.name into v_class from public.classes c where c.id = v_st.class_id;
  v_who := coalesce(private.person_name(v_uid), 'A family member');
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_st.school_id, m.user_id, 'id_card_lost',
         left(format('ID card reported lost: %s %s%s', v_first, v_st.last_name, coalesce(' (' || v_class || ')', '')), 120),
         left(format('%s reported the card lost. Reissue the school ID code in School setup so the old card stops working.', v_who), 500),
         '/school-setup?section=lost'
    from public.memberships m
   where m.school_id = v_st.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null;
  return jsonb_build_object('report_id', v_rep.id, 'reported_at', v_rep.reported_at, 'already', false);
end;
$$;

-- The admin's list of lost-card reports: open ones first, then the last 30 days.
create or replace function public.admin_id_card_reports(p_school uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_out jsonb;
begin
  perform private.require_signed_in();
  if p_school is null or not (p_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id, 'student_id', st.id, 'first_name', coalesce(st.preferred_name, st.first_name), 'last_name', st.last_name,
           'class', c.name, 'reported_at', r.reported_at, 'reported_by', private.person_name(r.reported_by), 'note', r.note,
           'status', r.status, 'resolved_at', r.resolved_at,
           'card_version', (select k.version from public.student_id_codes k where k.student_id = st.id))
           order by (r.status = 'open') desc, r.reported_at desc), '[]'::jsonb)
    into v_out
    from public.id_card_reports r
    join public.students st on st.id = r.student_id
    left join public.classes c on c.id = st.class_id
   where r.school_id = p_school and (r.status = 'open' or r.reported_at > now() - interval '30 days');
  perform private.log_list('admin_id_card_reports', p_school, jsonb_array_length(v_out));
  return v_out;
end;
$$;

-- The admin reissues a student's ID code: the old code stops working at once. The reason is logged.
-- Any open lost-card report for the student is closed as reissued. The student is told.
create or replace function public.reissue_student_id_code(p_student uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students; v_old public.student_id_codes;
        v_reason text; v_code text; v_done boolean := false;
begin
  select * into v_st from public.students where id = p_student and deleted_at is null;
  if v_st.id is null or not (v_st.school_id = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  v_reason := private.clean_text(p_reason, 'Reason', 3, 200);
  perform private.hit_rate_limit('id_code_reissue', v_uid::text, 60, interval '1 hour');
  perform private.issue_id_code(v_st.id);
  select * into v_old from public.student_id_codes where student_id = v_st.id for update;
  insert into private.retired_id_codes (code_hash, student_id, school_id, version)
  values (encode(extensions.digest(v_old.code, 'sha256'), 'hex'), v_st.id, v_st.school_id, v_old.version)
  on conflict (code_hash) do nothing;
  perform set_config('app.change_reason', 'School ID code reissued: ' || v_reason, true);
  for i in 1..20 loop
    v_code := private.random_id_code();
    begin
      update public.student_id_codes set code = v_code, version = v_old.version + 1, issued_at = now(), issued_by = v_uid
       where student_id = v_st.id;
      v_done := true;
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  if not v_done then raise exception 'Could not make a unique school ID code'; end if;
  perform set_config('app.change_reason', 'Lost card: the school ID code was reissued', true);
  update public.id_card_reports set status = 'reissued', resolved_at = now(), resolved_by = v_uid
   where student_id = v_st.id and status = 'open';
  perform set_config('app.change_reason', '', true);
  if v_st.user_id is not null then
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    values (v_st.school_id, v_st.user_id, 'id_card_reissued', 'Your school ID code was replaced',
            'The office gave you a new school ID code. Your old card no longer works: show the new card on your phone.', '/id-card');
  end if;
  return jsonb_build_object('student_id', v_st.id, 'code', v_code, 'version', v_old.version + 1, 'issued_at', now());
end;
$$;

-- The admin closes a report without a new code (the card was found).
create or replace function public.close_id_card_report(p_report uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  select r.school_id into v_school from public.id_card_reports r where r.id = p_report and r.status = 'open';
  if v_school is null or not (v_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('id_code_reissue', v_uid::text, 60, interval '1 hour');
  perform set_config('app.change_reason', 'Lost card found: report closed without a new code', true);
  update public.id_card_reports set status = 'closed', resolved_at = now(), resolved_by = v_uid where id = p_report;
  perform set_config('app.change_reason', '', true);
end;
$$;

-- =====================================================================
-- 4. Revision topics (PEP, CSEC, CAPE), kept by the school admin
-- =====================================================================
create table public.revision_topics (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  exam_level text not null check (exam_level in ('pep', 'csec', 'cape')),
  subject text not null check (char_length(subject) between 2 and 80),
  topic text not null check (char_length(topic) between 2 and 120),
  topic_key text not null check (topic_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(topic_key) <= 80),
  sort int not null default 0,
  is_sample boolean not null default false,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, topic_key)
);
create index revision_topics_school_level on public.revision_topics (school_id, exam_level, sort);
create index revision_topics_created_by on public.revision_topics (created_by);
alter table public.revision_topics enable row level security;
revoke all on public.revision_topics from public, anon, authenticated;
grant select on public.revision_topics to authenticated;
-- Anyone at the school reads the topics (like the uniform and booklist).
create policy revision_topics_read on public.revision_topics for select to authenticated
  using (school_id = any ((select rls.my_staff_schools())::uuid[])
         or school_id = any ((select rls.my_guardian_schools())::uuid[])
         or school_id = any ((select rls.my_schools_with(array['student']::public.member_role[]))::uuid[]));
create trigger revision_topics_updated_at before update on public.revision_topics
  for each row execute function private.set_updated_at();
create trigger zz_audit after insert or update or delete on public.revision_topics
  for each row execute function private.write_audit();

create or replace function private.slug(p text, p_max int default 30)
returns text language sql immutable set search_path = ''
as $$ select btrim(left(btrim(regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]+', '-', 'g'), '-'), p_max), '-') $$;

create or replace function public.add_revision_topic(p_school uuid, p_level text, p_subject text, p_topic text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_subject text; v_topic text; v_key text;
begin
  perform private.hit_rate_limit('revision_topics', v_uid::text, 200, interval '10 minutes');
  if p_school is null or not (p_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  if p_level is null or p_level not in ('pep', 'csec', 'cape') then perform private.fail('invalid_input', 'Choose PEP, CSEC or CAPE.'); end if;
  v_subject := private.clean_text(p_subject, 'Subject', 2, 80);
  v_topic := private.clean_text(p_topic, 'Topic', 2, 120);
  v_key := p_level || '-' || coalesce(nullif(private.slug(v_subject, 24), ''), 'subject') || '-' || coalesce(nullif(private.slug(v_topic, 40), ''), 'topic');
  if exists (select 1 from public.revision_topics t where t.school_id = p_school and t.topic_key = v_key) then
    v_key := left(v_key, 73) || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  end if;
  insert into public.revision_topics (school_id, exam_level, subject, topic, topic_key, sort, created_by)
  values (p_school, p_level, v_subject, v_topic, v_key,
          coalesce((select max(t.sort) + 1 from public.revision_topics t where t.school_id = p_school and t.exam_level = p_level), 0), v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

-- Editing keeps the topic's key, so the ticks families already made stay on it.
create or replace function public.edit_revision_topic(p_topic uuid, p_subject text, p_name text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  perform private.hit_rate_limit('revision_topics', v_uid::text, 200, interval '10 minutes');
  select t.school_id into v_school from public.revision_topics t where t.id = p_topic;
  if v_school is null or not (v_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  update public.revision_topics
     set subject = private.clean_text(p_subject, 'Subject', 2, 80), topic = private.clean_text(p_name, 'Topic', 2, 120), is_sample = false
   where id = p_topic;
end;
$$;

create or replace function public.remove_revision_topic(p_topic uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  perform private.hit_rate_limit('revision_topics', v_uid::text, 200, interval '10 minutes');
  select t.school_id into v_school from public.revision_topics t where t.id = p_topic;
  if v_school is null or not (v_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  delete from public.revision_topics where id = p_topic;
end;
$$;

-- The sample topics for a demo school (the same keys the app used before, so demo ticks still match).
-- Server-only: the browser cannot call it. Used by the demo seed and below for a demo school already loaded.
create or replace function private.seed_sample_revision_topics(p_school uuid, p_by uuid)
returns int language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  if not exists (select 1 from public.schools s where s.id = p_school and s.is_demo) then
    raise exception 'Sample revision topics are for a demo school only';
  end if;
  insert into public.revision_topics (school_id, exam_level, subject, topic, topic_key, sort, is_sample, created_by)
  select p_school, x.level, x.subject, x.topic,
         x.level || '-' || x.skey || '-' || btrim(regexp_replace(lower(x.topic), '[^a-z0-9]+', '-', 'g'), '-'),
         x.ord::int, true, p_by
    from (select v.*, row_number() over () as ord from (values
      ('pep', 'maths', 'Mathematics', 'Number and place value'), ('pep', 'maths', 'Mathematics', 'Fractions and decimals'),
      ('pep', 'maths', 'Mathematics', 'Measurement'), ('pep', 'maths', 'Mathematics', 'Geometry'), ('pep', 'maths', 'Mathematics', 'Data and graphs'),
      ('pep', 'english', 'Language Arts', 'Reading for meaning'), ('pep', 'english', 'Language Arts', 'Grammar'),
      ('pep', 'english', 'Language Arts', 'Spelling and vocabulary'), ('pep', 'english', 'Language Arts', 'Writing a story'),
      ('pep', 'science', 'Science', 'Living things'), ('pep', 'science', 'Science', 'Materials'), ('pep', 'science', 'Science', 'Energy and forces'),
      ('pep', 'social', 'Social Studies', 'Jamaica and its parishes'), ('pep', 'social', 'Social Studies', 'Our government'),
      ('pep', 'social', 'Social Studies', 'Caribbean neighbours'),
      ('csec', 'maths', 'Mathematics', 'Number theory'), ('csec', 'maths', 'Mathematics', 'Algebra'),
      ('csec', 'maths', 'Mathematics', 'Geometry and trigonometry'), ('csec', 'maths', 'Mathematics', 'Statistics'),
      ('csec', 'maths', 'Mathematics', 'Sets'), ('csec', 'maths', 'Mathematics', 'Consumer arithmetic'),
      ('csec', 'english', 'English A', 'Summary writing'), ('csec', 'english', 'English A', 'Comprehension'),
      ('csec', 'english', 'English A', 'Argumentative essay'), ('csec', 'english', 'English A', 'Short story'),
      ('csec', 'biology', 'Biology', 'Cells'), ('csec', 'biology', 'Biology', 'Nutrition'), ('csec', 'biology', 'Biology', 'Ecology'),
      ('csec', 'biology', 'Biology', 'Reproduction'),
      ('csec', 'history', 'Caribbean History', 'Indigenous peoples'), ('csec', 'history', 'Caribbean History', 'Emancipation'),
      ('csec', 'history', 'Caribbean History', 'Movements towards independence'),
      ('cape', 'pure-maths', 'Pure Mathematics', 'Functions'), ('cape', 'pure-maths', 'Pure Mathematics', 'Calculus'),
      ('cape', 'pure-maths', 'Pure Mathematics', 'Series and sequences'), ('cape', 'pure-maths', 'Pure Mathematics', 'Complex numbers'),
      ('cape', 'comm', 'Communication Studies', 'Gathering and processing information'),
      ('cape', 'comm', 'Communication Studies', 'Language and community'), ('cape', 'comm', 'Communication Studies', 'Speaking and writing'),
      ('cape', 'caribbean', 'Caribbean Studies', 'Caribbean society and culture'),
      ('cape', 'caribbean', 'Caribbean Studies', 'Issues in Caribbean development'), ('cape', 'caribbean', 'Caribbean Studies', 'Research project')
    ) v(level, skey, subject, topic)) x
  on conflict (school_id, topic_key) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- A demo school already loaded gets the sample topics now (a fresh demo load does it in the seed).
select private.seed_sample_revision_topics(s.id, (select m.user_id from public.memberships m
                                                  where m.school_id = s.id and m.role = 'school_admin' order by m.created_at limit 1))
  from public.schools s
 where s.is_demo
   and exists (select 1 from public.memberships m where m.school_id = s.id and m.role = 'school_admin');

-- =====================================================================
-- 5. Uniform and booklist: edit an item
-- =====================================================================
create or replace function public.edit_supply_item(p_item uuid, p_kind text, p_item_name text, p_detail text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  perform private.hit_rate_limit('supply_items', v_uid::text, 120, interval '10 minutes');
  select s.school_id into v_school from public.supply_items s where s.id = p_item;
  if v_school is null or not (v_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  if p_kind is null or p_kind not in ('uniform', 'book', 'stationery') then
    perform private.fail('invalid_input', 'Choose uniform, book or stationery.');
  end if;
  update public.supply_items
     set kind = p_kind, item = private.clean_text(p_item_name, 'Item', 2, 120),
         detail = nullif(btrim(coalesce(p_detail, '')), '')
   where id = p_item;
end;
$$;

-- =====================================================================
-- Privileges
-- =====================================================================
revoke all on function private.random_id_code(), private.normalise_id_code(text), private.issue_id_code(uuid, text),
  private.students_issue_id_code(), private.audit_id_code(), private.slug(text, int), private.seed_sample_revision_topics(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.my_student_id_code(), public.lookup_student_id_code(text, text), public.family_id_cards(),
  public.report_id_card_lost(uuid, text), public.admin_id_card_reports(uuid), public.reissue_student_id_code(uuid, text),
  public.close_id_card_report(uuid), public.add_revision_topic(uuid, text, text, text), public.edit_revision_topic(uuid, text, text),
  public.remove_revision_topic(uuid), public.edit_supply_item(uuid, text, text, text)
  from public, anon;
grant execute on function public.my_student_id_code(), public.lookup_student_id_code(text, text), public.family_id_cards(),
  public.report_id_card_lost(uuid, text), public.admin_id_card_reports(uuid), public.reissue_student_id_code(uuid, text),
  public.close_id_card_report(uuid), public.add_revision_topic(uuid, text, text, text), public.edit_revision_topic(uuid, text, text),
  public.remove_revision_topic(uuid), public.edit_supply_item(uuid, text, text, text)
  to authenticated;
