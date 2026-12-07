-- ScholarHelm JA - migration 1100: access helpers used by the read
-- rules (RLS policies) and by the server functions, plus a few small
-- schema additions needed by Stage 3.
--
-- The helpers live in schema "rls". Each one answers a yes/no question
-- about the CALLER only (who is signed in), for example "is the caller
-- a parent of this child?". They are SECURITY DEFINER so they can read
-- memberships, but they never return anyone's data.

-- ---------------------------------------------------------------
-- Small schema additions
-- ---------------------------------------------------------------

-- Lets a re-sent offline register be recognised and ignored.
alter table public.attendance_registers add column last_client_event_id uuid;

-- When a message is hidden by moderation, the original text moves
-- here (admins only) and the message shows "[Hidden by the school]".
create table public.hidden_message_bodies (
  message_id uuid primary key references public.messages(id),
  school_id uuid not null references public.schools(id),
  original_body text not null,
  hidden_at timestamptz not null default now(),
  hidden_by uuid not null references public.profiles(id)
);
alter table public.hidden_message_bodies enable row level security;
revoke all on public.hidden_message_bodies from anon, authenticated;

-- ---------------------------------------------------------------
-- Helper schema
-- ---------------------------------------------------------------
create schema if not exists rls;
revoke all on schema rls from public;
grant usage on schema rls to authenticated;

-- Today's date in Jamaica (the server clock is UTC).
create or replace function private.today_jm()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Jamaica')::date $$;

-- True when the caller's current sign-in used MFA (authenticator app).
create or replace function rls.aal2()
returns boolean language sql stable set search_path = ''
as $$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$;

-- Caller holds an active membership with one of these roles at this
-- school. School admins count ONLY when signed in with MFA.
create or replace function rls.has_role(p_school uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
      from public.memberships m
      join public.schools s on s.id = m.school_id and s.deleted_at is null
     where m.user_id = auth.uid()
       and m.school_id = p_school
       and m.active and m.deleted_at is null
       and m.role = any (p_roles)
       and (m.role <> 'school_admin' or rls.aal2())
  )
$$;

create or replace function rls.is_admin(p_school uuid)
returns boolean language sql stable set search_path = ''
as $$ select rls.has_role(p_school, '{school_admin}') $$;

create or replace function rls.is_staff(p_school uuid)
returns boolean language sql stable set search_path = ''
as $$ select rls.has_role(p_school, '{teacher,school_admin}') $$;

-- Every capability (principal, counsellor, behaviour lead, fees clerk)
-- is an elevated power, so all of them need an MFA sign-in.
create or replace function rls.has_cap(p_school uuid, p_cap public.staff_capability)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.aal2() and exists (
    select 1 from public.memberships m
      join public.schools s on s.id = m.school_id and s.deleted_at is null
     where m.user_id = auth.uid() and m.school_id = p_school
       and m.active and m.deleted_at is null
       and m.role in ('teacher', 'school_admin')
       and p_cap = any (m.capabilities)
  )
$$;

-- The caller's active membership id for a role at a school (or null).
create or replace function rls.my_membership(p_school uuid, p_role public.member_role)
returns uuid language sql stable security definer set search_path = ''
as $$
  select m.id from public.memberships m
   where m.user_id = auth.uid() and m.school_id = p_school and m.role = p_role
     and m.active and m.deleted_at is null
     and (p_role <> 'school_admin' or rls.aal2())
   limit 1
$$;

create or replace function rls.school_of_student(p_student uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select school_id from public.students where id = p_student $$;

create or replace function rls.class_of_student(p_student uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select class_id from public.students where id = p_student and deleted_at is null $$;

-- Caller is a linked, active parent or guardian of this child.
create or replace function rls.is_guardian_of(p_student uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.guardian_links g
      join public.students st on st.id = g.student_id and st.deleted_at is null
      join public.memberships m on m.user_id = g.guardian_user_id and m.school_id = g.school_id
                               and m.role = 'parent' and m.active and m.deleted_at is null
     where g.student_id = p_student and g.guardian_user_id = auth.uid() and g.deleted_at is null
  )
$$;

-- Caller IS this student (and still enrolled, with an active membership).
create or replace function rls.is_student_self(p_student uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.students st
      join public.memberships m on m.user_id = st.user_id and m.school_id = st.school_id
                               and m.role = 'student' and m.active and m.deleted_at is null
     where st.id = p_student and st.user_id = auth.uid()
       and st.deleted_at is null and st.status = 'enrolled'
  )
$$;

-- Caller teaches this class: its form teacher, or teaches one of its subjects.
create or replace function rls.teaches_class(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.classes c
      join public.memberships m on m.school_id = c.school_id and m.user_id = auth.uid()
                               and m.role = 'teacher' and m.active and m.deleted_at is null
     where c.id = p_class and c.deleted_at is null
       and (c.form_teacher_id = m.id
            or exists (select 1 from public.class_subjects cs where cs.class_id = c.id and cs.teacher_id = m.id))
  )
$$;

-- Caller teaches this particular subject group.
create or replace function rls.teaches_subject(p_class_subject uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.class_subjects cs
      join public.memberships m on m.id = cs.teacher_id and m.user_id = auth.uid()
                               and m.role = 'teacher' and m.active and m.deleted_at is null
      join public.classes c on c.id = cs.class_id and c.deleted_at is null
     where cs.id = p_class_subject
  )
$$;

create or replace function rls.is_form_teacher(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.classes c
      join public.memberships m on m.id = c.form_teacher_id and m.user_id = auth.uid()
                               and m.active and m.deleted_at is null
     where c.id = p_class and c.deleted_at is null
  )
$$;

create or replace function rls.teaches_student(p_student uuid)
returns boolean language sql stable set search_path = ''
as $$ select rls.teaches_class(rls.class_of_student(p_student)) $$;

-- Caller is a student in this class, or a parent of a child in it.
create or replace function rls.in_class_family(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.students st
     where st.class_id = p_class and st.deleted_at is null
       and (rls.is_student_self(st.id) or rls.is_guardian_of(st.id))
  )
$$;

-- Full read of one child's school records: the child, their parent,
-- a teacher of their class, or a school admin.
create or replace function rls.can_read_student(p_student uuid)
returns boolean language sql stable set search_path = ''
as $$
  select rls.is_student_self(p_student)
      or rls.is_guardian_of(p_student)
      or rls.teaches_student(p_student)
      or rls.is_admin(rls.school_of_student(p_student))
$$;

-- Class-level material (timetable, homework, assessments): its
-- students and their parents, its teachers, and the school admin.
create or replace function rls.can_read_class(p_class uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.teaches_class(p_class)
      or rls.in_class_family(p_class)
      or rls.is_admin((select school_id from public.classes where id = p_class))
$$;

create or replace function rls.class_of_class_subject(p_cs uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select class_id from public.class_subjects where id = p_cs $$;

-- Driver helpers.
create or replace function rls.drives_trip(p_trip uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.bus_trips t
      join public.memberships m on m.id = t.driver_membership_id and m.user_id = auth.uid()
                               and m.role = 'driver' and m.active and m.deleted_at is null
     where t.id = p_trip
  )
$$;

create or replace function rls.drives_route(p_route uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.route_drivers rd
      join public.memberships m on m.id = rd.driver_membership_id and m.user_id = auth.uid()
                               and m.role = 'driver' and m.active and m.deleted_at is null
     where rd.route_id = p_route
       and rd.starts_on <= private.today_jm()
       and (rd.ends_on is null or rd.ends_on >= private.today_jm())
  )
$$;

create or replace function rls.drives_bus(p_bus uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.bus_routes r where r.bus_id = p_bus and rls.drives_route(r.id))
$$;

-- Caller is a parent of a child who rides this route.
create or replace function rls.family_on_route(p_route uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.route_riders rr where rr.route_id = p_route and rls.is_guardian_of(rr.student_id))
$$;

create or replace function rls.family_on_bus(p_bus uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.bus_routes r where r.bus_id = p_bus and rls.family_on_route(r.id))
$$;

create or replace function rls.route_of_trip(p_trip uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select route_id from public.bus_trips where id = p_trip $$;

-- Notices and calendar entries: who is in the audience.
create or replace function rls.in_audience(p_school uuid, p_audience public.audience, p_class uuid)
returns boolean language sql stable set search_path = ''
as $$
  select rls.is_admin(p_school) or case p_audience
    when 'everyone' then rls.has_role(p_school, '{student,parent,teacher,school_admin,driver}')
    when 'parents'  then rls.has_role(p_school, '{parent}')
    when 'staff'    then rls.is_staff(p_school)
    when 'students' then rls.has_role(p_school, '{student}')
    when 'drivers'  then rls.has_role(p_school, '{driver}')
    when 'class'    then rls.teaches_class(p_class) or rls.in_class_family(p_class)
  end
$$;

-- Caller takes part in this conversation (the parent or the staff member).
create or replace function rls.in_conversation(p_conversation uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
     where c.id = p_conversation
       and (c.guardian_user_id = auth.uid()
            or exists (select 1 from public.memberships m
                        where m.id = c.staff_membership_id and m.user_id = auth.uid()
                          and m.active and m.deleted_at is null))
  )
$$;

-- Ministry viewer may see this school (names only; aggregates via functions).
create or replace function rls.ministry_sees_school(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select rls.aal2() and exists (
    select 1 from public.memberships m
      join public.ministry_scopes ms on ms.membership_id = m.id
      join public.schools s on s.id = p_school and s.deleted_at is null
     where m.user_id = auth.uid() and m.role = 'ministry_viewer' and m.active and m.deleted_at is null
       and (ms.scope_level = 'national'
            or (ms.scope_level = 'region' and ms.region = s.region)
            or (ms.scope_level = 'parish' and ms.parish = s.parish))
  )
$$;

-- Profiles the caller may see besides their own: people at a school
-- where the caller is admin; parents of the caller's students; the
-- teachers and admins at a child's school (for messaging).
create or replace function rls.can_see_profile(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_user = auth.uid()
    or exists (select 1 from public.memberships m
                where m.user_id = p_user and m.deleted_at is null and m.school_id is not null
                  and rls.is_admin(m.school_id))
    or exists (select 1 from public.guardian_links g
                where g.guardian_user_id = p_user and g.deleted_at is null
                  and rls.teaches_student(g.student_id))
    or exists (select 1 from public.students st
                where st.user_id = p_user and st.deleted_at is null and rls.teaches_student(st.id))
    or exists (select 1 from public.memberships m
                where m.user_id = p_user and m.role in ('teacher', 'school_admin')
                  and m.active and m.deleted_at is null
                  and exists (select 1 from public.guardian_links g
                               where g.guardian_user_id = auth.uid() and g.school_id = m.school_id
                                 and g.deleted_at is null))
$$;

revoke all on all functions in schema rls from public, anon;
grant execute on all functions in schema rls to authenticated;
-- private.today_jm stays private: the helpers that use it are
-- SECURITY DEFINER, so they run with the owner's rights.
revoke all on all functions in schema private from public, anon, authenticated;
