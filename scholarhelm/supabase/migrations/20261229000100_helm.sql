-- ScholarHelm JA - @Helm, the school assistant (owner, Tuesday 29 December 2026).
-- docs/CHANGES-2026-12-29-helm.md, docs/HELM-SETUP.md, docs/API.md ("@Helm").
--
-- What lives here (the database side only; the Edge Function `helm` asks the questions):
--   public.helm_settings     one row per school: @Helm on or off, per role, and the daily limit.
--   public.helm_questions    the question log, for the school admin's review. A person reads their
--                            own rows, a school admin reads their school's rows, nobody else.
--   private.helm_launch      the real-data lock: @Helm answers only for demo schools until the owner
--                            records the attorney's approval here (by hand, never from the app).
--   public.helm_status       may this person use @Helm here, and how many questions are left today.
--   public.helm_begin        checks everything again, takes one question from today's quota and logs it.
--   public.helm_finish       marks the person's own logged question answered or refused.
--   public.helm_admin_settings / helm_save_settings / helm_question_log   the admin's @Helm section.
--   public.helm_class_facts  a teacher's own classes: days absent and averages this term.
--   public.helm_school_trend a school admin's own school: attendance by week.
-- The two fact functions read through the reader role (as the home screens do), so the row rules
-- decide what they see, and they log the list like every other list.
--
-- Nothing here writes school records. @Helm is read-only: drafts go back to the person, who saves
-- or sends them with the app's own buttons.

-- ---------------------------------------------------------------------
-- 1. The real-data lock (the owner: "Keep @Helm switched off for real data until I confirm
--    attorney approval"). One row; only the owner changes it, with SQL, after the attorney.
-- ---------------------------------------------------------------------
create table private.helm_launch (
  id boolean primary key default true check (id),
  real_data_approved boolean not null default false,
  approved_at timestamptz,
  note text check (note is null or char_length(note) <= 500)
);
insert into private.helm_launch (id) values (true);
revoke all on private.helm_launch from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. The school's settings. No row means the defaults (on for every role, 30 a day).
-- ---------------------------------------------------------------------
create table public.helm_settings (
  school_id uuid primary key references public.schools(id),
  enabled boolean not null default true,
  parent_on boolean not null default true,
  student_on boolean not null default true,
  teacher_on boolean not null default true,
  admin_on boolean not null default true,
  daily_limit integer not null default 30 check (daily_limit between 1 and 200),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create index helm_settings_updated_by on public.helm_settings (updated_by);
alter table public.helm_settings enable row level security;
grant select on public.helm_settings to authenticated;
create policy helm_settings_read on public.helm_settings for select to authenticated
  using (school_id = any ((select rls.my_admin_schools())::uuid[]));
create trigger zz_audit after insert or update or delete on public.helm_settings
  for each row execute function private.write_audit();

-- ---------------------------------------------------------------------
-- 3. The question log. asked_on is the Jamaica date, for the daily limit.
--    Retention: [Awaiting attorney] how long questions are kept (BEFORE-REAL-DATA.md).
-- ---------------------------------------------------------------------
create table public.helm_questions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  user_id uuid not null references public.profiles(id),
  role public.member_role not null,
  question_text text not null check (char_length(question_text) between 1 and 500),
  asked_on date not null,
  created_at timestamptz not null default now(),
  answered boolean,
  refused text check (refused is null or refused ~ '^[a-z_]{1,40}$')
);
create index helm_questions_user_day on public.helm_questions (user_id, asked_on);
create index helm_questions_school_time on public.helm_questions (school_id, created_at desc);
alter table public.helm_questions enable row level security;
grant select on public.helm_questions to authenticated;
create policy helm_questions_read on public.helm_questions for select to authenticated
  using (user_id = (select auth.uid()) or school_id = any ((select rls.my_admin_schools())::uuid[]));
create trigger zz_audit after insert or update or delete on public.helm_questions
  for each row execute function private.write_audit();

-- The audit log keeps that a question was asked, never its words (the log above has them, under
-- the school's own read rule). Same way as Checkpoint 4 added secret_hash.
do $$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('private.write_audit()'::regprocedure) into v_def;
  v_new := replace(v_def, $a$'original_body', 'secret_hash']$a$, $a$'original_body', 'secret_hash', 'question_text']$a$);
  if v_new = v_def then raise exception 'helm: write_audit has changed shape'; end if;
  execute v_new;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. The rules, in one place. Returns null when @Helm may be used, or the reason it may not.
-- ---------------------------------------------------------------------
create function private.helm_blocked(p_user uuid, p_school uuid, p_role public.member_role)
returns text language plpgsql stable security definer set search_path = ''
as $$
declare v_set public.helm_settings; v_demo boolean; v_dob date;
begin
  if p_user is null then return 'not_signed_in'; end if;
  if p_role not in ('parent', 'student', 'teacher', 'school_admin') then return 'role_not_supported'; end if;
  -- The caller really holds this role at this school (active, verified, school not removed).
  if not exists (select 1 from public.memberships m join public.schools s on s.id = m.school_id and s.deleted_at is null
                  where m.user_id = p_user and m.school_id = p_school and m.role = p_role
                    and m.active and m.deleted_at is null and rls.role_verified(m.role)) then
    return 'not_allowed';
  end if;
  select s.is_demo into v_demo from public.schools s where s.id = p_school;
  if not coalesce(v_demo, false) and not (select l.real_data_approved from private.helm_launch l where l.id) then
    return 'coming_soon';
  end if;
  select * into v_set from public.helm_settings where school_id = p_school;
  if found then
    if not v_set.enabled then return 'school_off'; end if;
    if (p_role = 'parent' and not v_set.parent_on) or (p_role = 'student' and not v_set.student_on)
       or (p_role = 'teacher' and not v_set.teacher_on) or (p_role = 'school_admin' and not v_set.admin_on) then
      return 'role_off';
    end if;
  end if;
  -- Students: 13 and over only for now. No date of birth on record: hidden (fail safe).
  if p_role = 'student' then
    select st.date_of_birth into v_dob from public.students st
     where st.user_id = p_user and st.school_id = p_school and st.deleted_at is null limit 1;
    if v_dob is null or v_dob > (private.today_jm() - interval '13 years')::date then return 'under_13'; end if;
  end if;
  return null;
end;
$$;
revoke all on function private.helm_blocked(uuid, uuid, public.member_role) from public, anon, authenticated;

create function private.helm_limit(p_school uuid) returns integer language sql stable security definer set search_path = ''
as $$ select coalesce((select daily_limit from public.helm_settings where school_id = p_school), 30) $$;
revoke all on function private.helm_limit(uuid) from public, anon, authenticated;

create function private.helm_used_today(p_user uuid) returns integer language sql stable security definer set search_path = ''
as $$ select count(*)::int from public.helm_questions where user_id = p_user and asked_on = private.today_jm() $$;
revoke all on function private.helm_used_today(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. What the app asks before it shows the @Helm button.
-- ---------------------------------------------------------------------
create function public.helm_status(p_school uuid, p_role public.member_role)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_limit int; v_used int;
begin
  v_why := private.helm_blocked(v_uid, p_school, p_role);
  v_limit := private.helm_limit(p_school);
  v_used := private.helm_used_today(v_uid);
  return jsonb_build_object('available', v_why is null, 'reason', v_why, 'limit', v_limit, 'used', v_used,
                            'remaining', greatest(v_limit - v_used, 0));
end;
$$;
revoke all on function public.helm_status(uuid, public.member_role) from public, anon;
grant execute on function public.helm_status(uuid, public.member_role) to authenticated;

-- ---------------------------------------------------------------------
-- 6. One question: every rule again, the daily limit, the log row.
-- ---------------------------------------------------------------------
create function public.helm_begin(p_school uuid, p_role public.member_role, p_question text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_why text; v_limit int; v_used int; v_id uuid; v_q text;
begin
  v_q := btrim(coalesce(p_question, ''));
  if char_length(v_q) < 1 or char_length(v_q) > 500 then
    perform private.fail('invalid_input', 'Ask a question of up to 500 characters.');
  end if;
  v_why := private.helm_blocked(v_uid, p_school, p_role);
  if v_why = 'not_allowed' then perform private.fail('not_allowed'); end if;
  if v_why is not null then perform private.fail('feature_off', v_why); end if;
  -- One person at a time, so two quick questions cannot both take the last one.
  perform pg_advisory_xact_lock(hashtextextended('helm:' || v_uid::text, 0));
  v_limit := private.helm_limit(p_school);
  v_used := private.helm_used_today(v_uid);
  if v_used >= v_limit then
    perform private.fail('rate_limited', format('You have asked %s questions today, the most for one day. Try again tomorrow.', v_limit));
  end if;
  insert into public.helm_questions (school_id, user_id, role, question_text, asked_on)
  values (p_school, v_uid, p_role, v_q, private.today_jm()) returning id into v_id;
  return jsonb_build_object('question_id', v_id, 'limit', v_limit, 'remaining', v_limit - v_used - 1,
                            'demo', (select s.is_demo from public.schools s where s.id = p_school));
end;
$$;
revoke all on function public.helm_begin(uuid, public.member_role, text) from public, anon;
grant execute on function public.helm_begin(uuid, public.member_role, text) to authenticated;

create function public.helm_finish(p_question uuid, p_answered boolean, p_refused text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if p_refused is not null and p_refused !~ '^[a-z_]{1,40}$' then perform private.fail('invalid_input'); end if;
  update public.helm_questions set answered = coalesce(p_answered, false), refused = p_refused
   where id = p_question and user_id = v_uid and answered is null;
  if not found then perform private.fail('not_found'); end if;
end;
$$;
revoke all on function public.helm_finish(uuid, boolean, text) from public, anon;
grant execute on function public.helm_finish(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. The school admin's @Helm section in School settings.
-- ---------------------------------------------------------------------
create function public.helm_admin_settings(p_school uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_set public.helm_settings;
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  select * into v_set from public.helm_settings where school_id = p_school;
  return jsonb_build_object(
    'enabled', coalesce(v_set.enabled, true),
    'parent_on', coalesce(v_set.parent_on, true), 'student_on', coalesce(v_set.student_on, true),
    'teacher_on', coalesce(v_set.teacher_on, true), 'admin_on', coalesce(v_set.admin_on, true),
    'daily_limit', coalesce(v_set.daily_limit, 30),
    'real_data_approved', (select l.real_data_approved from private.helm_launch l where l.id),
    'demo', (select s.is_demo from public.schools s where s.id = p_school),
    'asked_today', (select count(*)::int from public.helm_questions q where q.school_id = p_school and q.asked_on = private.today_jm()));
end;
$$;
revoke all on function public.helm_admin_settings(uuid) from public, anon;
grant execute on function public.helm_admin_settings(uuid) to authenticated;

create function public.helm_save_settings(p_school uuid, p_enabled boolean, p_parent boolean, p_student boolean,
                                          p_teacher boolean, p_admin boolean, p_daily_limit integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_daily_limit is null or p_daily_limit < 1 or p_daily_limit > 200 then
    perform private.fail('invalid_input', 'The daily limit must be from 1 to 200 questions.');
  end if;
  insert into public.helm_settings as h (school_id, enabled, parent_on, student_on, teacher_on, admin_on, daily_limit, updated_by, updated_at)
  values (p_school, coalesce(p_enabled, false), coalesce(p_parent, false), coalesce(p_student, false),
          coalesce(p_teacher, false), coalesce(p_admin, false), p_daily_limit, v_uid, now())
  on conflict (school_id) do update set enabled = excluded.enabled, parent_on = excluded.parent_on,
    student_on = excluded.student_on, teacher_on = excluded.teacher_on, admin_on = excluded.admin_on,
    daily_limit = excluded.daily_limit, updated_by = excluded.updated_by, updated_at = now();
  return public.helm_admin_settings(p_school);
end;
$$;
revoke all on function public.helm_save_settings(uuid, boolean, boolean, boolean, boolean, boolean, integer) from public, anon;
grant execute on function public.helm_save_settings(uuid, boolean, boolean, boolean, boolean, boolean, integer) to authenticated;

-- The log, newest first, a page at a time. The asker's name is shown so the admin can follow up.
-- [Awaiting attorney] whether names belong in this review (decisions, @Helm).
create function public.helm_question_log(p_school uuid, p_before timestamptz default null, p_limit integer default 20)
returns table (id uuid, asked_at timestamptz, role public.member_role, asker text, question text, answered boolean, refused text)
language plpgsql security definer set search_path = ''
as $$
declare v_n bigint;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return query
    select q.id, q.created_at, q.role, private.person_name(q.user_id), q.question_text, q.answered, q.refused
      from public.helm_questions q
     where q.school_id = p_school and (p_before is null or q.created_at < p_before)
     order by q.created_at desc
     limit least(greatest(coalesce(p_limit, 20), 1), 50);
  get diagnostics v_n = row_count;
  perform private.log_list('helm_question_log', p_school, v_n::int);
end;
$$;
revoke all on function public.helm_question_log(uuid, timestamptz, integer) from public, anon;
grant execute on function public.helm_question_log(uuid, timestamptz, integer) to authenticated;

-- ---------------------------------------------------------------------
-- 8. The facts @Helm reads for teachers and admins. The bodies run as the reader role
--    (scholarhelm_record_reader, as the home screens do since Step 3), which keeps every row
--    rule: a teacher sees only their own pupils, an admin only their own school. The public
--    wrappers check the role and log the list like every other list.
-- ---------------------------------------------------------------------
create function private.helm_class_facts_unlogged(p_term uuid)
returns table (student_id uuid, absent_days integer, subject text, average integer)
language sql stable security definer set search_path = ''
as $$
  with mine as (select unnest(rls.my_taught_students()) as id),
  absent as (
    select m.student_id, count(*)::int as n
      from public.attendance_marks m
      join public.attendance_registers r on r.id = m.register_id
      join public.terms t on t.id = p_term
     where m.student_id in (select id from mine) and m.status = 'absent'
       and r.register_date between t.starts_on and t.ends_on
     group by m.student_id),
  avgs as (
    select mk.student_id, sj.name as subject, round(avg(mk.score * 100.0 / nullif(a.max_score, 0)))::int as average
      from public.marks mk
      join public.assessments a on a.id = mk.assessment_id
      join public.class_subjects cs on cs.id = a.class_subject_id
      join public.subjects sj on sj.id = cs.subject_id
     where mk.student_id in (select id from mine) and a.term_id = p_term and mk.score is not null
     group by mk.student_id, sj.name)
  select i.id, coalesce(ab.n, 0), av.subject, av.average
    from mine i left join absent ab on ab.student_id = i.id left join avgs av on av.student_id = i.id
$$;

create function private.helm_school_trend_unlogged(p_school uuid)
returns table (week_of date, percent numeric, marks integer)
language sql stable security definer set search_path = ''
as $$
  select date_trunc('week', r.register_date)::date,
         round(100.0 * count(*) filter (where m.status in ('present', 'late')) / nullif(count(*), 0), 1),
         count(*)::int
    from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
   where r.school_id = p_school
   group by 1 order by 1 desc limit 10
$$;

grant create on schema private to scholarhelm_record_reader;
alter function private.helm_class_facts_unlogged(uuid) owner to scholarhelm_record_reader;
alter function private.helm_school_trend_unlogged(uuid) owner to scholarhelm_record_reader;
revoke create on schema private from scholarhelm_record_reader;
revoke all on function private.helm_class_facts_unlogged(uuid) from public, anon, authenticated;
revoke all on function private.helm_school_trend_unlogged(uuid) from public, anon, authenticated;
grant execute on function private.helm_class_facts_unlogged(uuid), private.helm_school_trend_unlogged(uuid) to postgres;

-- A teacher's own pupils this term: days absent, and the average in each subject.
create function public.helm_class_facts(p_school uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_term uuid; v_out jsonb; v_n int;
begin
  perform private.require_signed_in();
  if not rls.has_role(p_school, '{teacher}') then perform private.fail('not_allowed'); end if;
  select t.id into v_term from public.terms t
   where t.school_id = p_school and t.starts_on <= private.today_jm()
   order by t.starts_on desc limit 1;
  with f as (select * from private.helm_class_facts_unlogged(v_term)),
  p as (select x.student_id, x.name, x.class from private.my_pupils_unlogged() x
         where x.student_id in (select f.student_id from f))
  select jsonb_build_object(
    'term', (select jsonb_build_object('name', t.name, 'starts_on', t.starts_on, 'ends_on', t.ends_on) from public.terms t where t.id = v_term),
    'students', coalesce(jsonb_agg(jsonb_build_object(
        'name', p.name, 'class', p.class,
        'absent_days', (select max(f.absent_days) from f where f.student_id = p.student_id),
        'subjects', coalesce((select jsonb_agg(jsonb_build_object('subject', f.subject, 'average', f.average) order by f.subject)
                                from f where f.student_id = p.student_id and f.subject is not null), '[]'::jsonb))
      order by p.class, p.name), '[]'::jsonb)),
         count(*)::int
    into v_out, v_n
    from p;
  perform private.log_list('helm_class_facts', p_school, v_n);
  return v_out;
end;
$$;
revoke all on function public.helm_class_facts(uuid) from public, anon;
grant execute on function public.helm_class_facts(uuid) to authenticated;

-- A school admin's own school: the share of registered marks that were present or late, by week,
-- for the last ten weeks that have registers.
create function public.helm_school_trend(p_school uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('week_of', w.week_of, 'percent', w.percent, 'marks', w.marks) order by w.week_of)
                     from private.helm_school_trend_unlogged(p_school) w), '[]'::jsonb);
end;
$$;
revoke all on function public.helm_school_trend(uuid) from public, anon;
grant execute on function public.helm_school_trend(uuid) to authenticated;
