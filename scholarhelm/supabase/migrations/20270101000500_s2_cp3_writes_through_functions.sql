-- Stage 2, Checkpoint 3 follow-up: every browser write goes through a checked function and is logged.
--
-- The store-launch tables (alert choices, uniform and booklist, ticks, revision checks, comment bank) first let the
-- browser insert, update and delete rows directly under row rules. The app's standing rule (pgTAP 20) is that the
-- browser writes no table directly and every table but the listed high-volume ones writes to the audit log. So:
--   * the browser keeps read access (the row rules stay as they are) and loses every write grant;
--   * each write is one function that makes the same check the row rule made, with a rate limit;
--   * alert choices, ticks and revision checks now write to the audit log too.

revoke insert, update, delete, truncate on public.notification_prefs, public.supply_items, public.supply_ticks,
  public.revision_checks, public.comment_bank from anon, authenticated;

create trigger zz_audit after insert or update or delete on public.notification_prefs for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.supply_ticks for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.revision_checks for each row execute function private.write_audit();

-- Alert choices: a person changes only their own.
create or replace function public.set_notification_prefs(p_attendance boolean, p_grades boolean, p_homework boolean,
  p_quiet_hours boolean, p_quiet_start time, p_quiet_end time)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  perform private.hit_rate_limit('notification_prefs', v_uid::text, 60, interval '10 minutes');
  if p_attendance is null or p_grades is null or p_homework is null or p_quiet_hours is null
     or p_quiet_start is null or p_quiet_end is null or p_quiet_start = p_quiet_end then
    perform private.fail('invalid_input', 'Choose a start and an end time that are different.');
  end if;
  insert into public.notification_prefs (user_id, attendance, grades, homework, quiet_hours, quiet_start, quiet_end)
  values (v_uid, p_attendance, p_grades, p_homework, p_quiet_hours, p_quiet_start, p_quiet_end)
  on conflict (user_id) do update set attendance = excluded.attendance, grades = excluded.grades, homework = excluded.homework,
    quiet_hours = excluded.quiet_hours, quiet_start = excluded.quiet_start, quiet_end = excluded.quiet_end;
  return (select to_jsonb(p) - 'user_id' from public.notification_prefs p where p.user_id = v_uid);
end;
$$;

-- Uniform and booklist: the school admin adds and removes items.
create or replace function public.add_supply_item(p_school uuid, p_grade smallint, p_kind text, p_item text, p_detail text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid;
begin
  perform private.hit_rate_limit('supply_items', v_uid::text, 120, interval '10 minutes');
  if p_school is null or not (p_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  insert into public.supply_items (school_id, grade_level, kind, item, detail, sort, created_by)
  values (p_school, p_grade, p_kind, btrim(p_item), nullif(btrim(coalesce(p_detail, '')), ''),
          coalesce((select max(s.sort) + 1 from public.supply_items s where s.school_id = p_school and s.grade_level = p_grade), 0),
          v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.remove_supply_item(p_item uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  perform private.hit_rate_limit('supply_items', v_uid::text, 120, interval '10 minutes');
  select s.school_id into v_school from public.supply_items s where s.id = p_item;
  if v_school is null or not (v_school = any (rls.my_admin_schools())) then perform private.fail('not_allowed'); end if;
  delete from public.supply_items where id = p_item;
end;
$$;

-- Ticks: only the child's own family ticks or unticks.
create or replace function public.set_supply_tick(p_item uuid, p_student uuid, p_on boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  perform private.hit_rate_limit('supply_ticks', v_uid::text, 300, interval '10 minutes');
  if p_on is null or p_student is null or not (p_student = any (rls.my_family_students())) then perform private.fail('not_allowed'); end if;
  select st.school_id into v_school from public.students st where st.id = p_student;
  if not exists (select 1 from public.supply_items s where s.id = p_item and s.school_id = v_school) then
    perform private.fail('not_allowed');
  end if;
  if p_on then
    insert into public.supply_ticks (item_id, student_id, school_id, ticked_by) values (p_item, p_student, v_school, v_uid)
    on conflict (item_id, student_id) do nothing;
  else
    delete from public.supply_ticks where item_id = p_item and student_id = p_student;
  end if;
end;
$$;

-- Revision checks: only the child's own family.
create or replace function public.set_revision_check(p_student uuid, p_topic text, p_on boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  perform private.hit_rate_limit('revision_checks', v_uid::text, 300, interval '10 minutes');
  if p_on is null or p_student is null or not (p_student = any (rls.my_family_students())) then perform private.fail('not_allowed'); end if;
  select st.school_id into v_school from public.students st where st.id = p_student;
  if p_on then
    insert into public.revision_checks (student_id, school_id, topic_key, checked_by) values (p_student, v_school, p_topic, v_uid)
    on conflict (student_id, topic_key) do nothing;
  else
    delete from public.revision_checks where student_id = p_student and topic_key = p_topic;
  end if;
end;
$$;

-- Comment bank: the school's staff add; the author or the office removes.
create or replace function public.add_bank_comment(p_school uuid, p_category text, p_body text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid;
begin
  perform private.hit_rate_limit('comment_bank', v_uid::text, 120, interval '10 minutes');
  if p_school is null or not (p_school = any (rls.my_staff_schools())) then perform private.fail('not_allowed'); end if;
  insert into public.comment_bank (school_id, category, body, created_by) values (p_school, p_category, btrim(p_body), v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.remove_bank_comment(p_comment uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  perform private.hit_rate_limit('comment_bank', v_uid::text, 120, interval '10 minutes');
  if not exists (select 1 from public.comment_bank c where c.id = p_comment
                   and (c.created_by = v_uid or c.school_id = any (rls.my_admin_schools()))) then
    perform private.fail('not_allowed');
  end if;
  delete from public.comment_bank where id = p_comment;
end;
$$;

revoke all on function public.set_notification_prefs(boolean, boolean, boolean, boolean, time, time),
  public.add_supply_item(uuid, smallint, text, text, text), public.remove_supply_item(uuid),
  public.set_supply_tick(uuid, uuid, boolean), public.set_revision_check(uuid, text, boolean),
  public.add_bank_comment(uuid, text, text), public.remove_bank_comment(uuid) from public, anon;
grant execute on function public.set_notification_prefs(boolean, boolean, boolean, boolean, time, time),
  public.add_supply_item(uuid, smallint, text, text, text), public.remove_supply_item(uuid),
  public.set_supply_tick(uuid, uuid, boolean), public.set_revision_check(uuid, text, boolean),
  public.add_bank_comment(uuid, text, text), public.remove_bank_comment(uuid) to authenticated;
