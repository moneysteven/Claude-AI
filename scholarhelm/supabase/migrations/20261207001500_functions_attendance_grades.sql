-- ScholarHelm JA - migration 1500: server functions for the class
-- register, attendance corrections and summaries, absence notes,
-- assessments and marks. Every change keeps the old value in the
-- audit log; offline re-sends and stale edits never overwrite.

-- Notify the alert-receiving parents of one child.
create or replace function private.notify_guardians(p_student uuid, p_kind text, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select g.school_id, g.guardian_user_id, p_kind, left(p_title, 120), left(p_body, 500), p_link
    from public.guardian_links g
   where g.student_id = p_student and g.deleted_at is null and g.receives_alerts
$$;

-- ---------------------------------------------------------------
-- Class register: the teacher sends only the absent, late and
-- excused students; everyone else enrolled in the class is present.
-- p_exceptions: [{"student_id": "...", "status": "absent|late|excused",
--                 "minutes_late": 10, "reason": "..."}]
-- ---------------------------------------------------------------
create or replace function public.submit_register(
  p_class_id uuid, p_date date, p_exceptions jsonb default '[]'::jsonb,
  p_session public.register_session default 'day',
  p_expected_version int default null, p_client_event_id uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_school uuid; v_is_admin boolean; v_reg public.attendance_registers; v_today date := private.today_jm();
  v_ex jsonb; v_status public.attendance_status; v_min int; v_reason text;
  v_changed int := 0; v_old public.attendance_status; v_student uuid; v_name text;
begin
  select school_id into v_school from public.classes where id = p_class_id and deleted_at is null;
  v_is_admin := v_school is not null and rls.is_admin(v_school);
  if v_school is null or not (rls.teaches_class(p_class_id) or v_is_admin) then
    perform private.fail('not_allowed');
  end if;
  if p_date is null or p_date > v_today then perform private.fail('invalid_input', 'The register cannot be for a future date.'); end if;
  if not v_is_admin and p_date < v_today - 7 then
    perform private.fail('not_allowed', 'Registers older than 7 days can only be changed by the school office.');
  end if;
  if jsonb_typeof(p_exceptions) <> 'array' or jsonb_array_length(p_exceptions) > 200 then
    perform private.fail('invalid_input', 'The list of students is not valid.');
  end if;

  -- Validate every exception before writing anything.
  for v_ex in select * from jsonb_array_elements(p_exceptions) loop
    begin
      v_student := (v_ex ->> 'student_id')::uuid;
      v_status := (v_ex ->> 'status')::public.attendance_status;
    exception when others then
      perform private.fail('invalid_input', 'Each student needs a valid id and status.');
    end;
    if v_status = 'present' then perform private.fail('invalid_input', 'Send only absent, late or excused students.'); end if;
    if not exists (select 1 from public.students s where s.id = v_student and s.class_id = p_class_id
                     and s.deleted_at is null and s.status = 'enrolled') then
      perform private.fail('not_allowed', 'A student in the list is not in this class.');
    end if;
    v_min := nullif(v_ex ->> 'minutes_late', '')::int;
    if v_min is not null and (v_status <> 'late' or v_min not between 1 and 600) then
      perform private.fail('invalid_input', 'Minutes late must be 1 to 600, and only for late students.');
    end if;
    if char_length(coalesce(v_ex ->> 'reason', '')) > 300 then
      perform private.fail('invalid_input', 'A reason is too long (300 characters at most).');
    end if;
  end loop;
  if (select count(distinct x ->> 'student_id') from jsonb_array_elements(p_exceptions) x) <> jsonb_array_length(p_exceptions) then
    perform private.fail('invalid_input', 'A student appears twice in the list.');
  end if;

  select * into v_reg from public.attendance_registers
   where class_id = p_class_id and register_date = p_date and session = p_session for update;

  if found then
    -- Same offline send again: nothing to do.
    if p_client_event_id is not null and v_reg.last_client_event_id = p_client_event_id then
      return jsonb_build_object('register_id', v_reg.id, 'version', v_reg.version, 'duplicate', true, 'changed', 0);
    end if;
    if p_expected_version is null or p_expected_version <> v_reg.version then
      perform private.fail('conflict', format('Someone else saved this register (version %s). Reload to see their changes.', v_reg.version));
    end if;
    if not v_is_admin and p_date <> v_today then
      perform private.fail('not_allowed', 'Use "Correct a mark" to change an earlier day.');
    end if;
    update public.attendance_registers
       set taken_by = v_uid, taken_at = now(), last_client_event_id = p_client_event_id
     where id = v_reg.id returning * into v_reg;
  else
    if p_expected_version is not null then
      perform private.fail('conflict', 'This register no longer exists. Reload.');
    end if;
    insert into public.attendance_registers (school_id, class_id, register_date, session, taken_by, last_client_event_id)
    values (v_school, p_class_id, p_date, p_session, v_uid, p_client_event_id)
    returning * into v_reg;
  end if;

  -- Write one mark per enrolled student; only changed rows are updated.
  for v_student, v_name in
    select s.id, s.first_name from public.students s
     where s.class_id = p_class_id and s.deleted_at is null and s.status = 'enrolled'
  loop
    select x into v_ex from jsonb_array_elements(p_exceptions) x where (x ->> 'student_id')::uuid = v_student;
    v_status := coalesce((v_ex ->> 'status')::public.attendance_status, 'present');
    v_min := case when v_status = 'late' then nullif(v_ex ->> 'minutes_late', '')::int end;
    v_reason := nullif(btrim(coalesce(v_ex ->> 'reason', '')), '');
    v_ex := null;

    select status into v_old from public.attendance_marks where register_id = v_reg.id and student_id = v_student;
    if not found then
      insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, reason, updated_by)
      values (v_school, v_reg.id, v_student, v_status, v_min, v_reason, v_uid);
      v_old := null;
      v_changed := v_changed + 1;
    else
      update public.attendance_marks
         set status = v_status, minutes_late = v_min, reason = v_reason, updated_by = v_uid
       where register_id = v_reg.id and student_id = v_student
         and (status, minutes_late, reason) is distinct from (v_status, v_min, v_reason);
      if found then v_changed := v_changed + 1; end if;
    end if;

    if v_status in ('absent', 'late') and v_old is distinct from v_status then
      perform private.notify_guardians(v_student, 'attendance_' || v_status::text,
        v_name || case when v_status = 'absent' then ' was marked absent' else ' arrived late' end,
        'Register for ' || to_char(p_date, 'Dy DD Mon') || '. Contact the school if this is wrong.',
        '/attendance');
    end if;
  end loop;

  return jsonb_build_object('register_id', v_reg.id, 'version', v_reg.version, 'duplicate', false, 'changed', v_changed);
end;
$$;

-- Change one mark with a reason. Teachers: the same day only.
create or replace function public.correct_attendance(
  p_mark_id uuid, p_status public.attendance_status, p_reason text,
  p_expected_version int, p_minutes_late int default null)
returns int language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_mark public.attendance_marks; v_reg public.attendance_registers; v_is_admin boolean;
begin
  select * into v_mark from public.attendance_marks where id = p_mark_id for update;
  if not found then perform private.fail('not_allowed'); end if;
  select * into v_reg from public.attendance_registers where id = v_mark.register_id;
  v_is_admin := rls.is_admin(v_mark.school_id);
  if not (v_is_admin or (rls.teaches_class(v_reg.class_id) and v_reg.register_date = private.today_jm())) then
    perform private.fail('not_allowed');
  end if;
  if v_mark.version <> p_expected_version then perform private.fail('conflict', 'This mark was changed by someone else. Reload.'); end if;
  if p_minutes_late is not null and (p_status <> 'late' or p_minutes_late not between 1 and 600) then
    perform private.fail('invalid_input', 'Minutes late must be 1 to 600, and only for late students.');
  end if;
  perform set_config('app.change_reason', private.clean_text(p_reason, 'Reason', 3, 300), true);
  update public.attendance_marks
     set status = p_status, minutes_late = case when p_status = 'late' then p_minutes_late end, updated_by = v_uid
   where id = p_mark_id
   returning version into v_mark.version;
  perform set_config('app.change_reason', '', true);
  return v_mark.version;
end;
$$;

-- Counts and percentages for one child over a period.
create or replace function public.attendance_summary(p_student_id uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_school uuid; v_total int; v_present int; v_late int; v_absent int; v_excused int; v_threshold numeric; v_pct numeric;
begin
  perform private.require_signed_in();
  if not rls.can_read_student(p_student_id) then perform private.fail('not_allowed'); end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    perform private.fail('invalid_input', 'Choose a period of up to about one school year.');
  end if;
  v_school := rls.school_of_student(p_student_id);
  select count(*), count(*) filter (where m.status = 'present'), count(*) filter (where m.status = 'late'),
         count(*) filter (where m.status = 'absent'), count(*) filter (where m.status = 'excused')
    into v_total, v_present, v_late, v_absent, v_excused
    from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
   where m.student_id = p_student_id and r.register_date between p_from and p_to;
  select attendance_alert_percent into v_threshold from public.school_settings where school_id = v_school;
  -- Present and late both count as attending; excused days are left out of the total.
  v_pct := case when v_total - v_excused > 0
                then round(100.0 * (v_present + v_late) / (v_total - v_excused), 1) end;
  return jsonb_build_object(
    'sessions', v_total, 'present', v_present, 'late', v_late, 'absent', v_absent, 'excused', v_excused,
    'attendance_percent', v_pct,
    'alert_percent', v_threshold,
    'at_risk', case when v_threshold is null or v_pct is null then null else v_pct < v_threshold end);
end;
$$;

-- ---------------------------------------------------------------
-- Absence notes: parent sends, class teacher or admin decides.
-- ---------------------------------------------------------------
create or replace function public.submit_absence_note(
  p_student_id uuid, p_from date, p_to date, p_reason text, p_photo_path text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid;
begin
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('absence_note', v_uid::text, 10, interval '1 day');
  v_school := rls.school_of_student(p_student_id);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 60 then
    perform private.fail('invalid_input', 'Choose the days the child was away (up to 60 days).');
  end if;
  if p_photo_path is not null and (p_photo_path !~ '^[0-9a-f-]{36}/absence-notes/[0-9a-f-]{36}\.(jpg|png|webp)$'
                                   or split_part(p_photo_path, '/', 1)::uuid <> v_school) then
    perform private.fail('invalid_input', 'The photo could not be attached. Upload it again.');
  end if;
  insert into public.absence_notes (school_id, student_id, submitted_by, from_date, to_date, reason, photo_path)
  values (v_school, p_student_id, v_uid, p_from, p_to, private.clean_text(p_reason, 'Reason', 3, 1000), p_photo_path)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.review_absence_note(p_note_id uuid, p_approve boolean, p_comment text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_note public.absence_notes;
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
  if p_approve then
    perform set_config('app.change_reason', 'Absence note approved', true);
    update public.attendance_marks m set status = 'excused', minutes_late = null, updated_by = v_uid
      from public.attendance_registers r
     where r.id = m.register_id and m.student_id = v_note.student_id and m.status = 'absent'
       and r.register_date between v_note.from_date and v_note.to_date;
    perform set_config('app.change_reason', '', true);
  end if;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_note.school_id, v_note.submitted_by, 'absence_note_reviewed',
          case when p_approve then 'Absence note approved' else 'Absence note not approved' end,
          coalesce(p_comment, 'Open the app for details.'), '/attendance');
end;
$$;

-- ---------------------------------------------------------------
-- Assessments and marks
-- ---------------------------------------------------------------
create or replace function public.create_assessment(
  p_class_subject_id uuid, p_term_id uuid, p_title text, p_kind public.assessment_kind,
  p_max_score numeric, p_weight_percent numeric default null, p_due_on date default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid;
begin
  select school_id into v_school from public.class_subjects where id = p_class_subject_id;
  if v_school is null or not (rls.teaches_subject(p_class_subject_id) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  if not exists (select 1 from public.terms t where t.id = p_term_id and t.school_id = v_school) then
    perform private.fail('invalid_input', 'Choose a term of this school.');
  end if;
  if p_max_score is null or p_max_score <= 0 or p_max_score > 1000 then
    perform private.fail('invalid_input', 'The highest possible score must be between 1 and 1000.');
  end if;
  if p_weight_percent is not null and p_weight_percent not between 0 and 100 then
    perform private.fail('invalid_input', 'Weight must be 0 to 100 percent.');
  end if;
  insert into public.assessments (school_id, class_subject_id, term_id, title, kind, max_score, weight_percent, due_on, created_by)
  values (v_school, p_class_subject_id, p_term_id, private.clean_text(p_title, 'Title', 1, 120), p_kind,
          p_max_score, p_weight_percent, p_due_on, v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

-- p_marks: [{"student_id": "...", "score": 17.5, "comment": "...",
--            "sba_status": "submitted", "expected_version": 1}]
-- Only the subject's teacher may enter marks. Rows changed by someone
-- else since the teacher loaded them are returned as conflicts.
create or replace function public.upsert_marks(p_assessment_id uuid, p_marks jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_a public.assessments; v_class uuid; v_row jsonb; v_student uuid; v_score numeric; v_sba public.sba_status;
  v_comment text; v_expected int; v_current public.marks; v_saved int := 0; v_conflicts jsonb := '[]'::jsonb;
begin
  select * into v_a from public.assessments where id = p_assessment_id and deleted_at is null;
  if not found or not rls.teaches_subject(v_a.class_subject_id) then perform private.fail('not_allowed'); end if;
  v_class := rls.class_of_class_subject(v_a.class_subject_id);
  if jsonb_typeof(p_marks) <> 'array' or jsonb_array_length(p_marks) > 200 then
    perform private.fail('invalid_input', 'The list of marks is not valid.');
  end if;

  for v_row in select * from jsonb_array_elements(p_marks) loop
    begin
      v_student := (v_row ->> 'student_id')::uuid;
      v_score := nullif(v_row ->> 'score', '')::numeric;
      v_sba := nullif(v_row ->> 'sba_status', '')::public.sba_status;
      v_expected := nullif(v_row ->> 'expected_version', '')::int;
    exception when others then
      perform private.fail('invalid_input', 'A mark in the list is not valid.');
    end;
    if not exists (select 1 from public.students s where s.id = v_student and s.class_id = v_class and s.deleted_at is null) then
      perform private.fail('not_allowed', 'A student in the list is not in this class.');
    end if;
    if v_score is not null and (v_score < 0 or v_score > v_a.max_score) then
      perform private.fail('invalid_input', format('Scores must be between 0 and %s.', v_a.max_score));
    end if;
    if v_sba is not null and v_a.kind <> 'sba' then
      perform private.fail('invalid_input', 'SBA progress is only for SBA tasks.');
    end if;
    v_comment := private.clean_text(v_row ->> 'comment', 'Comment', 0, 500);

    select * into v_current from public.marks where assessment_id = p_assessment_id and student_id = v_student for update;
    if not found then
      if v_expected is not null then
        v_conflicts := v_conflicts || jsonb_build_object('student_id', v_student, 'current_version', null);
        continue;
      end if;
      insert into public.marks (school_id, assessment_id, student_id, score, sba_status, comment, updated_by)
      values (v_a.school_id, p_assessment_id, v_student, v_score, v_sba, v_comment, v_uid);
      v_saved := v_saved + 1;
    elsif v_expected is distinct from v_current.version then
      v_conflicts := v_conflicts || jsonb_build_object('student_id', v_student, 'current_version', v_current.version,
                                                       'current_score', v_current.score);
    else
      update public.marks set score = v_score, sba_status = v_sba, comment = v_comment, updated_by = v_uid
       where id = v_current.id and (score, sba_status, comment) is distinct from (v_score, v_sba, v_comment);
      if found then v_saved := v_saved + 1; end if;
    end if;
  end loop;
  return jsonb_build_object('saved', v_saved, 'conflicts', v_conflicts);
end;
$$;

-- School office correction of a mark, with a required reason.
create or replace function public.admin_change_mark(p_mark_id uuid, p_score numeric, p_reason text, p_expected_version int)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_m public.marks; v_max numeric; v_version int;
begin
  select * into v_m from public.marks where id = p_mark_id for update;
  if not found or not rls.is_admin(v_m.school_id) then perform private.fail('not_allowed'); end if;
  select max_score into v_max from public.assessments where id = v_m.assessment_id;
  if p_score is not null and (p_score < 0 or p_score > v_max) then
    perform private.fail('invalid_input', format('Scores must be between 0 and %s.', v_max));
  end if;
  if v_m.version <> p_expected_version then perform private.fail('conflict', 'This mark was changed by someone else. Reload.'); end if;
  perform set_config('app.change_reason', private.clean_text(p_reason, 'Reason', 3, 300), true);
  update public.marks set score = p_score, updated_by = v_uid where id = p_mark_id returning version into v_version;
  perform set_config('app.change_reason', '', true);
  return v_version;
end;
$$;

grant execute on function
  public.submit_register(uuid, date, jsonb, public.register_session, int, uuid),
  public.correct_attendance(uuid, public.attendance_status, text, int, int),
  public.attendance_summary(uuid, date, date),
  public.submit_absence_note(uuid, date, date, text, text),
  public.review_absence_note(uuid, boolean, text),
  public.create_assessment(uuid, uuid, text, public.assessment_kind, numeric, numeric, date),
  public.upsert_marks(uuid, jsonb),
  public.admin_change_mark(uuid, numeric, text, int)
to authenticated;
