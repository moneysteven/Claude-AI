-- ScholarHelm JA - migration 2100: homework and notices.
-- Planned in docs/stage-2/SERVER-FUNCTIONS.md items 51 to 55. Every
-- write goes through these checked functions; the browser has no
-- table write rights. Audit rows come from the existing triggers.

-- Teacher posts homework for a subject they teach (admins for any).
create or replace function public.post_homework(
  p_class_subject_id uuid, p_title text, p_details text, p_due_on date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid; v_today date := private.today_jm();
begin
  select school_id into v_school from public.class_subjects where id = p_class_subject_id;
  if v_school is null or not (rls.teaches_subject(p_class_subject_id) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  perform private.hit_rate_limit('post_homework', v_uid::text, 60, interval '1 hour');
  if p_due_on is null or p_due_on < v_today or p_due_on > v_today + 120 then
    perform private.fail('invalid_input', 'The due date must be from today to about 4 months ahead.');
  end if;
  insert into public.homework (school_id, class_subject_id, title, details, set_on, due_on, posted_by)
  values (v_school, p_class_subject_id, private.clean_text(p_title, 'Title', 1, 120),
          private.clean_text(p_details, 'Details', 0, 4000), v_today, p_due_on, v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

-- Student ticks (or unticks) their own homework.
create or replace function public.mark_homework_done(p_homework_id uuid, p_done boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_hw public.homework; v_student uuid;
begin
  select * into v_hw from public.homework where id = p_homework_id and deleted_at is null;
  if not found then perform private.fail('not_found'); end if;
  select st.id into v_student from public.students st
   where st.user_id = v_uid and st.school_id = v_hw.school_id
     and st.class_id = rls.class_of_class_subject(v_hw.class_subject_id);
  if v_student is null or not rls.is_student_self(v_student) then perform private.fail('not_allowed'); end if;
  if p_done then
    insert into public.homework_completions (homework_id, student_id, school_id)
    values (p_homework_id, v_student, v_hw.school_id)
    on conflict (homework_id, student_id) do nothing;
  else
    delete from public.homework_completions where homework_id = p_homework_id and student_id = v_student;
  end if;
end;
$$;

-- Admins post to any audience; teachers only to a class they teach.
create or replace function public.post_notice(
  p_school uuid, p_title text, p_body text, p_audience public.audience,
  p_class_id uuid default null, p_expires_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_id uuid; v_admin boolean := rls.is_admin(p_school);
begin
  if not v_admin then
    if p_audience <> 'class' or p_class_id is null or not rls.teaches_class(p_class_id) then
      perform private.fail('not_allowed', 'Teachers can post notices only to a class they teach.');
    end if;
  end if;
  if (p_audience = 'class') <> (p_class_id is not null) then
    perform private.fail('invalid_input', 'Choose a class only when the notice is for one class.');
  end if;
  if p_class_id is not null and not exists (select 1 from public.classes c where c.id = p_class_id and c.school_id = p_school and c.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    perform private.fail('invalid_input', 'The end date must be in the future.');
  end if;
  perform private.hit_rate_limit('post_notice', v_uid::text, 30, interval '1 hour');
  insert into public.notices (school_id, title, body, audience, class_id, publish_at, expires_at, created_by)
  values (p_school, private.clean_text(p_title, 'Title', 1, 120), private.clean_text(p_body, 'Notice', 1, 4000),
          p_audience, p_class_id, now(), p_expires_at, v_uid)
  returning id into v_id;
  return v_id;
end;
$$;

-- Read receipt: only for a notice the caller can actually see.
create or replace function public.mark_notice_read(p_notice_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_n public.notices;
begin
  select * into v_n from public.notices where id = p_notice_id and deleted_at is null
     and publish_at <= now() and (expires_at is null or expires_at > now());
  if not found or not rls.in_audience(v_n.school_id, v_n.audience, v_n.class_id) then
    perform private.fail('not_allowed');
  end if;
  insert into public.notice_reads (notice_id, user_id, school_id)
  values (p_notice_id, v_uid, v_n.school_id)
  on conflict (notice_id, user_id) do nothing;
end;
$$;

-- How many have read a notice (the author or an admin). Counts only:
-- no list of names, to keep it simple and private.
create or replace function public.notice_read_count(p_notice_id uuid)
returns int language plpgsql stable security definer set search_path = ''
as $$
declare v_n public.notices;
begin
  perform private.require_signed_in();
  select * into v_n from public.notices where id = p_notice_id and deleted_at is null;
  if not found or not (v_n.created_by = auth.uid() or rls.is_admin(v_n.school_id)) then perform private.fail('not_allowed'); end if;
  return (select count(*) from public.notice_reads r where r.notice_id = p_notice_id);
end;
$$;

revoke execute on function public.post_homework(uuid, text, text, date), public.mark_homework_done(uuid, boolean),
  public.post_notice(uuid, text, text, public.audience, uuid, timestamptz), public.mark_notice_read(uuid),
  public.notice_read_count(uuid) from public, anon;
grant execute on function public.post_homework(uuid, text, text, date), public.mark_homework_done(uuid, boolean),
  public.post_notice(uuid, text, text, public.audience, uuid, timestamptz), public.mark_notice_read(uuid),
  public.notice_read_count(uuid) to authenticated;
