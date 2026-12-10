-- ScholarHelm JA - migration 2600: primary schools (owner, 10 December 2026).
--
-- "For primary schools (grades 1 to 6) there are only parents, teachers and
-- the admin. The children don't have phones, so it is between the teacher
-- and the parent. The teacher sends parents how their child is doing with
-- one button. The admin sees everything and can rename the classes
-- (for example 1 Blue, 1 Yellow, 1 Red)."
--
-- 1. Children at a primary school never get a sign-in of their own.
-- 2. Progress reports: a teacher sends one to each child's parents.
-- 3. The admin's school overview: every class, every child, how they do.
-- 4. The admin renames, adds and removes classes.

create or replace function private.is_primary(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.schools s where s.id = p_school and s.school_type = 'primary')
$$;

-- ---------------------------------------------------------------
-- 1. No student accounts at primary schools.
-- ---------------------------------------------------------------
create or replace function private.no_primary_student_login()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is not null and private.is_primary(new.school_id) then
    raise exception 'Primary school children do not sign in. Their parent or guardian uses the app.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger students_no_primary_login before insert or update of user_id, school_id on public.students
  for each row execute function private.no_primary_student_login();

create or replace function private.no_primary_student_membership()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.role = 'student' and private.is_primary(new.school_id) then
    raise exception 'Primary school children do not sign in. Their parent or guardian uses the app.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger memberships_no_primary_student before insert or update of role, school_id on public.memberships
  for each row execute function private.no_primary_student_membership();

-- What kind of school the signed-in person belongs to (the app shows a
-- simpler set of screens for primary schools).
create or replace function public.my_school_kind(p_school uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case when s.school_type = 'primary' then 'primary' else 'secondary' end
    from public.schools s
   where s.id = p_school
     and exists (select 1 from public.memberships m where m.school_id = s.id and m.user_id = auth.uid()
                  and m.active and m.deleted_at is null)
$$;

-- ---------------------------------------------------------------
-- 2. Progress reports.
-- ---------------------------------------------------------------
create table public.progress_reports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  student_id uuid not null,
  class_name text not null,
  sent_by uuid not null references public.profiles(id),
  teacher_name text not null,
  note text check (note is null or char_length(note) <= 1000),
  summary jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (school_id, student_id) references public.students(school_id, id)
);
create index progress_reports_student on public.progress_reports (student_id, created_at desc);
alter table public.progress_reports enable row level security;
create policy progress_reports_read on public.progress_reports for select to authenticated
  using (rls.is_guardian_of(student_id) or rls.teaches_student(student_id) or rls.is_admin(school_id));
grant select on public.progress_reports to authenticated;
create trigger progress_reports_audit after insert or update or delete on public.progress_reports
  for each row execute function private.write_audit();

-- One child's summary: attendance this term and, per subject, the average
-- of released marks and the latest teacher comment.
create or replace function private.child_progress(p_student uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with term as (
    select t.starts_on from public.terms t join public.students s on s.school_id = t.school_id
     where s.id = p_student and private.today_jm() between t.starts_on and t.ends_on
     order by t.starts_on desc limit 1
  ), att as (
    select count(*) filter (where m.status <> 'excused') as counted,
           count(*) filter (where m.status in ('present', 'late')) as here,
           count(*) filter (where m.status = 'absent') as absent,
           count(*) filter (where m.status = 'late') as late
      from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
     where m.student_id = p_student
       and r.register_date >= coalesce((select starts_on from term), private.today_jm() - 90)
  ), subj as (
    select sb.name,
           round(avg(100.0 * mk.score / a.max_score) filter (where mk.score is not null), 0) as percent,
           (array_agg(mk.comment order by a.created_at desc) filter (where mk.comment is not null))[1] as comment
      from public.marks mk
      join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null
      join public.class_subjects cs on cs.id = a.class_subject_id
      join public.subjects sb on sb.id = cs.subject_id
     where mk.student_id = p_student and rls.assessment_released(a.id)
     group by sb.name
  )
  select jsonb_build_object(
    'attendance_percent', (select case when counted = 0 then null else round(100.0 * here / counted, 0) end from att),
    'days_absent', (select absent from att),
    'days_late', (select late from att),
    'subjects', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'percent', percent, 'comment', comment) order by name) from subj), '[]'::jsonb)
  )
$$;

-- The teacher sends a report to the parents of every child in the class,
-- or of one child. Only released marks are included.
create or replace function public.send_progress_reports(p_class_id uuid, p_note text default null, p_student_id uuid default null)
returns int language plpgsql security definer set search_path = ''
as $$
declare
  v_school uuid; v_class text; v_teacher text; v_note text; v_count int := 0; k record;
begin
  perform private.require_signed_in();
  select c.school_id, c.name into v_school, v_class from public.classes c where c.id = p_class_id and c.deleted_at is null;
  if v_school is null or not (rls.teaches_class(p_class_id) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  perform private.hit_rate_limit('progress_reports', auth.uid()::text, 20, interval '1 hour');
  v_note := nullif(btrim(coalesce(p_note, '')), '');
  if v_note is not null and char_length(v_note) > 1000 then perform private.fail('invalid_input', 'Keep the note under 1000 characters.'); end if;
  select coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), 'Your child''s teacher') into v_teacher from public.profiles p where p.id = auth.uid();
  for k in
    select s.id, coalesce(s.preferred_name, s.first_name) as first_name
      from public.students s
     where s.class_id = p_class_id and s.deleted_at is null and s.status = 'enrolled'
       and (p_student_id is null or s.id = p_student_id)
  loop
    insert into public.progress_reports (school_id, student_id, class_name, sent_by, teacher_name, note, summary)
    values (v_school, k.id, v_class, auth.uid(), v_teacher, v_note, private.child_progress(k.id));
    perform private.notify_guardians(k.id, 'progress_report', k.first_name || '''s progress report',
      'From ' || v_teacher || ', ' || v_class || '. Tap to read it.', '/progress');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------
-- 3. The admin's overview: each class and each child.
-- ---------------------------------------------------------------
create or replace function public.school_overview(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  with kids as (
    select s.id, s.class_id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name,
           private.child_progress(s.id) as p
      from public.students s
     where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
  ), kid_rows as (
    select k.*, (k.p ->> 'attendance_percent')::numeric as att,
           (select round(avg((x ->> 'percent')::numeric), 0) from jsonb_array_elements(k.p -> 'subjects') x where x ->> 'percent' is not null) as avg_mark
      from kids k
  )
  select jsonb_build_object(
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'name', c.name, 'grade_level', c.grade_level,
               'teacher', (select pr.first_name || ' ' || pr.last_name from public.memberships m
                             join public.profiles pr on pr.id = m.user_id where m.id = c.form_teacher_id),
               'children', (select count(*) from kid_rows r where r.class_id = c.id),
               'attendance_percent', (select round(avg(r.att), 0) from kid_rows r where r.class_id = c.id),
               'average_mark', (select round(avg(r.avg_mark), 0) from kid_rows r where r.class_id = c.id),
               'students', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'attendance_percent', r.att,
                                                                         'average_mark', r.avg_mark, 'subjects', r.p -> 'subjects')
                                                      order by r.name)
                                       from kid_rows r where r.class_id = c.id), '[]'::jsonb))
             order by c.grade_level, c.name)
        from public.classes c
       where c.school_id = p_school and c.deleted_at is null
         and c.academic_year_id = private.current_year(p_school)), '[]'::jsonb),
    'needs_attention', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name,
               'class', (select name from public.classes where id = r.class_id),
               'attendance_percent', r.att, 'average_mark', r.avg_mark) order by r.name)
        from kid_rows r
       where r.att < coalesce((select ss.attendance_alert_percent from public.school_settings ss where ss.school_id = p_school), 85)
          or r.avg_mark < 50), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

-- ---------------------------------------------------------------
-- 4. Class names: the admin renames, adds and removes classes.
-- ---------------------------------------------------------------
create or replace function public.rename_class(p_class_id uuid, p_name text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  perform private.require_signed_in();
  select school_id into v_school from public.classes where id = p_class_id and deleted_at is null;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  if char_length(v_name) not between 1 and 20 then perform private.fail('invalid_input', 'A class name is 1 to 20 characters, like 1 Blue.'); end if;
  begin
    update public.classes set name = v_name where id = p_class_id;
  exception when unique_violation then
    perform private.fail('invalid_input', 'Another class already has that name.');
  end;
end;
$$;

create or replace function public.add_class(p_school uuid, p_name text, p_grade_level int)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_year uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if char_length(v_name) not between 1 and 20 then perform private.fail('invalid_input', 'A class name is 1 to 20 characters, like 1 Blue.'); end if;
  if p_grade_level is null or p_grade_level < 1 or p_grade_level > (case when private.is_primary(p_school) then 6 else 13 end) then
    perform private.fail('invalid_input', case when private.is_primary(p_school) then 'Primary school grades are 1 to 6.' else 'Grades are 1 to 13.' end);
  end if;
  v_year := private.current_year(p_school);
  if v_year is null then perform private.fail('invalid_input', 'Set up this school year first.'); end if;
  begin
    insert into public.classes (school_id, academic_year_id, name, grade_level)
    values (p_school, v_year, v_name, p_grade_level) returning id into v_id;
  exception when unique_violation then
    perform private.fail('invalid_input', 'Another class already has that name.');
  end;
  return v_id;
end;
$$;

-- A class with children in it cannot be removed (move them first).
create or replace function public.remove_class(p_class_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_school uuid;
begin
  perform private.require_signed_in();
  select school_id into v_school from public.classes where id = p_class_id and deleted_at is null;
  if v_school is null or not rls.is_admin(v_school) then perform private.fail('not_allowed'); end if;
  if exists (select 1 from public.students where class_id = p_class_id and deleted_at is null and status = 'enrolled') then
    perform private.fail('invalid_input', 'This class still has children in it. Move them to another class first.');
  end if;
  update public.classes set deleted_at = now() where id = p_class_id;
end;
$$;

revoke all on function private.is_primary(uuid), private.child_progress(uuid),
  private.no_primary_student_login(), private.no_primary_student_membership() from public, anon, authenticated;
revoke all on function public.my_school_kind(uuid), public.send_progress_reports(uuid, text, uuid),
  public.school_overview(uuid), public.rename_class(uuid, text), public.add_class(uuid, text, int),
  public.remove_class(uuid) from public, anon;
grant execute on function public.my_school_kind(uuid), public.send_progress_reports(uuid, text, uuid),
  public.school_overview(uuid), public.rename_class(uuid, text), public.add_class(uuid, text, int),
  public.remove_class(uuid) to authenticated;
