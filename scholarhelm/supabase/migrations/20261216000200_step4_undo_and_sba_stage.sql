-- ScholarHelm JA - step 4 (16 December 2026): undo a mistake, and add a
-- stage to an SBA that already exists.
--
--   remove_merit        the teacher who gave a merit point (or the school
--                       admin) takes it back; the family's total drops.
--   delete_study_list   the teacher of the subject (or the admin) deletes
--                       a "What to study" list posted by mistake.
--   set_sba_stage_done  unticking a stage was already possible; it is now
--                       written to the log as an undo too.
--   add_sba_stage       one more stage at the end of an existing SBA, up
--                       to 8 (decision 38).
-- Every undo is written to the append-only audit log with the note
-- "Undo: ..." (the audit trigger reads app.change_reason).

create or replace function public.remove_merit(p_merit_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_m public.merit_points; v_reason text;
begin
  select * into v_m from public.merit_points where id = p_merit_id and deleted_at is null for update;
  if not found then perform private.fail('not_found'); end if;
  -- Only the teacher who gave it (still teaching the student) or the admin.
  if not ((v_m.given_by = v_uid and rls.teaches_student(v_m.student_id)) or rls.is_admin(v_m.school_id)) then
    perform private.fail('not_allowed', 'Only the teacher who gave the points, or the school admin, can take them back.');
  end if;
  perform private.hit_rate_limit('undo', v_uid::text, 60, interval '1 hour');
  v_reason := nullif(btrim(coalesce(p_reason, '')), '');
  if v_reason is not null then v_reason := private.clean_text(v_reason, 'Reason', 1, 200); end if;
  perform set_config('app.change_reason', 'Undo: merit points taken back' || coalesce(' (' || v_reason || ')', ''), true);
  update public.merit_points set deleted_at = now() where id = p_merit_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

create or replace function public.delete_study_list(p_list_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_l public.study_lists;
begin
  select * into v_l from public.study_lists where id = p_list_id and deleted_at is null for update;
  if not found then perform private.fail('not_found'); end if;
  if not (rls.teaches_subject(v_l.class_subject_id) or rls.is_admin(v_l.school_id)) then
    perform private.fail('not_allowed');
  end if;
  perform private.hit_rate_limit('undo', v_uid::text, 60, interval '1 hour');
  perform set_config('app.change_reason', 'Undo: study list deleted', true);
  update public.study_lists set deleted_at = now() where id = p_list_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

-- Unticking a stage is an undo: the same function, with the note.
alter function public.set_sba_stage_done(uuid, uuid, boolean) set schema private;
alter function private.set_sba_stage_done(uuid, uuid, boolean) rename to set_sba_stage_done_checked;
revoke all on function private.set_sba_stage_done_checked(uuid, uuid, boolean) from public, anon, authenticated;
create or replace function public.set_sba_stage_done(p_stage_id uuid, p_student_id uuid, p_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not p_done then perform set_config('app.change_reason', 'Undo: SBA stage unticked', true); end if;
  perform private.set_sba_stage_done_checked(p_stage_id, p_student_id, p_done);
  perform set_config('app.change_reason', '', true);
end;
$$;
revoke all on function public.set_sba_stage_done(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_sba_stage_done(uuid, uuid, boolean) to authenticated;

-- One more stage at the end of an SBA (at most 8 in all). It is due on
-- or after the last stage, and the SBA's due date moves with it.
create or replace function public.add_sba_stage(p_assessment_id uuid, p_title text, p_due_on date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_a public.assessments; v_n int; v_last date; v_id uuid; v_title text;
begin
  select * into v_a from public.assessments where id = p_assessment_id and deleted_at is null and kind = 'sba' for update;
  if not found then perform private.fail('not_found'); end if;
  if not (rls.teaches_subject(v_a.class_subject_id) or rls.is_admin(v_a.school_id)) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('create_sba', v_uid::text, 30, interval '1 hour');
  v_title := private.clean_text(p_title, 'Stage name', 1, 60);
  select count(*), max(due_on) into v_n, v_last from public.sba_stages where assessment_id = p_assessment_id;
  if v_n >= 8 then perform private.fail('invalid_input', 'An SBA can have 8 stages at most.'); end if;
  if p_due_on is null or p_due_on < private.today_jm() or p_due_on > private.today_jm() + 400 then
    perform private.fail('invalid_input', 'Stage dates must be from today to about a year ahead.');
  end if;
  if v_last is not null and p_due_on < v_last then
    perform private.fail('invalid_input', 'The new stage must be due on or after the last stage.');
  end if;
  insert into public.sba_stages (school_id, assessment_id, seq, title, due_on)
  values (v_a.school_id, p_assessment_id, v_n + 1, v_title, p_due_on)
  returning id into v_id;
  update public.assessments set due_on = greatest(coalesce(due_on, p_due_on), p_due_on) where id = p_assessment_id;
  return v_id;
end;
$$;

revoke all on function public.remove_merit(uuid, text), public.delete_study_list(uuid), public.add_sba_stage(uuid, text, date) from public, anon;
grant execute on function public.remove_merit(uuid, text), public.delete_study_list(uuid), public.add_sba_stage(uuid, text, date) to authenticated;
