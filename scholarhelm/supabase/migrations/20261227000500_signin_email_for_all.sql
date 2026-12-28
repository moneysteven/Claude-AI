-- 27 December 2026 (owner): "everyone should have an option that says sign
-- in with Gmail or email, as how every app would have different sign-in
-- options. And please remove to sign up with student ID and all of that."
--
-- Every role now signs in the same way: Google, Apple or email and
-- password (plus Face ID / fingerprint for a returning person). Students
-- no longer sign in with a school code and student number. Student
-- numbers stay as school records (report cards, fees, SBA, exports).
--
-- What changes here:
-- 1. A student's account is made from an email, like a parent's. The email
--    is optional: with none, only the school record is made, and People
--    says "No sign-in email yet" until the admin adds one (account_setups
--    rows with no address and no code).
-- 2. private.student_login (the hidden ".students.scholarhelm.invalid"
--    address) is removed.
-- 3. The sign-in hook refuses any token for an old student-number account,
--    and refuses a Google or Apple sign-in for an account the school has
--    not set up (belt and braces: new sign-ups are already off, so Google
--    and Apple only work for an email the school put on an account).
-- 4. A student's set-up code can be emailed (they have an address now).
-- 5. people_directory says whether each student has a sign-in account.

alter table private.account_setups alter column login_email drop not null;
alter table private.account_setups alter column code_hash drop not null;
alter table private.account_setups add constraint account_setups_login_or_record check (
  (login_email is not null and code_hash is not null) or (kind = 'student' and login_email is null and code_hash is null));

drop function if exists private.student_login(text, text);

create or replace function public.people_import_prepare(p_school uuid, p_people jsonb, p_source text default 'import')
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_signed_in(); v_short text; v_rows int; v_row jsonb; i int := 0;
  v_errors jsonb := '[]'::jsonb; v_out jsonb := '[]'::jsonb; v_seen text[] := '{}';
  v_kind text; v_first text; v_last text; v_email text; v_phone text; v_number text; v_class uuid; v_class_name text;
  v_children uuid[]; v_child text; v_child_id uuid; v_rel public.guardian_relationship; v_login text;
  v_id uuid; v_code text; v_expires timestamptz := now() + interval '7 days';
  v_err text;
  v_plan jsonb := '[]'::jsonb; p jsonb;
  v_file_numbers text[] := '{}'; v_pending text[]; v_seen_numbers text[] := '{}';
begin
  if p_school is null or not rls.is_admin(p_school) then
    perform private.fail('not_allowed', 'Only the school admin can add people.');
  end if;
  perform private.require_fresh_sign_in();
  if p_source not in ('invite', 'import') then perform private.fail('invalid_input'); end if;
  if p_people is null or jsonb_typeof(p_people) <> 'array' then perform private.fail('invalid_input', 'Send a list of people.'); end if;
  v_rows := jsonb_array_length(p_people);
  if v_rows < 1 or v_rows > 300 then perform private.fail('invalid_input', 'Add 1 to 300 people at a time.'); end if;
  perform private.hit_rate_limit('create_accounts', v_uid::text, 20, interval '1 hour');
  perform private.hit_rate_limit('create_accounts_people', p_school::text, 1000, interval '1 day');
  select short_code into v_short from public.schools where id = p_school;
  -- Step 4c: the student numbers of the students in this same file, so a
  -- parent row can name a child who is added by this import.
  select coalesce(array_agg(distinct upper(regexp_replace(coalesce(x ->> 'student_number', ''), '\s', '', 'g'))), '{}') into v_file_numbers
    from jsonb_array_elements(p_people) x
   where jsonb_typeof(x) = 'object' and lower(btrim(coalesce(x ->> 'kind', ''))) = 'student';

  for v_row in select * from jsonb_array_elements(p_people) loop
    i := i + 1;
    v_err := null;
    if jsonb_typeof(v_row) <> 'object' then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'row', 'message', 'This row is empty or not readable.');
      continue;
    end if;
    v_kind := lower(btrim(coalesce(v_row ->> 'kind', '')));
    v_kind := case v_kind when 'admin' then 'school_admin' when 'school admin' then 'school_admin' when 'staff' then 'teacher' else v_kind end;
    if v_kind not in ('parent', 'student', 'teacher', 'school_admin') then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'kind', 'message', 'Kind must be parent, student, teacher or school admin.');
      continue;
    end if;

    -- Free-text columns: names. A cell that looks like a formula is refused.
    v_first := btrim(coalesce(v_row ->> 'first_name', ''));
    v_last := btrim(coalesce(v_row ->> 'last_name', ''));
    begin
      perform private.refuse_formula_cell(v_row ->> 'first_name');
      perform private.refuse_formula_cell(v_row ->> 'last_name');
    exception when others then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'name',
        'message', 'A name starts with = + - @ or a tab, which a spreadsheet would treat as a formula. Remove it and try again.');
      continue;
    end;
    if char_length(v_first) not between 1 and 60 or char_length(v_last) not between 1 and 60 then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'name', 'message', 'Add a first and a last name (60 letters at most).');
      continue;
    end if;
    if v_first ~ '[<>{}\\]' or v_last ~ '[<>{}\\]' or v_first ~ '[[:cntrl:]]' or v_last ~ '[[:cntrl:]]' then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'name', 'message', 'A name has a character that is not allowed.');
      continue;
    end if;

    -- Phone: its own format, +1 876 or +1 658 and seven digits (spaces and dashes are fine).
    v_phone := private.jamaica_phone(v_row ->> 'phone');
    if v_phone is not null and v_phone !~ '^\+1(876|658)[0-9]{7}$' then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'phone', 'message', 'Phone numbers must be +1 876 or +1 658 and 7 digits, for example +1 876 555 0123.');
      continue;
    end if;
    -- Each mobile number belongs to one account (profiles_phone_unique).
    if v_phone is not null and exists (select 1 from public.profiles pr where pr.phone = v_phone) then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'phone', 'message', 'This mobile number is already used by another account. Leave it out or use another number.');
      continue;
    end if;

    v_email := null; v_number := null; v_class := null; v_class_name := null; v_children := '{}'; v_rel := null; v_pending := '{}';
    if v_kind = 'student' then
      v_number := upper(regexp_replace(coalesce(v_row ->> 'student_number', ''), '\s', '', 'g'));
      if v_number !~ '^[A-Z0-9-]{3,20}$' then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'student_number', 'message', 'Student numbers are 3 to 20 letters, numbers or dashes.');
        continue;
      end if;
      v_class_name := btrim(coalesce(v_row ->> 'class', ''));
      select c.id into v_class from public.classes c
       where c.school_id = p_school and c.deleted_at is null and lower(c.name) = lower(v_class_name)
       order by c.created_at desc limit 1;
      if v_class is null then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'class', 'message', format('There is no class called "%s" at this school.', left(v_class_name, 30)));
        continue;
      end if;
      if v_number = any (v_seen_numbers) then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'student_number', 'message', 'This student is in the list twice.');
        continue;
      end if;
      if exists (select 1 from public.students s where s.school_id = p_school and s.student_number = v_number and s.user_id is not null) then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'student_number', 'message', 'This student already has an account. Give them a new set-up code from People instead.');
        continue;
      end if;
      -- 27 December 2026: a student signs in with an email, like everyone
      -- else (their own, or a Gmail a parent gives). The email is optional:
      -- with none, only the school record is made, and People shows
      -- "No sign-in email yet" until the admin adds one.
      v_email := nullif(lower(btrim(coalesce(v_row ->> 'email', ''))), '');
      if v_email is not null and (v_email !~ '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$' or char_length(v_email) > 254 or v_email like '%.invalid') then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email', 'message', 'Add a working email address, or leave it empty if the school has none for this student yet.');
        continue;
      end if;
      if v_email is null and exists (select 1 from public.students s where s.school_id = p_school and s.student_number = v_number and s.deleted_at is null) then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email', 'message', 'This student is already on the school list. Add their sign-in email to give them an account.');
        continue;
      end if;
      v_seen_numbers := v_seen_numbers || v_number;
      v_login := v_email;
    else
      v_email := lower(btrim(coalesce(v_row ->> 'email', '')));
      if v_email !~ '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$' or char_length(v_email) > 254 then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email', 'message', 'Add a working email address. It is how this person signs in.');
        continue;
      end if;
      if v_email like '%.invalid' then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email', 'message', 'Add a working email address.');
        continue;
      end if;
      v_login := v_email;
      if v_kind = 'parent' then
        v_rel := case lower(btrim(coalesce(v_row ->> 'relationship', '')))
                   when 'mother' then 'mother' when 'father' then 'father' when 'grandparent' then 'grandparent'
                   when 'other relative' then 'other_relative' when 'other_relative' then 'other_relative' when 'other' then 'other'
                   else 'guardian' end;
        for v_child in
          select upper(btrim(x)) from (
            select jsonb_array_elements_text(case when jsonb_typeof(v_row -> 'children') = 'array' then v_row -> 'children' else '[]'::jsonb end) as x
            union all
            select regexp_split_to_table(case when jsonb_typeof(v_row -> 'children') = 'string' then v_row ->> 'children' else '' end, '[;,]')
          ) q where btrim(x) <> ''
        loop
          select s.id into v_child_id from public.students s
           where s.school_id = p_school and s.student_number = v_child and s.deleted_at is null;
          if v_child_id is not null then
            v_children := v_children || v_child_id;
          elsif v_child = any (v_file_numbers) then
            -- Added by this same file: linked once the student is made (students go first).
            v_pending := v_pending || v_child;
          else
            v_err := format('There is no student with the number %s at this school or in this file.', left(v_child, 20));
            exit;
          end if;
        end loop;
        if v_err is not null then
          v_errors := v_errors || jsonb_build_object('row', i, 'field', 'children', 'message', v_err);
          v_err := null;
          continue;
        end if;
        if cardinality(v_children) + cardinality(v_pending) = 0 then
          v_errors := v_errors || jsonb_build_object('row', i, 'field', 'children', 'message', 'Add the student number of at least one child.');
          continue;
        end if;
      end if;
    end if;

    if v_login is not null and v_login = any (v_seen) then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email', 'message', 'This person is in the list twice.');
      continue;
    end if;
    if v_login is not null and exists (select 1 from auth.users u where lower(u.email) = v_login) then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email',
        'message', 'This person already has an account. Give them a new set-up code from People instead.');
      continue;
    end if;
    if v_login is not null then v_seen := v_seen || v_login; end if;
    v_plan := v_plan || jsonb_build_object('row', i, 'kind', v_kind, 'login', v_login, 'first', v_first, 'last', v_last,
      'phone', v_phone, 'number', v_number, 'class', v_class, 'class_name', v_class_name, 'children', to_jsonb(v_children), 'pending', to_jsonb(v_pending), 'rel', v_rel);
  end loop;

  if jsonb_array_length(v_errors) > 0 then
    return jsonb_build_object('ok', false, 'errors', v_errors);
  end if;

  -- Students first, then everyone else, so a parent's new child exists before the parent is linked.
  for p in select x from jsonb_array_elements(v_plan) x order by (x ->> 'kind') <> 'student', (x ->> 'row')::int loop
    v_id := gen_random_uuid();
    v_code := case when p ->> 'login' is not null then private.new_setup_code() end;
    insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, phone, student_number, class_id,
                                        children, child_numbers, relationship, code_hash, source, expires_at, created_by)
    values (v_id, p_school, (p ->> 'kind')::public.member_role, p ->> 'login', p ->> 'first', p ->> 'last', p ->> 'phone',
            p ->> 'number', (p ->> 'class')::uuid,
            coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(p -> 'children') x), '{}'),
            coalesce((select array_agg(x) from jsonb_array_elements_text(p -> 'pending') x), '{}'),
            (p ->> 'rel')::public.guardian_relationship, case when v_code is not null then private.setup_code_hash(v_id, v_code) end, p_source, v_expires, v_uid);
    v_out := v_out || jsonb_build_object('setup_id', v_id, 'row', (p ->> 'row')::int, 'kind', p ->> 'kind',
      'name', (p ->> 'first') || ' ' || (p ->> 'last'), 'login', p ->> 'login',
      'student_number', p ->> 'number', 'class', p ->> 'class_name',
      'code', case when v_code is not null then substr(v_code, 1, 5) || '-' || substr(v_code, 6, 5) end,
      'expires_at', case when v_code is not null then v_expires end, 'no_email', v_code is null);
  end loop;
  perform private.audit('create', p_school, 'account_setups', null, null,
    jsonb_build_object('people', jsonb_array_length(v_out), 'source', p_source),
    format('Set-up codes made for %s %s', jsonb_array_length(v_out), case when jsonb_array_length(v_out) = 1 then 'person' else 'people' end));
  return jsonb_build_object('ok', true, 'accounts', v_out);
end;
$$;

-- Finishes one row of an import (service key, from `create_accounts`).
-- A student with no sign-in email (p_user null) gets only the school record.
create or replace function public.accounts_finish(p_setup uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_s private.account_setups; v_demo boolean; v_student uuid; v_child uuid; v_number text;
begin
  select * into v_s from private.account_setups where id = p_setup and user_id is null and voided_at is null and made_student is null for update;
  if not found then perform private.fail('not_found'); end if;
  if v_s.login_email is null then
    if p_user is not null or v_s.kind <> 'student' then perform private.fail('invalid_input', 'The account does not match.'); end if;
    if exists (select 1 from public.students s where s.school_id = v_s.school_id and s.student_number = v_s.student_number and s.deleted_at is null) then
      perform private.fail('conflict', 'This student is already on the school list.');
    end if;
    insert into public.students (school_id, student_number, first_name, last_name, class_id)
    values (v_s.school_id, v_s.student_number, v_s.first_name, v_s.last_name, v_s.class_id)
    returning id into v_student;
    update private.account_setups set made_student = v_student where id = p_setup;
    return jsonb_build_object('user_id', null, 'kind', v_s.kind, 'student_id', v_student);
  end if;
  if p_user is null or not exists (select 1 from auth.users u where u.id = p_user and lower(u.email) = v_s.login_email) then
    perform private.fail('invalid_input', 'The account does not match.');
  end if;
  select is_demo into v_demo from public.schools where id = v_s.school_id;
  insert into public.profiles (id, first_name, last_name, phone, email, is_demo)
  values (p_user, v_s.first_name, v_s.last_name, v_s.phone, v_s.login_email, coalesce(v_demo, false))
  on conflict (id) do nothing;
  insert into public.memberships (user_id, school_id, role, created_by)
  values (p_user, v_s.school_id, v_s.kind, v_s.created_by);
  if v_s.kind = 'student' then
    select s.id into v_student from public.students s
     where s.school_id = v_s.school_id and s.student_number = v_s.student_number and s.user_id is null for update;
    if v_student is null then
      insert into public.students (school_id, student_number, first_name, last_name, class_id, user_id)
      values (v_s.school_id, v_s.student_number, v_s.first_name, v_s.last_name, v_s.class_id, p_user)
      returning id into v_student;
      update private.account_setups set made_student = v_student where id = p_setup;
    else
      update public.students set user_id = p_user, class_id = coalesce(v_s.class_id, class_id) where id = v_student;
    end if;
  elsif v_s.kind = 'parent' then
    -- Children added by the same file were made just before (students go first).
    foreach v_number in array v_s.child_numbers loop
      select s.id into v_child from public.students s
       where s.school_id = v_s.school_id and s.student_number = v_number and s.deleted_at is null;
      if v_child is null then perform private.fail('not_found', 'A child in this file was not added.'); end if;
      v_s.children := v_s.children || v_child;
    end loop;
    foreach v_child in array v_s.children loop
      insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, verified_by)
      values (v_s.school_id, v_child, p_user, coalesce(v_s.relationship, 'guardian'), now(), v_s.created_by);
    end loop;
  end if;
  update private.account_setups set user_id = p_user where id = p_setup;
  return jsonb_build_object('user_id', p_user, 'kind', v_s.kind);
end;
$$;
revoke all on function public.accounts_finish(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accounts_finish(uuid, uuid) to service_role;

-- A student's set-up code can now go by email too: they sign in with one.
create or replace function public.setup_code_for_email(p_setup uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s private.account_setups;
begin
  select * into v_s from private.account_setups where id = p_setup;
  if v_s.id is null or not rls.is_admin(v_s.school_id) then perform private.fail('not_allowed'); end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('setup_code_email', v_uid::text, 60, interval '1 hour');
  if v_s.login_email is null or v_s.login_email like '%.invalid' then
    perform private.fail('invalid_input', 'This person has no sign-in email yet. Add one from People first.');
  end if;
  if v_s.user_id is null or v_s.used_at is not null or v_s.voided_at is not null or v_s.expires_at <= now()
     or v_s.code_hash is distinct from private.setup_code_hash(v_s.id, p_code) then
    perform private.fail('not_allowed', 'This code cannot be sent. Make a new code from People.');
  end if;
  perform private.audit('update', v_s.school_id, 'account_setups', v_s.id::text, null, jsonb_build_object('sent_by', 'email'),
    'Set-up code sent by email');
  return jsonb_build_object('email', v_s.login_email, 'first_name', v_s.first_name,
    'school', (select name from public.schools where id = v_s.school_id), 'expires_at', v_s.expires_at);
end;
$$;
revoke all on function public.setup_code_for_email(uuid, text) from public, anon;
grant execute on function public.setup_code_for_email(uuid, text) to authenticated;

-- A new code for a student with no sign-in account gets a plain answer.
create or replace function public.people_new_setup_code(p_school uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_kind public.member_role; v_email text; v_p public.profiles;
        v_id uuid := gen_random_uuid(); v_code text := private.new_setup_code(); v_expires timestamptz := now() + interval '7 days';
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('create_accounts', v_uid::text, 20, interval '1 hour');
  if exists (select 1 from public.students s where s.id = p_user and s.school_id = p_school and s.user_id is null) then
    perform private.fail('not_found', 'This student has no sign-in email yet. Add one with "Add a student".');
  end if;
  -- The People lists give a staff membership id, a student id or a parent's id: all lead to one account.
  p_user := coalesce((select m.user_id from public.memberships m where m.id = p_user and m.school_id = p_school),
                     (select s.user_id from public.students s where s.id = p_user and s.school_id = p_school),
                     p_user);
  if p_user = v_uid then perform private.fail('not_allowed', 'Use "Forgot your password?" for your own account.'); end if;
  select m.role into v_kind from public.memberships m
   where m.user_id = p_user and m.school_id = p_school and m.deleted_at is null and m.role in ('parent', 'student', 'teacher', 'school_admin')
   order by (m.role = 'school_admin') desc limit 1;
  if v_kind is null then perform private.fail('not_found'); end if;
  select lower(u.email) into v_email from auth.users u where u.id = p_user;
  if v_email like '%.students.scholarhelm.invalid' then
    perform private.fail('invalid_input', 'Students now sign in with an email. Add this student again with their email.');
  end if;
  select * into v_p from public.profiles where id = p_user;
  update private.account_setups set voided_at = now() where user_id = p_user and used_at is null and voided_at is null;
  insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, user_id, code_hash, source, expires_at, created_by)
  values (v_id, p_school, v_kind, v_email, v_p.first_name, v_p.last_name, p_user, private.setup_code_hash(v_id, v_code), 'new_code', v_expires, v_uid);
  perform private.audit('update', p_school, 'account_setups', v_id::text, null, null, 'New set-up code made');
  return jsonb_build_object('setup_id', v_id, 'name', v_p.first_name || ' ' || v_p.last_name, 'login', v_email,
                            'code', substr(v_code, 1, 5) || '-' || substr(v_code, 6, 5), 'expires_at', v_expires);
end;
$$;
revoke all on function public.people_new_setup_code(uuid, uuid) from public, anon;
grant execute on function public.people_new_setup_code(uuid, uuid) to authenticated;

-- People: a fifth column, has_login (students only: whether they have a
-- sign-in account; null for staff and parents, who always do). The list is
-- still read through the logged wrapper (20261215000700): the body lives in
-- private.people_directory_unlogged, and public.people_directory counts the
-- read and logs the number of rows.
drop function if exists public.people_directory(uuid, text, text);
drop function if exists private.people_directory_unlogged(uuid, text, text);
create function private.people_directory_unlogged(p_school uuid, p_kind text, p_search text default null)
returns table (id uuid, name text, detail text, extra text, has_login boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare v_q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_kind not in ('students', 'staff', 'parents') then perform private.fail('invalid_input', 'Choose students, staff or parents.'); end if;
  if v_q is not null and char_length(v_q) > 60 then perform private.fail('invalid_input', 'Search is too long.'); end if;

  if p_kind = 'students' then
    return query
      select s.id, s.last_name || ', ' || coalesce(s.preferred_name, s.first_name),
             coalesce(c.name, 'No class') || ' · ' || s.student_number,
             (select count(*)::text from public.guardian_links g where g.student_id = s.id and g.deleted_at is null),
             (s.user_id is not null and not exists (select 1 from auth.users u where u.id = s.user_id and u.email like '%.students.scholarhelm.invalid'))
        from public.students s left join public.classes c on c.id = s.class_id
       where s.school_id = p_school and s.deleted_at is null
         and (v_q is null or s.first_name ilike '%' || v_q || '%' or s.last_name ilike '%' || v_q || '%'
              or s.student_number ilike '%' || v_q || '%')
       order by c.name nulls last, s.last_name, s.first_name limit 200;
  elsif p_kind = 'staff' then
    return query
      select m.id, p.last_name || ', ' || p.first_name,
             coalesce(m.title, initcap(replace(m.role::text, '_', ' '))),
             nullif(array_to_string(array(select initcap(replace(x::text, '_', ' ')) from unnest(m.capabilities) x), ', '), ''),
             null::boolean
        from public.memberships m join public.profiles p on p.id = m.user_id
       where m.school_id = p_school and m.deleted_at is null and m.active
         and m.role in ('teacher', 'school_admin', 'driver')
         and (v_q is null or p.first_name ilike '%' || v_q || '%' or p.last_name ilike '%' || v_q || '%')
       order by m.role, p.last_name, p.first_name limit 200;
  else
    return query
      select p.id, p.last_name || ', ' || p.first_name,
             string_agg(distinct coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name, ', '),
             p.phone, null::boolean
        from public.guardian_links g
        join public.profiles p on p.id = g.guardian_user_id
        join public.students s on s.id = g.student_id and s.deleted_at is null
       where g.school_id = p_school and g.deleted_at is null
         and (v_q is null or p.first_name ilike '%' || v_q || '%' or p.last_name ilike '%' || v_q || '%')
       group by p.id, p.last_name, p.first_name, p.phone
       order by p.last_name, p.first_name limit 200;
  end if;
end;
$$;
revoke all on function private.people_directory_unlogged(uuid, text, text) from public, anon, authenticated;

create function public.people_directory(p_school uuid, p_kind text, p_search text default null)
returns table (id uuid, name text, detail text, extra text, has_login boolean)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_n bigint;
begin
  perform private.count_read();
  return query select * from private.people_directory_unlogged(p_school, p_kind, p_search);
  get diagnostics v_n = row_count;
  perform private.log_list('people_directory', p_school, v_n::int);
end;
$$;
revoke all on function public.people_directory(uuid, text, text) from public, anon;
grant execute on function public.people_directory(uuid, text, text) to authenticated;

-- The sign-in hook (security v3, feature 4), now with two more refusals:
-- * an old student-number account (hidden ".students.scholarhelm.invalid"
--   address) gets no token by any route: students sign in with an email;
-- * a Google or Apple sign-in for an account with no school profile is
--   refused, so an unknown Google account never gets in, even if new
--   sign-ups were ever switched on by mistake.
create or replace function private.hook_custom_access_token(event jsonb)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_user uuid; v_email text; v_method text := coalesce(event ->> 'authentication_method', '');
begin
  begin
    v_user := (event ->> 'user_id')::uuid;
  exception when others then
    v_user := null;
  end;
  select email into v_email from auth.users where id = v_user;
  if v_email like '%.students.scholarhelm.invalid' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403,
      'message', 'Students now sign in with an email. Ask your school to add your email.'));
  end if;
  if v_method = 'oauth' and not exists (select 1 from public.profiles p where p.id = v_user) then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403,
      'message', 'This account is not linked to a school account yet. Ask your school to add this email.'));
  end if;
  if v_method = 'password' then
    if private.active_lock(private.sign_in_subject(v_email), v_user) is not null then
      return jsonb_build_object('error', jsonb_build_object('http_code', 429,
        'message', 'This account is locked for a short time after too many wrong passwords.'));
    end if;
  end if;
  return jsonb_build_object('claims', event -> 'claims');
end;
$$;
revoke execute on function private.hook_custom_access_token(jsonb) from public, anon, authenticated;
do $$
begin
  grant execute on function private.hook_custom_access_token(jsonb) to supabase_auth_admin;
exception when undefined_object then
  raise notice 'supabase_auth_admin not found: grant the hook by hand on the hosted project';
end;
$$;
