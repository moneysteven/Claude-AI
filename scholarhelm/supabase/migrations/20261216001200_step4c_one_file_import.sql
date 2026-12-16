-- Step 4c (owner, Wednesday 16 December 2026, "whats not done yet do them"):
-- parents and their children in one import file.
--
-- A parent row may name a child (by student number) who is added by a
-- student row in the same file. The whole file is still checked before
-- anything is made; students are made first, then parents, and the
-- parent is linked to the new child. If any account in the import cannot
-- be made, the `create_accounts` Edge Function undoes every account it
-- made in that call (`accounts_undo`), so an import is all or nothing.

alter table private.account_setups
  add column child_numbers text[] not null default '{}',
  add column made_student uuid references public.students(id) on delete set null;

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
  v_file_numbers text[] := '{}'; v_pending text[];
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

    -- Phone: its own format, +1876 and seven digits (spaces and dashes are fine).
    v_phone := nullif(regexp_replace(coalesce(v_row ->> 'phone', ''), '[\s().-]', '', 'g'), '');
    if v_phone is not null and v_phone ~ '^1876[0-9]{7}$' then v_phone := '+' || v_phone; end if;
    if v_phone is not null and v_phone ~ '^876[0-9]{7}$' then v_phone := '+1' || v_phone; end if;
    if v_phone is not null and v_phone !~ '^\+1876[0-9]{7}$' then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'phone', 'message', 'Phone numbers must be +1876 and 7 digits, for example +1 876 555 0123.');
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
      if exists (select 1 from public.students s where s.school_id = p_school and s.student_number = v_number and s.user_id is not null) then
        v_errors := v_errors || jsonb_build_object('row', i, 'field', 'student_number', 'message', 'This student already has an account. Give them a new set-up code from People instead.');
        continue;
      end if;
      v_login := private.student_login(v_short, v_number);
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

    if v_login = any (v_seen) then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', 'email', 'message', 'This person is in the list twice.');
      continue;
    end if;
    if exists (select 1 from auth.users u where lower(u.email) = v_login) then
      v_errors := v_errors || jsonb_build_object('row', i, 'field', case when v_kind = 'student' then 'student_number' else 'email' end,
        'message', 'This person already has an account. Give them a new set-up code from People instead.');
      continue;
    end if;
    v_seen := v_seen || v_login;
    v_plan := v_plan || jsonb_build_object('row', i, 'kind', v_kind, 'login', v_login, 'first', v_first, 'last', v_last,
      'phone', v_phone, 'number', v_number, 'class', v_class, 'class_name', v_class_name, 'children', to_jsonb(v_children), 'pending', to_jsonb(v_pending), 'rel', v_rel);
  end loop;

  if jsonb_array_length(v_errors) > 0 then
    return jsonb_build_object('ok', false, 'errors', v_errors);
  end if;

  -- Students first, then everyone else, so a parent's new child exists before the parent is linked.
  for p in select x from jsonb_array_elements(v_plan) x order by (x ->> 'kind') <> 'student', (x ->> 'row')::int loop
    v_id := gen_random_uuid();
    v_code := private.new_setup_code();
    insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, phone, student_number, class_id,
                                        children, child_numbers, relationship, code_hash, source, expires_at, created_by)
    values (v_id, p_school, (p ->> 'kind')::public.member_role, p ->> 'login', p ->> 'first', p ->> 'last', p ->> 'phone',
            p ->> 'number', (p ->> 'class')::uuid,
            coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(p -> 'children') x), '{}'),
            coalesce((select array_agg(x) from jsonb_array_elements_text(p -> 'pending') x), '{}'),
            (p ->> 'rel')::public.guardian_relationship, private.setup_code_hash(v_id, v_code), p_source, v_expires, v_uid);
    v_out := v_out || jsonb_build_object('setup_id', v_id, 'row', (p ->> 'row')::int, 'kind', p ->> 'kind',
      'name', (p ->> 'first') || ' ' || (p ->> 'last'), 'login', p ->> 'login',
      'student_number', p ->> 'number', 'class', p ->> 'class_name',
      'code', substr(v_code, 1, 5) || '-' || substr(v_code, 6, 5), 'expires_at', v_expires);
  end loop;
  perform private.audit('create', p_school, 'account_setups', null, null,
    jsonb_build_object('people', jsonb_array_length(v_out), 'source', p_source),
    format('Set-up codes made for %s %s', jsonb_array_length(v_out), case when jsonb_array_length(v_out) = 1 then 'person' else 'people' end));
  return jsonb_build_object('ok', true, 'accounts', v_out);
end;
$$;

create or replace function public.accounts_finish(p_setup uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_s private.account_setups; v_demo boolean; v_student uuid; v_child uuid; v_number text;
begin
  select * into v_s from private.account_setups where id = p_setup and user_id is null and voided_at is null for update;
  if not found then perform private.fail('not_found'); end if;
  if not exists (select 1 from auth.users u where u.id = p_user and lower(u.email) = v_s.login_email) then
    perform private.fail('invalid_input', 'The account does not match.');
  end if;
  select is_demo into v_demo from public.schools where id = v_s.school_id;
  insert into public.profiles (id, first_name, last_name, phone, email, is_demo)
  values (p_user, v_s.first_name, v_s.last_name, v_s.phone, case when v_s.kind = 'student' then null else v_s.login_email end, coalesce(v_demo, false))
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

-- Undo one account made by an import that could not finish (service key
-- only, from `create_accounts`). Removes the links, the membership and a
-- student record this set-up made; the Edge Function then deletes the
-- sign-in account itself. Each removal is in the audit log.
create or replace function public.accounts_undo(p_setup uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_s private.account_setups;
begin
  select * into v_s from private.account_setups where id = p_setup for update;
  if not found then perform private.fail('not_found'); end if;
  if v_s.used_at is not null then perform private.fail('conflict', 'This account is already in use.'); end if;
  if v_s.user_id is not null then
    delete from public.guardian_links where guardian_user_id = v_s.user_id;
    delete from public.memberships where user_id = v_s.user_id;
    update public.students set user_id = null where user_id = v_s.user_id;
  end if;
  if v_s.made_student is not null then
    delete from public.guardian_links where student_id = v_s.made_student;
    delete from public.students where id = v_s.made_student;
  end if;
  update private.account_setups set voided_at = now(), user_id = null, made_student = null where id = p_setup;
end;
$$;

revoke all on function public.accounts_undo(uuid) from public, anon, authenticated;
grant execute on function public.accounts_undo(uuid) to service_role;
