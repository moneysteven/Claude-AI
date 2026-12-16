-- ScholarHelm JA - step 4 (16 December 2026): creating accounts with
-- one-time set-up codes, and the people import.
--
-- There is no public sign-up, and making a Supabase Auth account needs
-- the service key, which never goes in the browser (decision 10). So:
--   1. The school admin (with a fresh sign-in) sends people to the
--      `create_accounts` Edge Function. It calls people_import_prepare
--      AS THE ADMIN: every rule is checked here, and nothing is written
--      unless every row is right.
--   2. For each person a one-time set-up code is made: 10 letters and
--      numbers (shown as XXXXX-XXXXX), valid for 7 days, stored only as a
--      salted SHA-256 hash. The code goes back to the admin once, to hand
--      over in person or on a printed slip (no email or SMS service, Q33).
--   3. The Edge Function makes the Auth account with no password (service
--      key) and calls accounts_finish (service key only), which adds the
--      profile, the membership, and the student record or the links to a
--      parent's children.
--   4. The person opens the set-up page, types the code and a 15-character
--      password. The `set-up` Edge Function checks the code with
--      setup_code_check (growing waits; the fifth wrong code in a row
--      voids it: "ask the school for a new code"), sets the password and
--      marks the code used.
--   5. people_new_setup_code gives a new code to someone who forgot their
--      password (until an email service exists). It takes the account id,
--      or the staff membership id or student id the People lists show.
-- Spreadsheet safety: each column has its own format. Phone numbers must
-- be +1876 and seven digits (schema check 17); only the free-text columns
-- (names) refuse cells that start with = + - @, a tab or a carriage return.

create table private.account_setups (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  kind public.member_role not null check (kind in ('parent', 'student', 'teacher', 'school_admin')),
  login_email text not null check (login_email = lower(login_email) and char_length(login_email) between 6 and 254),
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name text not null check (char_length(last_name) between 1 and 60),
  phone text check (phone is null or phone ~ '^\+1876[0-9]{7}$'),
  student_number text,
  class_id uuid references public.classes(id),
  children uuid[] not null default '{}',
  relationship public.guardian_relationship,
  user_id uuid references auth.users(id) on delete cascade,
  code_hash text not null,
  source text not null check (source in ('invite', 'import', 'new_code')),
  expires_at timestamptz not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  voided_at timestamptz
);
create index account_setups_login on private.account_setups (login_email, created_at desc);
alter table private.account_setups enable row level security;

-- A code: 10 characters from 31 that cannot be mixed up (no 0, O, 1, I, L).
create or replace function private.new_setup_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare v_alpha text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; v_bytes bytea := extensions.gen_random_bytes(10); v text := '';
begin
  for i in 0..9 loop v := v || substr(v_alpha, 1 + get_byte(v_bytes, i) % 31, 1); end loop;
  return v;
end;
$$;

create or replace function private.setup_code_hash(p_setup uuid, p_code text)
returns text language sql immutable set search_path = ''
as $$ select encode(extensions.digest(p_setup::text || ':' || upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex') $$;

-- The hidden sign-in address of a student (app/src/lib/studentEmail.ts).
create or replace function private.student_login(p_short_code text, p_number text)
returns text language sql immutable set search_path = ''
as $$ select lower(p_number) || '@' || lower(p_short_code) || '.students.scholarhelm.invalid' $$;

revoke all on function private.new_setup_code(), private.setup_code_hash(uuid, text), private.student_login(text, text)
  from public, anon, authenticated;

-- ---------------------------------------------------------------
-- 1. Check every row and make the codes (as the school admin)
-- ---------------------------------------------------------------
-- p_people: [{kind, first_name, last_name, email?, phone?, student_number?,
--             class?, children?, relationship?}, ...] (1 to 300 rows).
-- kind: parent, student, teacher or school_admin. children: the student
-- numbers of a parent's children, separated by ; or a JSON list.
-- Returns {ok: false, errors: [{row, field, message}]} and writes nothing,
-- or {ok: true, accounts: [{setup_id, row, kind, name, login, code,
-- expires_at, class}]}: each code is shown this once.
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

    v_email := null; v_number := null; v_class := null; v_class_name := null; v_children := '{}'; v_rel := null;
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
          if v_child_id is null then
            v_err := format('There is no student with the number %s at this school.', left(v_child, 20));
            exit;
          end if;
          v_children := v_children || v_child_id;
        end loop;
        if v_err is not null then
          v_errors := v_errors || jsonb_build_object('row', i, 'field', 'children', 'message', v_err);
          v_err := null;
          continue;
        end if;
        if cardinality(v_children) = 0 then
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
      'phone', v_phone, 'number', v_number, 'class', v_class, 'class_name', v_class_name, 'children', to_jsonb(v_children), 'rel', v_rel);
  end loop;

  if jsonb_array_length(v_errors) > 0 then
    return jsonb_build_object('ok', false, 'errors', v_errors);
  end if;

  for p in select * from jsonb_array_elements(v_plan) loop
    v_id := gen_random_uuid();
    v_code := private.new_setup_code();
    insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, phone, student_number, class_id,
                                        children, relationship, code_hash, source, expires_at, created_by)
    values (v_id, p_school, (p ->> 'kind')::public.member_role, p ->> 'login', p ->> 'first', p ->> 'last', p ->> 'phone',
            p ->> 'number', (p ->> 'class')::uuid,
            coalesce((select array_agg(x::uuid) from jsonb_array_elements_text(p -> 'children') x), '{}'),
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

-- ---------------------------------------------------------------
-- 2. After the Edge Function made the Auth account (service key only)
-- ---------------------------------------------------------------
create or replace function public.accounts_finish(p_setup uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_s private.account_setups; v_demo boolean; v_student uuid; v_child uuid;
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
      values (v_s.school_id, v_s.student_number, v_s.first_name, v_s.last_name, v_s.class_id, p_user);
    else
      update public.students set user_id = p_user, class_id = coalesce(v_s.class_id, class_id) where id = v_student;
    end if;
  elsif v_s.kind = 'parent' then
    foreach v_child in array v_s.children loop
      insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at, verified_by)
      values (v_s.school_id, v_child, p_user, coalesce(v_s.relationship, 'guardian'), now(), v_s.created_by);
    end loop;
  end if;
  update private.account_setups set user_id = p_user where id = p_setup;
  return jsonb_build_object('user_id', p_user, 'kind', v_s.kind);
end;
$$;

-- The Auth account could not be made: the code never works.
create or replace function public.accounts_cancel(p_setup uuid)
returns void language sql security definer set search_path = ''
as $$ update private.account_setups set voided_at = now() where id = p_setup and user_id is null $$;

-- ---------------------------------------------------------------
-- 3. The set-up page (service key only, through the `set-up` function)
-- ---------------------------------------------------------------
-- The same answer for an unknown address and a wrong code. Growing waits
-- per address (1, 2, 4 ... s, at most 15 minutes, never a hard lock); the
-- fifth wrong code in a row voids the code, and the school gives a new one.
create or replace function public.setup_code_check(p_login text, p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_login text := lower(btrim(coalesce(p_login, ''))); v_wait int; v_s private.account_setups; v_try jsonb;
begin
  if char_length(v_login) not between 3 and 254 then perform private.fail('invalid_input'); end if;
  v_wait := private.code_try_wait('setup', v_login);
  if v_wait > 0 then return jsonb_build_object('ok', false, 'wait_seconds', v_wait); end if;
  select * into v_s from private.account_setups
   where login_email = v_login and user_id is not null and used_at is null and voided_at is null and expires_at > now()
   order by created_at desc limit 1 for update;
  if found and v_s.code_hash = private.setup_code_hash(v_s.id, p_code) then
    perform private.code_try_ok('setup', v_login);
    return jsonb_build_object('ok', true, 'setup_id', v_s.id, 'user_id', v_s.user_id, 'kind', v_s.kind);
  end if;
  v_try := private.code_try_failed('setup', v_login);
  if (v_try ->> 'new_code_needed')::boolean then
    update private.account_setups set voided_at = now()
     where login_email = v_login and used_at is null and voided_at is null;
  end if;
  return jsonb_build_object('ok', false, 'new_code_needed', (v_try ->> 'new_code_needed')::boolean,
                            'wait_seconds', (v_try ->> 'wait_seconds')::int);
end;
$$;

create or replace function public.setup_code_used(p_setup uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_s private.account_setups;
begin
  update private.account_setups set used_at = now() where id = p_setup and used_at is null returning * into v_s;
  if not found then perform private.fail('not_found'); end if;
  -- Any other code for the same person stops working too.
  update private.account_setups set voided_at = now() where user_id = v_s.user_id and used_at is null and voided_at is null;
  insert into public.audit_log (school_id, actor_user_id, actor_role, action, table_name, row_id, note)
  values (v_s.school_id, v_s.user_id, 'system', 'update', 'account_setups', v_s.id::text, 'Set-up code used: password set');
end;
$$;

-- The parish and school picker: the schools on ScholarHelm JA in one parish.
create or replace function public.school_directory(p_parish public.parish)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'short_code', s.short_code, 'school_type', s.school_type,
                                               'primary', s.school_type in ('primary', 'infant', 'prep'), 'is_demo', s.is_demo)
                            order by s.name), '[]'::jsonb)
    from public.schools s where s.parish = p_parish and s.deleted_at is null
$$;

-- How many schools each parish has (for the parish list).
create or replace function public.parish_school_counts()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(parish, n), '{}'::jsonb)
    from (select s.parish, count(*) as n from public.schools s where s.deleted_at is null group by s.parish) q
$$;

-- ---------------------------------------------------------------
-- 4. A new set-up code for someone who forgot their password
-- ---------------------------------------------------------------
create or replace function public.people_new_setup_code(p_school uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_kind public.member_role; v_email text; v_p public.profiles;
        v_id uuid := gen_random_uuid(); v_code text := private.new_setup_code(); v_expires timestamptz := now() + interval '7 days';
begin
  if p_school is null or not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  perform private.require_fresh_sign_in();
  perform private.hit_rate_limit('create_accounts', v_uid::text, 20, interval '1 hour');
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
  select * into v_p from public.profiles where id = p_user;
  update private.account_setups set voided_at = now() where user_id = p_user and used_at is null and voided_at is null;
  insert into private.account_setups (id, school_id, kind, login_email, first_name, last_name, user_id, code_hash, source, expires_at, created_by)
  values (v_id, p_school, v_kind, v_email, v_p.first_name, v_p.last_name, p_user, private.setup_code_hash(v_id, v_code), 'new_code', v_expires, v_uid);
  perform private.audit('update', p_school, 'account_setups', v_id::text, null, null, 'New set-up code made');
  return jsonb_build_object('setup_id', v_id, 'name', v_p.first_name || ' ' || v_p.last_name, 'login', v_email,
                            'code', substr(v_code, 1, 5) || '-' || substr(v_code, 6, 5), 'expires_at', v_expires);
end;
$$;

revoke all on function public.people_import_prepare(uuid, jsonb, text), public.people_new_setup_code(uuid, uuid) from public, anon;
grant execute on function public.people_import_prepare(uuid, jsonb, text), public.people_new_setup_code(uuid, uuid) to authenticated;
revoke all on function public.accounts_finish(uuid, uuid), public.accounts_cancel(uuid), public.setup_code_check(text, text),
  public.setup_code_used(uuid), public.school_directory(public.parish), public.parish_school_counts() from public, anon, authenticated;
grant execute on function public.accounts_finish(uuid, uuid), public.accounts_cancel(uuid), public.setup_code_check(text, text),
  public.setup_code_used(uuid), public.school_directory(public.parish), public.parish_school_counts() to service_role;
