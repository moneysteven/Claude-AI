-- ScholarHelm JA - loopholes round (15 December 2026), part 1: every
-- list and summary is counted, capped and logged.
--
-- Before: student names and class lists could be read from the
-- `students` and `profiles` tables in bulk (up to 1,000 rows a request),
-- and the home screens and dashboard summaries read records, all without
-- any trace. A GET request is a read-only transaction, so it can never
-- write a log entry: the only way to log a read is to serve it from a
-- function that runs in a writable transaction (POST).
--
-- Now:
-- 1. Direct table reads of `students` are limited to the person's own
--    record (student) and their own children (parent); `profiles` to the
--    person's own row. Staff get names only through functions.
-- 2. A new list function, pupil_list, replaces the app's direct reads
--    (a class, a set of ids, an assessment's class, or every pupil the
--    caller may see), at most 2,000 rows.
-- 3. Every list and summary function (home screens, dashboards, people,
--    fees, merits, SBA, study lists, contacts, rosters, Ministry figures)
--    is wrapped: it counts toward the 600 reads a minute, writes one
--    `list_open` entry in the append-only log (function and number of
--    rows), refuses once the person has listed more than 20,000 rows in
--    an hour (GUESS), and alerts the school admins and the platform
--    owner when one account lists more than 3,000 rows in 10 minutes
--    (GUESS), the same way as mass record opening.
-- 4. The wrappers are VOLATILE, so the API serves them by POST only; a
--    GET is refused (405) and cannot read without a log entry.

alter type public.audit_action add value if not exists 'list_open';

-- ---------------------------------------------------------------
-- 1. Settings and the counter
-- ---------------------------------------------------------------
create table private.list_watch_settings (
  id boolean primary key default true check (id),
  alert_rows int not null default 3000 check (alert_rows > 0),
  alert_per interval not null default interval '10 minutes',
  cap_rows int not null default 20000 check (cap_rows > 0),
  cap_per interval not null default interval '1 hour'
);
insert into private.list_watch_settings default values;
alter table private.list_watch_settings enable row level security;

alter table private.record_watch_alerts add column kind text not null default 'records' check (kind in ('records', 'lists'));
create index if not exists audit_log_actor_action_at on public.audit_log (actor_user_id, action, at desc);

-- How many rows a function answer holds: an array's length; for an
-- object, the lengths of its top-level arrays added up (at least 1).
create or replace function private.jsonb_rows(p jsonb)
returns int language sql immutable set search_path = ''
as $$
  select case
    when p is null or p = 'null'::jsonb then 0
    when jsonb_typeof(p) = 'array' then jsonb_array_length(p)
    when jsonb_typeof(p) = 'object' then greatest(1, coalesce((
      select sum(jsonb_array_length(v))::int from jsonb_each(p) e(k, v) where jsonb_typeof(v) = 'array'), 0))
    else 1 end
$$;

-- Logs one list or summary read, enforces the hourly cap and raises the
-- mass-listing alert.
create or replace function private.log_list(p_fn text, p_school uuid, p_rows int)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_set private.list_watch_settings; v_hour bigint; v_recent bigint;
        v_who text; v_name text; v_mins int;
begin
  select * into v_set from private.list_watch_settings where id;
  select coalesce(sum((a.new_data ->> 'rows')::int), 0) into v_hour from public.audit_log a
   where a.actor_user_id = v_uid and a.action = 'list_open' and a.at > now() - v_set.cap_per;
  if v_hour + coalesce(p_rows, 0) > v_set.cap_rows then
    perform private.fail('rate_limited', 'You have opened a great many lists in the last hour. Please wait a while and try again.');
  end if;
  insert into public.audit_log (school_id, actor_user_id, actor_role, action, table_name, row_id, new_data, device, ip, note)
  values (p_school, v_uid, coalesce(auth.jwt() ->> 'role', current_user), 'list_open', left(p_fn, 60), null,
          jsonb_build_object('fn', left(p_fn, 60), 'rows', coalesce(p_rows, 0)),
          private.request_device(), private.request_ip(), null);
  select coalesce(sum((a.new_data ->> 'rows')::int), 0) into v_recent from public.audit_log a
   where a.actor_user_id = v_uid and a.action = 'list_open' and a.at > now() - v_set.alert_per;
  if v_recent <= v_set.alert_rows then return; end if;
  if exists (select 1 from private.record_watch_alerts w
              where w.user_id = v_uid and w.kind = 'lists' and w.sent_at > now() - v_set.alert_per) then return; end if;
  -- The school: the one given, or the person's first school.
  p_school := coalesce(p_school, (select m.school_id from public.memberships m
                                   where m.user_id = v_uid and m.school_id is not null and m.deleted_at is null
                                   order by m.created_at limit 1));
  v_mins := (extract(epoch from v_set.alert_per) / 60)::int;
  insert into private.record_watch_alerts (user_id, school_id, students_opened, kind) values (v_uid, p_school, v_recent, 'lists');
  select coalesce(nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), ''), 'An account')
    into v_who from public.profiles p where p.id = v_uid;
  v_who := coalesce(v_who, 'An account');
  select s.name into v_name from public.schools s where s.id = p_school;
  if p_school is not null then
    insert into public.notifications (school_id, user_id, kind, title, body, link)
    select distinct p_school, m.user_id, 'security_alert', 'Many names and lists opened',
           format('%s opened lists holding %s rows (names, classes or summaries) in the last %s minutes. Check that this was expected.',
                  v_who, v_recent, v_mins), null
      from public.memberships m
     where m.school_id = p_school and m.role = 'school_admin' and m.active and m.deleted_at is null;
  end if;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select null, o.user_id, 'security_alert', 'Many names and lists opened',
         format('An account at %s opened lists holding %s rows in the last %s minutes.', coalesce(v_name, 'a school'), v_recent, v_mins), null
    from public.platform_operators o;
  insert into public.audit_log (school_id, actor_user_id, actor_role, action, table_name, row_id, note)
  values (p_school, v_uid, 'system', 'security_alert', 'lists', null,
          format('Alert: lists holding %s rows opened in %s minutes', v_recent, v_mins));
end;
$$;
revoke all on function private.jsonb_rows(jsonb), private.log_list(text, uuid, int) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- 2. Direct reads of names: own record and own children only
-- ---------------------------------------------------------------
drop policy students_read on public.students;
create policy students_read on public.students for select to authenticated
  using (deleted_at is null and (rls.is_student_self(id) or rls.is_guardian_of(id)));
-- The record functions (run as the reader role) keep the full rule.
create policy students_read_records on public.students for select to scholarhelm_record_reader
  using (deleted_at is null and (rls.can_read_student(id) or rls.has_cap(school_id, 'counsellor') or rls.has_cap(school_id, 'behaviour_lead')
         or rls.has_cap(school_id, 'fees_clerk')));

drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (deleted_at is null and id = (select auth.uid()));

-- ---------------------------------------------------------------
-- 3. pupil_list: the one way staff list pupils' names
-- ---------------------------------------------------------------
-- Exactly one of: p_class (a class), p_ids (up to 500 pupils),
-- p_assessment (the class of an assessment), or none of them (every
-- pupil the caller may see, optionally in one school). Enrolled pupils
-- only, except when asked by id. Same rights as reading a student:
-- own child, self, pupils taught, the admin, and the counsellor, dean and
-- fees clerk powers.
create or replace function private.pupil_list_unlogged(p_school uuid, p_class uuid, p_ids uuid[], p_assessment uuid)
returns table (id uuid, first_name text, last_name text, preferred_name text, student_number text, class_id uuid, class_name text)
language plpgsql stable security definer set search_path = ''
as $$
declare v_class uuid := p_class;
begin
  perform private.require_signed_in();
  if (p_class is not null)::int + (p_ids is not null)::int + (p_assessment is not null)::int > 1 then
    perform private.fail('invalid_input', 'Ask for one class, one assessment or a list of pupils.');
  end if;
  if p_ids is not null and cardinality(p_ids) > 500 then perform private.fail('invalid_input', 'At most 500 pupils at a time.'); end if;
  if p_assessment is not null then
    v_class := rls.class_of_assessment(p_assessment);
    if v_class is null then perform private.fail('not_found'); end if;
  end if;
  return query
    select s.id, s.first_name, s.last_name, s.preferred_name, s.student_number, s.class_id, c.name
      from public.students s left join public.classes c on c.id = s.class_id
     where s.deleted_at is null
       and (p_ids is not null or s.status = 'enrolled')
       and (v_class is null or s.class_id = v_class)
       and (p_ids is null or s.id = any (p_ids))
       and (p_school is null or s.school_id = p_school)
       and (rls.can_read_student(s.id) or rls.has_cap(s.school_id, 'counsellor') or rls.has_cap(s.school_id, 'behaviour_lead')
            or rls.has_cap(s.school_id, 'fees_clerk'))
     order by s.last_name, s.first_name, s.id
     limit 2000;
end;
$$;
create or replace function public.pupil_list(p_school uuid default null, p_class uuid default null, p_ids uuid[] default null,
                                             p_assessment uuid default null)
returns table (id uuid, first_name text, last_name text, preferred_name text, student_number text, class_id uuid, class_name text)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_n bigint;
begin
  perform private.count_read();
  return query select * from private.pupil_list_unlogged(p_school, p_class, p_ids, p_assessment);
  get diagnostics v_n = row_count;
  perform private.log_list('pupil_list', coalesce(p_school, (select c.school_id from public.classes c where c.id = p_class)), v_n::int);
end;
$$;

-- ---------------------------------------------------------------
-- 4. Wrap every list and summary function
-- ---------------------------------------------------------------
-- Each one moves to schema private (name + _unlogged, owner and body
-- unchanged), and a public function with the same name and arguments
-- counts, calls it, and logs the number of rows.
-- Two of them ran as the caller (SECURITY INVOKER). Called from the
-- wrapper they would run as its owner and skip the row rules, so they
-- now run as the reader role, which keeps every row rule.
grant create on schema public to scholarhelm_record_reader;
alter function public.home_driver(uuid) security definer;
alter function public.home_student() security definer;
alter function public.home_driver(uuid) owner to scholarhelm_record_reader;
alter function public.home_student() owner to scholarhelm_record_reader;
revoke create on schema public from scholarhelm_record_reader;

do $$
declare
  f regprocedure;
  v_name text; v_args text; v_call text; v_result text; v_school text; v_names text[]; v_body text;
begin
  foreach f in array array[
    'public.admin_alerts(uuid)', 'public.attendance_summary(uuid, date, date)', 'public.broadcast_status(uuid)',
    'public.driver_roster(uuid)', 'public.early_warning(uuid)', 'public.fee_overview(uuid, text)', 'public.fee_statement(uuid)',
    'public.home_admin(uuid)', 'public.home_driver(uuid)', 'public.home_family()', 'public.home_student()', 'public.home_teacher(uuid)',
    'public.merit_totals_by_class(uuid)', 'public.merits_family()', 'public.merits_teacher(uuid)', 'public.message_contacts(uuid)',
    'public.ministry_attendance(date, date, text)', 'public.ministry_enrolment(text)', 'public.ministry_schools()',
    'public.my_conversations()', 'public.my_pupils()', 'public.parent_incident_summaries(uuid)',
    'public.people_directory(uuid, text, text)', 'public.sba_family()', 'public.sba_grid(uuid)', 'public.sba_teacher(uuid)',
    'public.school_overview(uuid)', 'public.study_family()', 'public.study_teacher(uuid)'
  ]::regprocedure[] loop
    select p.proname, pg_get_function_arguments(p.oid), pg_get_function_result(p.oid), coalesce(p.proargnames, '{}')
      into v_name, v_args, v_result, v_names
      from pg_proc p where p.oid = f;
    -- Input argument names only (TABLE results add output names).
    select coalesce(string_agg(quote_ident(n), ', ' order by o), '') into v_call
      from pg_proc p, unnest(coalesce(p.proargnames, '{}'),
                               coalesce(p.proargmodes, array_fill('i'::"char", array[cardinality(coalesce(p.proargnames, '{}'))])))
           with ordinality u(n, m, o)
     where p.oid = f and u.m in ('i', 'b');
    v_school := case
      when 'p_school' = any (v_names) then 'p_school'
      when 'p_school_id' = any (v_names) then 'p_school_id'
      when 'p_student_id' = any (v_names) then 'rls.school_of_student(p_student_id)'
      else 'null' end;
    execute format('alter function %s set schema private', f);
    execute format('alter function private.%I(%s) rename to %I', v_name,
                   (select pg_get_function_identity_arguments(f)), v_name || '_unlogged');
    if v_result like 'TABLE(%' then
      v_body := format($b$
declare v_n bigint;
begin
  perform private.count_read();
  return query select * from private.%I(%s);
  get diagnostics v_n = row_count;
  perform private.log_list(%L, %s, v_n::int);
end;$b$, v_name || '_unlogged', v_call, v_name, v_school);
    else
      v_body := format($b$
declare v_r %s;
begin
  perform private.count_read();
  v_r := private.%I(%s);
  perform private.log_list(%L, %s, private.jsonb_rows(to_jsonb(v_r)));
  return v_r;
end;$b$, v_result, v_name || '_unlogged', v_call, v_name, v_school);
    end if;
    execute format('create function public.%I(%s) returns %s language plpgsql volatile security definer set search_path = '''' as %L',
                   v_name, v_args, v_result, v_body);
    execute format('revoke all on function public.%I(%s) from public, anon', v_name, pg_get_function_identity_arguments(f));
    execute format('grant execute on function public.%I(%s) to authenticated', v_name, pg_get_function_identity_arguments(f));
    execute format('revoke all on function private.%I(%s) from public, anon, authenticated', v_name || '_unlogged',
                   pg_get_function_identity_arguments(f));
  end loop;
end;
$$;

revoke all on function private.pupil_list_unlogged(uuid, uuid, uuid[], uuid) from public, anon, authenticated;
revoke all on function public.pupil_list(uuid, uuid, uuid[], uuid) from public, anon;
grant execute on function public.pupil_list(uuid, uuid, uuid[], uuid) to authenticated;
