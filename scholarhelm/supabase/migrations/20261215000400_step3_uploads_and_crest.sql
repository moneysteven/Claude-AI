-- ScholarHelm JA - Step 3 (locks and keys), part 4 of 4: uploads,
-- homework files for the class only, and the school crest.
--
-- 1. Browsers upload only into a private "inbox" bucket that nobody can
--    read. The Edge Function `upload` then checks the file's first bytes
--    (not the stated type), re-encodes images (PNG or JPEG, at most 2
--    megapixels and 2 MB), refuses SVG everywhere, refuses PDFs with
--    active content, and only then copies the file to the real bucket.
-- 2. Browsers cannot upload to the real buckets any more.
-- 3. Homework files: only the class (its pupils, their families, its
--    teachers) and the school admin can open them, not the whole school.
-- 4. The school crest: PNG or JPEG only, set by a school admin with a
--    fresh sign-in, through the inbox (set_school_brand).

-- ---------------------------------------------------------------
-- 1. The inbox bucket
-- ---------------------------------------------------------------
-- Path: <school_id>/<user_id>/<random uuid>.bin. The stated type is a
-- first filter only; the Edge Function looks at the bytes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('inbox', 'inbox', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

create policy inbox_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'inbox'
              and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.bin$'
              and split_part(name, '/', 2) = auth.uid()::text
              and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{parent,teacher,school_admin}'));
-- No select, update or delete policy on the inbox: nobody can read it back.

-- ---------------------------------------------------------------
-- 2. No direct uploads to the real buckets
-- ---------------------------------------------------------------
drop policy if exists absence_notes_upload on storage.objects;
drop policy if exists homework_upload on storage.objects;
drop policy if exists reports_upload on storage.objects;
drop policy if exists crests_upload on storage.objects;

-- Crests: PNG or JPEG only (no SVG), at most 2 MB.
update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg'], file_size_limit = 2097152 where id = 'crests';
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png'], file_size_limit = 2097152 where id = 'absence-notes';

-- What the Edge Function stored, for whom. Functions that attach a file
-- to a record check that the file was made for that person and purpose.
create table private.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  purpose text not null check (purpose in ('crest', 'absence_note', 'homework')),
  ref_id uuid,
  bucket text not null,
  path text not null unique,
  bytes int not null check (bytes > 0),
  kind text not null check (kind in ('png', 'jpeg', 'pdf')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
alter table private.uploads enable row level security;

-- Absence-note photos: the person who sent the note, the child's
-- teachers and the school admin.
drop policy if exists absence_notes_open on storage.objects;
create policy absence_notes_open on storage.objects for select to authenticated
  using (bucket_id = 'absence-notes' and exists (
    select 1 from public.absence_notes n where n.photo_path = name
       and (n.submitted_by = auth.uid() or rls.teaches_student(n.student_id) or rls.is_admin(n.school_id))));

-- ---------------------------------------------------------------
-- 3. Homework files: only the class
-- ---------------------------------------------------------------
create or replace function rls.can_open_homework_file(p_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.homework h
      join public.class_subjects cs on cs.id = h.class_subject_id
     where h.attachment_path = p_path and h.deleted_at is null
       and rls.can_read_class(cs.class_id))
$$;
revoke all on function rls.can_open_homework_file(text) from public, anon;
grant execute on function rls.can_open_homework_file(text) to authenticated;

drop policy if exists homework_open on storage.objects;
create policy homework_open on storage.objects for select to authenticated
  using (bucket_id = 'homework' and rls.can_open_homework_file(name));

-- ---------------------------------------------------------------
-- 4. Checks before an upload is processed (run with the person's token)
-- ---------------------------------------------------------------
-- p_purpose: crest (p_ref = null), absence_note (p_ref = the child),
-- homework (p_ref = the homework). Raises if the person may not.
-- Returns where the checked file will go.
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
    else
      perform private.fail('invalid_input', 'Unknown kind of upload.');
  end case;
end;
$$;

-- The Edge Function records what it stored (service key only).
create or replace function public.upload_record(p_user uuid, p_school uuid, p_purpose text, p_ref uuid, p_bucket text, p_path text, p_bytes int, p_kind text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  insert into private.uploads (user_id, school_id, purpose, ref_id, bucket, path, bytes, kind)
  values (p_user, p_school, p_purpose, p_ref, p_bucket, p_path, p_bytes, p_kind)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------
-- 5. Attaching a checked file
-- ---------------------------------------------------------------
-- The school crest. p_crest_path null removes it.
create or replace function public.set_school_brand(p_school uuid, p_crest_path text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_old text;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed', 'Only the school admin can change the crest.'); end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('set_school_brand', v_uid::text, 20, interval '1 hour');
  if p_crest_path is not null then
    if p_crest_path !~ ('^' || p_school::text || '/crests/crest-[0-9a-f-]{36}\.(png|jpg)$')
       or not exists (select 1 from private.uploads u where u.path = p_crest_path and u.bucket = 'crests'
                        and u.purpose = 'crest' and u.school_id = p_school and u.user_id = v_uid
                        and u.created_at > now() - interval '1 hour') then
      perform private.fail('invalid_input', 'Upload the crest again (PNG or JPEG).');
    end if;
    update private.uploads set used_at = now() where path = p_crest_path;
  end if;
  select crest_path into v_old from public.schools where id = p_school;
  update public.schools set crest_path = p_crest_path, updated_at = now() where id = p_school;
  perform private.audit('setting_change', p_school, 'schools', p_school::text,
                        jsonb_build_object('crest_path', v_old), jsonb_build_object('crest_path', p_crest_path),
                        case when p_crest_path is null then 'School crest removed' else 'School crest changed' end);
  return jsonb_build_object('crest_path', p_crest_path);
end;
$$;

-- A file for a piece of homework (the teacher of the subject or the admin).
create or replace function public.attach_homework_file(p_homework uuid, p_path text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_cs uuid; v_school uuid;
begin
  select class_subject_id, school_id into v_cs, v_school from public.homework where id = p_homework and deleted_at is null;
  if v_cs is null or not (rls.teaches_subject(v_cs) or rls.is_admin(v_school)) then perform private.fail('not_allowed'); end if;
  if p_path is not null and not exists (
       select 1 from private.uploads u where u.path = p_path and u.bucket = 'homework' and u.purpose = 'homework'
          and u.ref_id = p_homework and u.user_id = v_uid and u.school_id = v_school) then
    perform private.fail('invalid_input', 'Upload the file again.');
  end if;
  update public.homework set attachment_path = p_path where id = p_homework;
  update private.uploads set used_at = now() where path = p_path;
end;
$$;

-- Absence notes: a photo must be one the Edge Function checked for this
-- parent and this child.
alter function public.submit_absence_note(uuid, date, date, text, text) set schema private;
alter function private.submit_absence_note(uuid, date, date, text, text) rename to submit_absence_note_checked;
create or replace function public.submit_absence_note(
  p_student_id uuid, p_from date, p_to date, p_reason text, p_photo_path text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if p_photo_path is not null and not public.absence_photos_enabled(rls.school_of_student(p_student_id)) then
    perform private.fail('feature_off', 'Photos are switched off. Type the reason instead.');
  end if;
  if p_photo_path is not null and not exists (
       select 1 from private.uploads u where u.path = p_photo_path and u.bucket = 'absence-notes'
          and u.purpose = 'absence_note' and u.ref_id = p_student_id and u.user_id = v_uid and u.used_at is null) then
    perform private.fail('invalid_input', 'The photo could not be attached. Upload it again.');
  end if;
  update private.uploads set used_at = now() where path = p_photo_path;
  return private.submit_absence_note_checked(p_student_id, p_from, p_to, p_reason, p_photo_path);
end;
$$;

revoke all on function private.submit_absence_note_checked(uuid, date, date, text, text) from public, anon, authenticated;
revoke all on function public.upload_check(text, uuid, uuid), public.set_school_brand(uuid, text),
  public.attach_homework_file(uuid, text), public.submit_absence_note(uuid, date, date, text, text) from public, anon;
grant execute on function public.upload_check(text, uuid, uuid), public.set_school_brand(uuid, text),
  public.attach_homework_file(uuid, text), public.submit_absence_note(uuid, date, date, text, text) to authenticated;
revoke all on function public.upload_record(uuid, uuid, text, uuid, text, text, int, text) from public, anon, authenticated;
grant execute on function public.upload_record(uuid, uuid, text, uuid, text, text, int, text) to service_role;

insert into private.rate_limit_rules (fn, max_hits, per) values
  ('upload_check', 30, interval '1 hour'),
  ('set_school_brand', 20, interval '1 hour')
on conflict (fn) do nothing;
