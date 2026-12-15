-- ScholarHelm JA - Step 3 (locks and keys), part 3 of 4: records watch,
-- read limits and size limits.
--
-- 1. "Opening a record" means opening one student's detail: marks,
--    attendance, incidents or profile. That is served only through
--    open_student_record(student), called by POST, which writes each
--    opening into the append-only log and counts it.
-- 2. The browser roles can no longer read the detail tables directly
--    (marks, attendance_marks, incidents, and the date of birth in
--    students). Lists of them go through capped list functions.
-- 3. When one account opens more than 60 different students' records in
--    10 minutes (GUESS), the school admin AND the platform owner get an
--    alert. The admin is told too, in case the admin is the one doing it.
-- 4. Reads are counted per person inside the record and list functions:
--    600 a minute (GUESS).
-- 5. Request size: any request body over 1 MB is refused before it
--    reaches a function (text lengths and row caps stay inside each
--    function, as before).
--
-- How the detail is still read safely: a role `scholarhelm_record_reader`
-- that cannot sign in and that the API cannot switch to. It has the
-- rights of a signed-in user plus SELECT on the detail tables, and the
-- same row rules (RLS) apply to it, because it is not the owner of the
-- tables. Only functions owned by it run as it: the data parts of the
-- record and list functions (schema `records`, not exposed to the API),
-- and the three home screens that count attendance and incidents.

-- ---------------------------------------------------------------
-- 0. The reader role and its schema
-- ---------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'scholarhelm_record_reader') then
    create role scholarhelm_record_reader nologin inherit;
  end if;
end;
$$;
grant authenticated to scholarhelm_record_reader;
grant scholarhelm_record_reader to postgres;

create schema records;
revoke all on schema records from public;
grant usage, create on schema records to scholarhelm_record_reader;

-- The detail tables: only the reader role reads them.
revoke select on public.marks, public.attendance_marks, public.incidents from authenticated, anon;
grant select on public.marks, public.attendance_marks, public.incidents to scholarhelm_record_reader;
-- The per-term attendance view reads attendance_marks as the caller.
revoke select on public.attendance_summary from authenticated, anon;
grant select on public.attendance_summary to scholarhelm_record_reader;

-- Student profile: every column except the date of birth stays readable
-- for lists; the date of birth only through open_student_record.
revoke select on public.students from authenticated, anon;
grant select (id, school_id, student_number, first_name, last_name, preferred_name, class_id, user_id,
              status, enrolled_on, left_on, version, created_at, updated_at, deleted_at)
  on public.students to authenticated;
grant select on public.students to scholarhelm_record_reader;

-- The row rules on the detail tables stay as they are (to authenticated),
-- and apply to the reader role through its membership.

-- One rule on another table looked into attendance_marks: a family may
-- see a register when one of its marks is visible to them. That look
-- now runs as the reader role (with the same row rules).
create or replace function records.register_has_visible_mark(p_register uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.attendance_marks m where m.register_id = p_register) $$;
alter function records.register_has_visible_mark(uuid) owner to scholarhelm_record_reader;
grant usage on schema records to authenticated;
revoke all on function records.register_has_visible_mark(uuid) from public, anon;
grant execute on function records.register_has_visible_mark(uuid) to authenticated;

drop policy attendance_registers_read on public.attendance_registers;
create policy attendance_registers_read on public.attendance_registers for select to authenticated
  using (rls.teaches_class(class_id) or rls.is_admin(school_id) or records.register_has_visible_mark(id));

create index if not exists audit_log_actor_at on public.audit_log (actor_user_id, at desc);

-- ---------------------------------------------------------------
-- 1. The data parts (run as the reader role, row rules apply)
-- ---------------------------------------------------------------
create or replace function records.student_record(p_student uuid, p_parts text[])
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'student_id', p_student,
    'profile', case when 'profile' = any (p_parts) then (
        select jsonb_build_object('id', s.id, 'school_id', s.school_id, 'student_number', s.student_number,
                                  'first_name', s.first_name, 'last_name', s.last_name, 'preferred_name', s.preferred_name,
                                  'date_of_birth', s.date_of_birth, 'class_id', s.class_id, 'class', c.name, 'status', s.status)
          from public.students s left join public.classes c on c.id = s.class_id
         where s.id = p_student and s.deleted_at is null) end,
    'marks', case when 'marks' = any (p_parts) then coalesce((
        select jsonb_agg(x.j order by x.created_at desc) from (
          select a.created_at, jsonb_build_object(
                   'id', m.id, 'student_id', m.student_id, 'school_id', m.school_id, 'score', m.score, 'comment', m.comment,
                   'assessments', jsonb_build_object('title', a.title, 'kind', a.kind, 'max_score', a.max_score, 'created_at', a.created_at,
                                                     'class_subjects', jsonb_build_object('subjects', jsonb_build_object('name', sj.name)))) as j
            from public.marks m
            join public.assessments a on a.id = m.assessment_id and a.deleted_at is null
            left join public.class_subjects cs on cs.id = a.class_subject_id
            left join public.subjects sj on sj.id = cs.subject_id
           where m.student_id = p_student
           order by a.created_at desc limit 500) x), '[]'::jsonb) end,
    'attendance', case when 'attendance' = any (p_parts) then coalesce((
        select jsonb_agg(x.j order by x.d desc, x.sess) from (
          select r.register_date as d, r.session::text as sess,
                 jsonb_build_object('register_date', r.register_date, 'session', r.session, 'status', m.status) as j
            from public.attendance_marks m
            join public.attendance_registers r on r.id = m.register_id
           where m.student_id = p_student
           order by r.register_date desc limit 400) x), '[]'::jsonb) end,
    'incidents', case when 'incidents' = any (p_parts) then coalesce((
        select jsonb_agg(x.j order by x.at desc) from (
          select i.occurred_at as at,
                 jsonb_build_object('id', i.id, 'occurred_at', i.occurred_at, 'category', i.category, 'status', i.status,
                                    'description', i.description) as j
            from public.incidents i
           where i.student_id = p_student and i.deleted_at is null
           order by i.occurred_at desc limit 100) x), '[]'::jsonb) end)
$$;

create or replace function records.register_marks(p_register uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('student_id', x.student_id, 'status', x.status)), '[]'::jsonb)
    from (select m.student_id, m.status from public.attendance_marks m where m.register_id = p_register limit 200) x
$$;

create or replace function records.assessment_marks(p_assessment uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'student_id', x.student_id, 'score', x.score,
                                               'comment', x.comment, 'version', x.version)), '[]'::jsonb)
    from (select m.id, m.student_id, m.score, m.comment, m.version from public.marks m
           where m.assessment_id = p_assessment limit 300) x
$$;

create or replace function records.reported_incidents(p_user uuid, p_limit int)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'student_id', x.student_id, 'occurred_at', x.occurred_at,
                                               'category', x.category, 'status', x.status) order by x.occurred_at desc), '[]'::jsonb)
    from (select i.id, i.student_id, i.occurred_at, i.category, i.status from public.incidents i
           where i.reported_by = p_user and i.deleted_at is null
           order by i.occurred_at desc limit p_limit) x
$$;

alter function records.student_record(uuid, text[]) owner to scholarhelm_record_reader;
alter function records.register_marks(uuid) owner to scholarhelm_record_reader;
alter function records.assessment_marks(uuid) owner to scholarhelm_record_reader;
alter function records.reported_incidents(uuid, int) owner to scholarhelm_record_reader;
revoke all on function records.student_record(uuid, text[]), records.register_marks(uuid), records.assessment_marks(uuid),
  records.reported_incidents(uuid, int) from public, anon, authenticated;
grant usage on schema records to postgres;

-- The home screens count today's attendance and open incidents. They
-- keep their row rules by running as the reader role.
grant create on schema public to scholarhelm_record_reader;
alter function public.home_admin(uuid) security definer;
alter function public.home_family() security definer;
alter function public.home_teacher(uuid) security definer;
alter function public.home_admin(uuid) owner to scholarhelm_record_reader;
alter function public.home_family() owner to scholarhelm_record_reader;
alter function public.home_teacher(uuid) owner to scholarhelm_record_reader;
revoke create on schema public from scholarhelm_record_reader;
revoke all on function public.home_admin(uuid), public.home_family(), public.home_teacher(uuid) from public, anon;
grant execute on function public.home_admin(uuid), public.home_family(), public.home_teacher(uuid) to authenticated;

-- ---------------------------------------------------------------
-- 2. Read counting (600 a minute per person, GUESS)
-- ---------------------------------------------------------------
insert into private.rate_limit_rules (fn, max_hits, per) values ('reads', 600, interval '1 minute')
on conflict (fn) do nothing;

create or replace function private.count_read()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); r record;
begin
  select max_hits, per into r from private.rate_limit_rules where fn = 'reads';
  perform private.hit_rate_limit('reads', v_uid::text, coalesce(r.max_hits, 600), coalesce(r.per, interval '1 minute'));
  return v_uid;
end;
$$;

-- ---------------------------------------------------------------
-- 3. Opening one student's record
-- ---------------------------------------------------------------
create table private.record_watch_alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  school_id uuid,
  students_opened int not null,
  sent_at timestamptz not null default now()
);
create index record_watch_alerts_user on private.record_watch_alerts (user_id, sent_at desc);
alter table private.record_watch_alerts enable row level security;

create table private.record_watch_settings (
  id boolean primary key default true check (id),
  max_students int not null default 60 check (max_students > 0),
  per interval not null default interval '10 minutes'
);
insert into private.record_watch_settings default values;

-- After each opening: more than 60 different students in 10 minutes
-- sends one alert (at most one per 10 minutes per account) to the
-- school's admins and every platform operator.
create or replace function private.watch_record_opens(p_uid uuid, p_school uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_set private.record_watch_settings; n int; v_name text; v_who text;
begin
  select * into v_set from private.record_watch_settings where id;
  select count(distinct a.row_id) into n from public.audit_log a
   where a.actor_user_id = p_uid and a.action = 'record_open' and a.at > now() - v_set.per;
  if n <= v_set.max_students then return; end if;
  if exists (select 1 from private.record_watch_alerts w where w.user_id = p_uid and w.sent_at > now() - v_set.per) then return; end if;
  insert into private.record_watch_alerts (user_id, school_id, students_opened) values (p_uid, p_school, n);
  select coalesce(nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), ''), 'An account')
    into v_who from public.profiles p where p.id = p_uid;
  v_who := coalesce(v_who, 'An account');
  select s.name into v_name from public.schools s where s.id = p_school;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select distinct p_school, m.user_id, 'security_alert', 'Many student records opened',
         format('%s opened %s different students'' records in the last %s minutes. Check that this was expected.',
                v_who, n, extract(epoch from v_set.per)::int / 60),
         null
    from public.memberships m
   where m.school_id = p_school and m.role = 'school_admin' and m.active and m.deleted_at is null;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select null, o.user_id, 'security_alert', 'Many student records opened',
         format('An account at %s opened %s different students'' records in the last %s minutes.',
                coalesce(v_name, 'a school'), n, extract(epoch from v_set.per)::int / 60),
         null
    from public.platform_operators o;
  insert into public.audit_log (school_id, actor_user_id, actor_role, action, table_name, row_id, note)
  values (p_school, p_uid, 'system', 'security_alert', 'students', null,
          format('Alert: %s different students'' records opened in %s minutes', n, extract(epoch from v_set.per)::int / 60));
end;
$$;

-- p_parts: any of profile, marks, attendance, incidents (default all).
-- What each part holds follows the same row rules as before (a family
-- sees released marks only; families see no incident reports; and so on).
create or replace function public.open_student_record(p_student uuid, p_parts text[] default array['profile', 'marks', 'attendance', 'incidents'])
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.count_read(); v_school uuid;
begin
  if p_parts is null or cardinality(p_parts) not between 1 and 4
     or not (p_parts <@ array['profile', 'marks', 'attendance', 'incidents']) then
    perform private.fail('invalid_input', 'Ask for profile, marks, attendance or incidents.');
  end if;
  v_school := rls.school_of_student(p_student);
  if p_student is null or v_school is null or not rls.can_read_student(p_student) then
    perform private.fail('not_allowed');
  end if;
  perform private.audit('record_open', v_school, 'students', p_student::text, null, null,
                        'Opened: ' || array_to_string(p_parts, ', '));
  perform private.watch_record_opens(v_uid, v_school);
  return records.student_record(p_student, p_parts);
end;
$$;

-- ---------------------------------------------------------------
-- 4. Capped list functions (counted, not logged as openings)
-- ---------------------------------------------------------------
-- The marks of one register (teacher of the class, or the admin).
create or replace function public.register_marks(p_register uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform private.count_read();
  return records.register_marks(p_register);
end;
$$;

-- The marks of one assessment (teacher of the subject, or the admin).
create or replace function public.assessment_marks(p_assessment uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform private.count_read();
  return records.assessment_marks(p_assessment);
end;
$$;

-- Incidents the caller reported (newest first, at most 100).
create or replace function public.my_reported_incidents(p_limit int default 30)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.count_read();
begin
  return records.reported_incidents(v_uid, least(greatest(coalesce(p_limit, 30), 1), 100));
end;
$$;

revoke all on function public.open_student_record(uuid, text[]), public.register_marks(uuid), public.assessment_marks(uuid),
  public.my_reported_incidents(int) from public, anon;
grant execute on function public.open_student_record(uuid, text[]), public.register_marks(uuid), public.assessment_marks(uuid),
  public.my_reported_incidents(int) to authenticated;
revoke all on function private.count_read(), private.watch_record_opens(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- 5. Request size: bodies over 1 MB are refused for every request
-- ---------------------------------------------------------------
create or replace function api_guard.pre_request()
returns void language plpgsql security definer set search_path = ''
as $$
declare v_path text; v_fn text; v_subject text; r record; v_headers json; v_len text;
begin
  -- Size first: it needs no writes, so it also covers read-only requests.
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    v_headers := null;
  end;
  v_len := v_headers ->> 'content-length';
  if v_len is not null and (v_len !~ '^[0-9]{1,12}$' or v_len::bigint > 1048576) then
    perform private.fail('invalid_input', 'That request is too large.');
  end if;
  if v_len is null and lower(coalesce(v_headers ->> 'transfer-encoding', '')) like '%chunked%' then
    perform private.fail('invalid_input', 'Send the request with its size.');
  end if;
  -- Reads (read-only transactions) are not counted here; the record and
  -- list functions count their own reads.
  if current_setting('transaction_read_only', true) = 'on' then return; end if;
  v_path := coalesce(current_setting('request.path', true), '');
  v_subject := coalesce(auth.uid()::text, 'ip:' || coalesce(host(private.request_ip()), 'unknown'));
  select max_hits, per into r from private.rate_limit_rules where fn = '*';
  if found then perform private.hit_rate_limit('api_writes', v_subject, r.max_hits, r.per); end if;
  if v_path like '/rpc/%' then
    v_fn := substr(v_path, 6);
    select max_hits, per into r from private.rate_limit_rules where fn = v_fn;
    if found then perform private.hit_rate_limit(left('fn_' || v_fn, 40), v_subject, r.max_hits, r.per); end if;
  end if;
end;
$$;
revoke all on function api_guard.pre_request() from public;
grant execute on function api_guard.pre_request() to anon, authenticated;
