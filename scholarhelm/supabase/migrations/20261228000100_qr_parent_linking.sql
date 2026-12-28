-- 28 December 2026 (owner): "Student Unique QR Code & Instant Parent Linking".
--
-- Every student has one permanent parent code (like SH-8K4M-92QX-7P) and a QR
-- of it on their Me screen. A parent scans it (or types it), confirms the
-- child's date of birth, and the child is linked at once, with no school
-- approval. Only the parent can remove a child; a student can only ask the
-- parent to unlink. The school admin keeps an emergency "Unlink guardian".
--
-- One access system, not two: public.guardian_links stays THE table every
-- row rule reads (rls.is_guardian_of, rls.my_children and the rest). A QR link
-- is a guardian_links row with source = 'qr_code', so every existing parent
-- view (attendance, timetable, marks, progress, notes, bus) honours it, and
-- school-made links keep working unchanged. public.parent_student_links is a
-- view of that same table with the names the owner asked for.
--
-- 1. guardian_links: where the link came from, and who removed it and how.
-- 2. public.parent_student_links: the view (parent_id, student_id, linked_at, status).
-- 3. public.student_link_codes: one code per student, made in the database
--    (random, Crockford base32 without I, L, O and U, a unique index, retried
--    on a clash), for every new student by a trigger and for every existing
--    student now. Only the student can read their own code.
-- 4. private.link_tries: 5 wrong tries (code or date of birth) lock linking
--    for 15 minutes, per parent account and per code.
-- 5. public.parent_unlink_requests and the functions: link_child_by_code,
--    request_unlink, resolve_unlink_request, remove_child,
--    admin_unlink_guardian, plus the reads for the three screens.

-- ---------------------------------------------------------------
-- 1. guardian_links: source, removed_by, removed_how
-- ---------------------------------------------------------------
alter table public.guardian_links
  add column source text not null default 'school' check (source in ('school', 'qr_code')),
  add column removed_by uuid references public.profiles(id),
  add column removed_how text check (removed_how is null or removed_how in ('parent', 'student_request', 'admin_emergency', 'school'));

-- ---------------------------------------------------------------
-- 2. The owner's table name, over the one access table
-- ---------------------------------------------------------------
-- security_invoker: the view reads guardian_links with the caller's own row
-- rules, so it never shows more than guardian_links itself would.
create view public.parent_student_links with (security_invoker = true) as
  select g.id, g.school_id, g.guardian_user_id as parent_id, g.student_id, g.verified_at as linked_at,
         case when g.deleted_at is null then 'active' else 'removed' end as status, g.source
    from public.guardian_links g;
revoke all on public.parent_student_links from public, anon, authenticated;
grant select on public.parent_student_links to authenticated;

-- ---------------------------------------------------------------
-- 3. Student link codes
-- ---------------------------------------------------------------
create table public.student_link_codes (
  student_id uuid primary key references public.students(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  code text not null check (code ~ '^SH-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$'),
  created_at timestamptz not null default now()
);
create unique index student_link_codes_code on public.student_link_codes (code);
alter table public.student_link_codes enable row level security;
revoke all on public.student_link_codes from public, anon, authenticated;
grant select on public.student_link_codes to authenticated;
-- Only the student themselves. Not parents, teachers or admins: a code plus a
-- date of birth is enough to link, so nobody else can read it through the API.
create policy student_link_codes_read on public.student_link_codes for select to authenticated
  using (student_id = any ((select rls.my_self_students())::uuid[]));

-- Codes are logged when made or removed, but the code itself never goes in
-- the audit log (school admins can read the log).
create or replace function private.audit_link_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_row public.student_link_codes := case when tg_op = 'DELETE' then old else new end;
begin
  perform private.audit(case tg_op when 'INSERT' then 'create' when 'DELETE' then 'delete' else 'update' end::public.audit_action,
    v_row.school_id, 'student_link_codes', v_row.student_id::text, null,
    jsonb_build_object('student_id', v_row.student_id, 'created_at', v_row.created_at), 'Parent code made (the code is not logged)');
  return null;
end;
$$;
create trigger zz_audit after insert or update or delete on public.student_link_codes
  for each row execute function private.audit_link_code();

-- Crockford base32: 0-9 and A-Z without I, L, O and U (no letters that look
-- like 1 or 0). 32 symbols, so one random byte & 31 picks one with no bias.
-- 10 symbols = 50 random bits: about a thousand million million codes.
create or replace function private.random_link_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare v_alpha constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
        v_b bytea := extensions.gen_random_bytes(10); v text := '';
begin
  for i in 0..9 loop v := v || substr(v_alpha, 1 + (get_byte(v_b, i) & 31), 1); end loop;
  return 'SH-' || substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 2);
end;
$$;

-- What a person typed or scanned, in the stored form, or null. Spaces,
-- dashes and case do not matter; the SH at the front is optional; I and L are
-- read as 1 and O as 0 (Crockford's rule for misread letters).
create or replace function private.normalise_link_code(p_code text)
returns text language plpgsql immutable set search_path = ''
as $$
declare v text := upper(btrim(coalesce(p_code, '')));
begin
  -- "SH-..." or "SH ...": the SH is the prefix (S and H are also code symbols).
  if v ~ '^SH[^A-Z0-9]' then v := substr(v, 3); end if;
  v := regexp_replace(v, '[^A-Z0-9]', '', 'g');
  if char_length(v) = 12 and left(v, 2) = 'SH' then v := substr(v, 3); end if;
  v := translate(v, 'ILO', '110');
  if v !~ '^[0-9A-HJKMNP-TV-Z]{10}$' then return null; end if;
  return 'SH-' || substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 2);
end;
$$;

-- Gives a student their code (or returns the one they have). A clash with
-- another student's code is retried with a new random code, up to 20 times.
-- p_first_try is for the database tests only (private: the browser cannot
-- call it): it makes the first try a chosen code, to prove the retry works.
create or replace function private.issue_link_code(p_student uuid, p_first_try text default null)
returns text language plpgsql volatile security definer set search_path = ''
as $$
declare v_code text; v_school uuid;
begin
  select code into v_code from public.student_link_codes where student_id = p_student;
  if v_code is not null then return v_code; end if;
  select school_id into v_school from public.students where id = p_student;
  if v_school is null then return null; end if;
  for i in 1..20 loop
    v_code := case when i = 1 and p_first_try is not null then p_first_try else private.random_link_code() end;
    begin
      insert into public.student_link_codes (student_id, school_id, code) values (p_student, v_school, v_code);
      return v_code;
    exception when unique_violation then
      -- Someone else has this code (or a second call gave this student one first).
      select code into v_code from public.student_link_codes where student_id = p_student;
      if v_code is not null then return v_code; end if;
    end;
  end loop;
  raise exception 'Could not make a unique link code';
end;
$$;

create or replace function private.students_issue_link_code()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.issue_link_code(new.id);
  return null;
end;
$$;
create trigger students_link_code after insert on public.students
  for each row execute function private.students_issue_link_code();

-- Every student already in the database gets a code now.
select private.issue_link_code(id) from public.students;

-- ---------------------------------------------------------------
-- 4. Wrong tries: 5 in 15 minutes lock linking for 15 minutes
-- ---------------------------------------------------------------
-- subject is "parent:<account id>" or "code:<sha-256 of the code as typed>"
-- (the hash of whatever was typed, whether or not such a code exists, so a
-- lock never tells anyone that a code is real).
create table private.link_tries (
  subject text primary key check (char_length(subject) between 3 and 100),
  failures int not null default 0 check (failures between 0 and 5),
  window_start timestamptz,
  locked_until timestamptz
);
alter table private.link_tries enable row level security;

create or replace function private.link_try_wait(p_subject text)
returns int language sql stable security definer set search_path = ''
as $$
  select coalesce((select greatest(0, ceil(extract(epoch from (t.locked_until - now()))))::int
                     from private.link_tries t where t.subject = p_subject and t.locked_until > now()), 0)
$$;

-- Records one wrong try and returns how many tries are left (0 = locked now).
create or replace function private.link_try_failed(p_subject text)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_failures int;
begin
  insert into private.link_tries as t (subject, failures, window_start) values (p_subject, 1, now())
  on conflict (subject) do update
     set failures = case when t.window_start is null or t.window_start <= now() - interval '15 minutes' then 1 else t.failures + 1 end,
         window_start = case when t.window_start is null or t.window_start <= now() - interval '15 minutes' then now() else t.window_start end,
         locked_until = case when t.locked_until <= now() then null else t.locked_until end
  returning failures into v_failures;
  if v_failures >= 5 then
    update private.link_tries set failures = 0, window_start = null, locked_until = now() + interval '15 minutes'
     where subject = p_subject;
    return 0;
  end if;
  return 5 - v_failures;
end;
$$;

-- ---------------------------------------------------------------
-- 5. Unlink requests
-- ---------------------------------------------------------------
create table public.parent_unlink_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  link_id uuid not null references public.guardian_links(id),
  student_id uuid not null references public.students(id),
  parent_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check ((status = 'pending') = (resolved_at is null))
);
create unique index parent_unlink_requests_one_pending on public.parent_unlink_requests (link_id) where status = 'pending';
create index parent_unlink_requests_parent on public.parent_unlink_requests (parent_id) where status = 'pending';
alter table public.parent_unlink_requests enable row level security;
revoke all on public.parent_unlink_requests from public, anon, authenticated;
grant select on public.parent_unlink_requests to authenticated;
create policy parent_unlink_requests_read on public.parent_unlink_requests for select to authenticated
  using (parent_id = (select auth.uid())
         or student_id = any ((select rls.my_self_students())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[]));
create trigger zz_audit after insert or update or delete on public.parent_unlink_requests
  for each row execute function private.write_audit();

-- A short display name for a person ("Andrea Demofamily").
create or replace function private.person_name(p_user uuid)
returns text language sql stable security definer set search_path = ''
as $$ select btrim(p.first_name || ' ' || p.last_name) from public.profiles p where p.id = p_user $$;

-- ---------------------------------------------------------------
-- link_child_by_code: the parent's scan or typed code, then the date of birth
-- ---------------------------------------------------------------
-- A wrong code and a wrong date of birth give exactly the same answer, so the
-- answer never says whether a code exists. Wrong tries are answered, not
-- raised, so they are kept. While a lock runs nothing is checked at all.
create or replace function public.link_child_by_code(p_code text, p_dob date)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in();
  v_norm text := private.normalise_link_code(p_code);
  v_me text; v_code_subject text; v_wait int; v_left int; v_left2 int;
  v_st public.students; v_link uuid; v_first text; v_school text; v_parent_name text;
  v_no_match constant text := 'That code and date of birth don''t match. Check both and try again.';
begin
  if not exists (select 1 from public.memberships m join public.schools s on s.id = m.school_id and s.deleted_at is null
                  where m.user_id = v_uid and m.role = 'parent' and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed', 'Only a parent or guardian account can add a child.');
  end if;
  v_me := 'parent:' || v_uid::text;
  v_code_subject := case when v_norm is null then null else 'code:' || encode(extensions.digest(v_norm, 'sha256'), 'hex') end;
  v_wait := greatest(private.link_try_wait(v_me), coalesce(private.link_try_wait(v_code_subject), 0));
  if v_wait > 0 then
    return jsonb_build_object('linked', false, 'reason', 'locked', 'wait_seconds', v_wait,
      'message', format('Too many tries. For your child''s safety, adding a child is paused for %s minutes.', ceil(v_wait / 60.0)::int));
  end if;

  select st.* into v_st
    from public.student_link_codes c
    join public.students st on st.id = c.student_id and st.deleted_at is null and st.status = 'enrolled'
    join public.schools sc on sc.id = st.school_id and sc.deleted_at is null
   where v_norm is not null and c.code = v_norm;

  if v_st.id is null or v_st.date_of_birth is null or p_dob is null or v_st.date_of_birth <> p_dob then
    v_left := private.link_try_failed(v_me);
    v_left2 := case when v_code_subject is null then 5 else private.link_try_failed(v_code_subject) end;
    v_left := least(v_left, v_left2);
    if v_left = 0 then
      return jsonb_build_object('linked', false, 'reason', 'locked', 'wait_seconds', 900,
        'message', 'Too many tries. For your child''s safety, adding a child is paused for 15 minutes.');
    end if;
    return jsonb_build_object('linked', false, 'reason', 'no_match', 'tries_left', v_left, 'message', v_no_match);
  end if;

  -- Right code and right date of birth.
  delete from private.link_tries where subject in (v_me, v_code_subject);
  v_first := coalesce(v_st.preferred_name, v_st.first_name);
  select name into v_school from public.schools where id = v_st.school_id;

  select id into v_link from public.guardian_links
   where student_id = v_st.id and guardian_user_id = v_uid and deleted_at is null;
  if v_link is not null then
    return jsonb_build_object('linked', true, 'already', true, 'student_id', v_st.id, 'first_name', v_first, 'school', v_school);
  end if;

  -- The parent needs a parent membership at the child's school (a parent with
  -- children at two schools has one at each). One the school switched off is
  -- not switched back on here.
  if exists (select 1 from public.memberships where user_id = v_uid and school_id = v_st.school_id and role = 'parent'
                and deleted_at is null and not active) then
    return jsonb_build_object('linked', false, 'reason', 'school_off',
      'message', format('%s has switched off your parent account there. Contact the school office.', v_school));
  end if;
  if not exists (select 1 from public.memberships where user_id = v_uid and school_id = v_st.school_id and role = 'parent' and deleted_at is null) then
    insert into public.memberships (user_id, school_id, role) values (v_uid, v_st.school_id, 'parent');
  end if;

  perform set_config('app.change_reason', 'Linked by the parent with the child''s code and date of birth', true);
  insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, source)
  values (v_st.school_id, v_st.id, v_uid, 'guardian', now(), 'qr_code')
  returning id into v_link;
  perform set_config('app.change_reason', '', true);

  -- The safety notice: the student, every parent already linked, and the
  -- school's admins hear about it at once, so a wrong link is spotted.
  v_parent_name := coalesce(private.person_name(v_uid), 'A parent');
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_st.school_id, x.user_id, 'parent_linked',
         left(format('A new parent account linked to %s.', v_first), 120),
         left(format('%s added %s with the parent code. Not someone you know? Tell the school office: the school can remove the link.', v_parent_name, v_first), 500),
         x.link
    from (
      select v_st.user_id as user_id, '/me' as link where v_st.user_id is not null
      union
      select g.guardian_user_id, '/children' from public.guardian_links g
       where g.student_id = v_st.id and g.deleted_at is null and g.guardian_user_id <> v_uid
      union
      select m.user_id, '/people' from public.memberships m
       where m.school_id = v_st.school_id and m.role = 'school_admin' and m.active and m.deleted_at is null
    ) x
   where x.user_id is not null and x.user_id <> v_uid;

  return jsonb_build_object('linked', true, 'already', false, 'student_id', v_st.id, 'first_name', v_first, 'school', v_school);
end;
$$;

-- ---------------------------------------------------------------
-- The student asks a parent to unlink. Nothing changes until the parent accepts.
-- ---------------------------------------------------------------
create or replace function public.request_unlink(p_link_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_l public.guardian_links; v_id uuid; v_name text;
begin
  select * into v_l from public.guardian_links where id = p_link_id and deleted_at is null;
  if v_l.id is null or not rls.is_student_self(v_l.student_id) then perform private.fail('not_allowed'); end if;
  select id into v_id from public.parent_unlink_requests where link_id = v_l.id and status = 'pending';
  if v_id is not null then return jsonb_build_object('request_id', v_id, 'status', 'pending', 'already', true); end if;
  -- After a parent says no, the student can ask again the next day.
  if exists (select 1 from public.parent_unlink_requests where link_id = v_l.id and status = 'declined'
                and resolved_at > now() - interval '24 hours') then
    perform private.fail('wait', 'Your parent kept the link today. You can ask again tomorrow, or speak to your school office.');
  end if;
  insert into public.parent_unlink_requests (school_id, link_id, student_id, parent_id)
  values (v_l.school_id, v_l.id, v_l.student_id, v_l.guardian_user_id)
  returning id into v_id;
  select btrim(coalesce(preferred_name, first_name) || ' ' || last_name) into v_name from public.students where id = v_l.student_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_l.school_id, v_l.guardian_user_id, 'unlink_request',
          left(format('%s requested to unlink your account.', v_name), 120),
          'Open My Children to accept or decline. Nothing changes until you choose.', '/children');
  return jsonb_build_object('request_id', v_id, 'status', 'pending', 'already', false);
end;
$$;

-- The parent accepts (the link is removed) or declines (it stays; the student is told).
create or replace function public.resolve_unlink_request(p_request uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_r public.parent_unlink_requests; v_st public.students; v_parent text;
begin
  select * into v_r from public.parent_unlink_requests where id = p_request and status = 'pending' for update;
  if v_r.id is null or v_r.parent_id <> v_uid or p_accept is null then perform private.fail('not_allowed'); end if;
  select * into v_st from public.students where id = v_r.student_id;
  v_parent := coalesce(private.person_name(v_uid), 'Your parent');
  update public.parent_unlink_requests set status = case when p_accept then 'accepted' else 'declined' end, resolved_at = now()
   where id = v_r.id;
  if p_accept then
    perform set_config('app.change_reason', 'Unlinked: the parent accepted the student''s request', true);
    update public.guardian_links set deleted_at = now(), removed_by = v_uid, removed_how = 'student_request'
     where id = v_r.link_id and deleted_at is null;
    perform set_config('app.change_reason', '', true);
  end if;
  if v_st.user_id is not null then
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    values (v_r.school_id, v_st.user_id, 'unlink_answer',
            left(case when p_accept then format('%s accepted your unlink request.', v_parent)
                      else format('%s declined your unlink request.', v_parent) end, 120),
            case when p_accept then 'Their account is no longer linked to yours.'
                 else 'The link stays. If you need help, speak to your school office.' end,
            '/me');
  end if;
  return jsonb_build_object('status', case when p_accept then 'accepted' else 'declined' end);
end;
$$;

-- Only the parent removes a child from their own account.
create or replace function public.remove_child(p_student uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_n int;
begin
  perform set_config('app.change_reason', 'Unlinked: the parent removed the child', true);
  update public.guardian_links set deleted_at = now(), removed_by = v_uid, removed_how = 'parent'
   where student_id = p_student and guardian_user_id = v_uid and deleted_at is null;
  get diagnostics v_n = row_count;
  perform set_config('app.change_reason', '', true);
  if v_n = 0 then perform private.fail('not_allowed'); end if;
  update public.parent_unlink_requests set status = 'accepted', resolved_at = now()
   where student_id = p_student and parent_id = v_uid and status = 'pending';
  return jsonb_build_object('removed', true);
end;
$$;

-- The school admin's emergency unlink (a court order, custody, a wrong link),
-- with a reason that goes in the audit log.
create or replace function public.admin_unlink_guardian(p_link_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_l public.guardian_links; v_reason text; v_first text;
begin
  perform private.require_signed_in();
  select * into v_l from public.guardian_links where id = p_link_id and deleted_at is null for update;
  if v_l.id is null or not rls.is_admin(v_l.school_id) then perform private.fail('not_allowed'); end if;
  v_reason := private.clean_text(p_reason, 'Reason', 3, 300);
  perform set_config('app.change_reason', 'Emergency unlink by the school: ' || v_reason, true);
  update public.guardian_links set deleted_at = now(), removed_by = auth.uid(), removed_how = 'admin_emergency' where id = v_l.id;
  update public.parent_unlink_requests set status = 'accepted', resolved_at = now() where link_id = v_l.id and status = 'pending';
  perform set_config('app.change_reason', '', true);
  select coalesce(preferred_name, first_name) into v_first from public.students where id = v_l.student_id;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_l.school_id, v_l.guardian_user_id, 'guardian_unlinked',
          left(format('The school removed your link to %s.', v_first), 120),
          'If you have questions, contact the school office.', '/children');
  return jsonb_build_object('removed', true);
end;
$$;

-- ---------------------------------------------------------------
-- Reads for the three screens
-- ---------------------------------------------------------------
-- The student's Me card: the code, and the parents linked (read-only, with
-- any request the student has made).
create or replace function public.student_parent_code()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students;
begin
  select st.* into v_st from public.students st
   where st.user_id = v_uid and rls.is_student_self(st.id) limit 1;
  if v_st.id is null then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'student_id', v_st.id,
    'first_name', coalesce(v_st.preferred_name, v_st.first_name),
    'code', private.issue_link_code(v_st.id),
    'guardians', coalesce((
      select jsonb_agg(jsonb_build_object(
               'link_id', g.id, 'name', private.person_name(g.guardian_user_id), 'relationship', g.relationship,
               'linked_at', g.verified_at, 'source', g.source,
               'request', (select jsonb_build_object('id', r.id, 'status', r.status, 'created_at', r.created_at, 'resolved_at', r.resolved_at)
                             from public.parent_unlink_requests r where r.link_id = g.id order by r.created_at desc limit 1))
             order by coalesce(g.verified_at, g.created_at), g.id)
        from public.guardian_links g where g.student_id = v_st.id and g.deleted_at is null), '[]'::jsonb));
end;
$$;

-- The parent's My Children: each linked child, how they were linked, and any
-- unlink request waiting for an answer.
create or replace function public.my_children_links()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'link_id', g.id, 'student_id', s.id, 'first_name', coalesce(s.preferred_name, s.first_name), 'last_name', s.last_name,
             'class', (select c.name from public.classes c where c.id = s.class_id),
             'school', sc.name, 'linked_at', g.verified_at, 'source', g.source,
             'request', (select jsonb_build_object('id', r.id, 'created_at', r.created_at)
                           from public.parent_unlink_requests r where r.link_id = g.id and r.status = 'pending'))
           order by s.first_name, s.last_name)
      from public.guardian_links g
      join public.students s on s.id = g.student_id and s.deleted_at is null
      join public.schools sc on sc.id = s.school_id
     where g.guardian_user_id = v_uid and g.deleted_at is null), '[]'::jsonb);
end;
$$;

-- The admin's list of a student's parents and guardians (for the emergency unlink).
create or replace function public.admin_student_guardians(p_student uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student);
begin
  perform private.require_signed_in();
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('link_id', g.id, 'name', private.person_name(g.guardian_user_id),
             'relationship', g.relationship, 'linked_at', g.verified_at, 'source', g.source) order by g.verified_at)
      from public.guardian_links g where g.student_id = p_student and g.deleted_at is null), '[]'::jsonb);
end;
$$;

revoke all on function private.random_link_code(), private.normalise_link_code(text), private.issue_link_code(uuid, text),
  private.students_issue_link_code(), private.audit_link_code(), private.link_try_wait(text), private.link_try_failed(text), private.person_name(uuid)
  from public, anon, authenticated;
revoke all on function public.link_child_by_code(text, date), public.request_unlink(uuid), public.resolve_unlink_request(uuid, boolean),
  public.remove_child(uuid), public.admin_unlink_guardian(uuid, text), public.student_parent_code(), public.my_children_links(),
  public.admin_student_guardians(uuid)
  from public, anon;
grant execute on function public.link_child_by_code(text, date), public.request_unlink(uuid), public.resolve_unlink_request(uuid, boolean),
  public.remove_child(uuid), public.admin_unlink_guardian(uuid, text), public.student_parent_code(), public.my_children_links(),
  public.admin_student_guardians(uuid)
  to authenticated;
