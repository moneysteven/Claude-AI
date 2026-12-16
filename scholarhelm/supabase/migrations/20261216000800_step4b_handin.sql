-- Step 4b: homework hand-in. A student marks homework as done (existing
-- mark_homework_done) and can attach a photo or PDF of their work. The
-- file goes through the step 3 upload checks: the private inbox, then the
-- `upload` Edge Function (bytes checked, pictures re-encoded) with the new
-- purpose 'handin'. The teacher of that subject sees who has handed in.

alter table public.homework_completions add column file_path text check (file_path is null or char_length(file_path) <= 300);

alter table private.uploads drop constraint if exists uploads_purpose_check;
alter table private.uploads add constraint uploads_purpose_check check (purpose = any (array['crest', 'absence_note', 'homework', 'handin']));

-- The student's own record for a homework, or null.
create or replace function private.my_student_for_homework(p_homework uuid)
returns uuid language sql stable security definer set search_path = ''
as $$
  select st.id from public.homework h
    join public.students st on st.user_id = auth.uid() and st.school_id = h.school_id and st.deleted_at is null
                           and st.class_id = rls.class_of_class_subject(h.class_subject_id)
   where h.id = p_homework and h.deleted_at is null and rls.is_student_self(st.id)
$$;

create or replace function public.upload_check(p_purpose text, p_school uuid, p_ref uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_cs uuid; v_hw_school uuid;
begin
  perform private.hit_rate_limit('upload', v_uid::text, 30, interval '1 hour');
  if p_school is null then perform private.fail('invalid_input'); end if;
  case p_purpose
    when 'crest' then
      if not rls.is_admin(p_school) then perform private.fail('not_allowed', 'Only the school admin can change the crest.'); end if;
      perform private.require_fresh_sign_in();
      return jsonb_build_object('bucket', 'crests', 'folder', p_school::text || '/crests', 'kinds', array['png', 'jpeg'], 'max_side', 512);
    when 'absence_note' then
      if p_ref is null or not rls.is_guardian_of(p_ref) or rls.school_of_student(p_ref) is distinct from p_school then
        perform private.fail('not_allowed');
      end if;
      if not public.absence_photos_enabled(p_school) then
        perform private.fail('feature_off', 'Photos are switched off. Type the reason instead.');
      end if;
      return jsonb_build_object('bucket', 'absence-notes', 'folder', p_school::text || '/absence-notes', 'kinds', array['png', 'jpeg'], 'max_side', 1600);
    when 'homework' then
      select h.class_subject_id, h.school_id into v_cs, v_hw_school from public.homework h where h.id = p_ref and h.deleted_at is null;
      if v_cs is null or v_hw_school <> p_school or not (rls.teaches_subject(v_cs) or rls.is_admin(p_school)) then
        perform private.fail('not_allowed');
      end if;
      return jsonb_build_object('bucket', 'homework', 'folder', p_school::text || '/homework', 'kinds', array['pdf', 'png', 'jpeg'], 'max_side', 1600);
    when 'handin' then
      -- Only the student in that class, for their own work.
      if p_ref is null or private.my_student_for_homework(p_ref) is null
         or (select school_id from public.homework where id = p_ref) is distinct from p_school then
        perform private.fail('not_allowed');
      end if;
      return jsonb_build_object('bucket', 'homework', 'folder', p_school::text || '/handins', 'kinds', array['pdf', 'png', 'jpeg'], 'max_side', 1600);
    else
      perform private.fail('invalid_input', 'Unknown kind of upload.');
  end case;
end;
$$;

-- After the upload function has checked and stored the file: the
-- homework is marked done with the file attached.
create or replace function public.attach_handin_file(p_homework uuid, p_path text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_student uuid := private.my_student_for_homework(p_homework); v_school uuid;
begin
  if v_student is null then perform private.fail('not_allowed'); end if;
  select school_id into v_school from public.homework where id = p_homework;
  if p_path is null or not exists (
       select 1 from private.uploads u where u.path = p_path and u.bucket = 'homework' and u.purpose = 'handin'
          and u.ref_id = p_homework and u.user_id = v_uid and u.school_id = v_school) then
    perform private.fail('invalid_input', 'Upload the file again.');
  end if;
  insert into public.homework_completions (homework_id, student_id, school_id, file_path)
  values (p_homework, v_student, v_school, p_path)
  on conflict (homework_id, student_id) do update set file_path = excluded.file_path, done_at = now();
  update private.uploads set used_at = now() where path = p_path;
end;
$$;

-- Who may open a file in the homework bucket: the teacher's own files as
-- before; a handed-in file only for the student, their guardians, the
-- subject's teachers and the admin.
create or replace function rls.can_open_homework_file(p_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.homework h
      join public.class_subjects cs on cs.id = h.class_subject_id
     where h.attachment_path = p_path and h.deleted_at is null
       and rls.can_read_class(cs.class_id))
  or exists (
    select 1 from public.homework_completions c
      join public.homework h on h.id = c.homework_id and h.deleted_at is null
     where c.file_path = p_path
       and (rls.is_student_self(c.student_id) or rls.is_guardian_of(c.student_id)
            or rls.teaches_subject(h.class_subject_id) or rls.is_admin(c.school_id)))
$$;

-- The teacher's list: every pupil in the class, handed in or not.
create or replace function private.homework_handins_unlogged(p_homework uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_h public.homework; v_class uuid;
begin
  select * into v_h from public.homework where id = p_homework and deleted_at is null;
  if v_h.id is null or not (rls.teaches_subject(v_h.class_subject_id) or rls.is_admin(v_h.school_id)) then perform private.fail('not_allowed'); end if;
  v_class := rls.class_of_class_subject(v_h.class_subject_id);
  return coalesce((select jsonb_agg(jsonb_build_object('student_id', st.id, 'name', private.student_name(st.id),
                     'done_at', c.done_at, 'file_path', c.file_path) order by c.done_at is null, st.last_name, st.first_name)
                     from public.students st
                     left join public.homework_completions c on c.homework_id = p_homework and c.student_id = st.id
                    where st.class_id = v_class and st.deleted_at is null and st.status = 'enrolled'), '[]'::jsonb);
end;
$$;

create or replace function public.homework_handins(p_homework uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.homework_handins_unlogged(p_homework);
  perform private.log_list('homework_handins', (select school_id from public.homework where id = p_homework), private.jsonb_rows(v));
  return v;
end;
$$;

revoke all on function public.attach_handin_file(uuid, text), public.homework_handins(uuid), private.my_student_for_homework(uuid),
  private.homework_handins_unlogged(uuid) from public, anon;
grant execute on function public.attach_handin_file(uuid, text), public.homework_handins(uuid) to authenticated;

-- Students may now put a file in the private inbox (only for a hand-in:
-- upload_check refuses every other purpose for them). The rest of the
-- inbox rule is unchanged.
drop policy if exists inbox_upload on storage.objects;
create policy inbox_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'inbox'
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.bin$'
              and split_part(name, '/', 2) = (select auth.uid())::text
              and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{parent,teacher,school_admin,student}'::public.member_role[])
              and (select rls.my_inbox_recent()) < 10);
