-- Step 4c (owner, Wednesday 16 December 2026, "whats not done yet do them"):
-- Jamaica's 658 area code is accepted alongside 876 in phone numbers.
-- 658 has been an overlay of 876 since 2018, so a Jamaican mobile can be
-- +1 658 as well as +1 876.
--
-- private.jamaica_phone tidies what was typed (spaces, dashes, dots,
-- brackets; a missing +1) and returns it as +1XXXXXXXXXX, or the tidied
-- text unchanged so the caller can refuse it. people_import_prepare is
-- the same as in 20261216001200 except for its phone lines.

create or replace function private.jamaica_phone(p_phone text)
returns text language sql immutable set search_path = ''
as $$
  select case
    when v ~ '^1(876|658)[0-9]{7}$' then '+' || v
    when v ~ '^(876|658)[0-9]{7}$' then '+1' || v
    else v end
  from (select nullif(regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g'), '') as v) x
$$;
revoke all on function private.jamaica_phone(text) from public, anon, authenticated;

alter table private.account_setups drop constraint if exists account_setups_phone_check;
alter table private.account_setups add constraint account_setups_phone_check check (phone is null or phone ~ '^\+1(876|658)[0-9]{7}$');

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
