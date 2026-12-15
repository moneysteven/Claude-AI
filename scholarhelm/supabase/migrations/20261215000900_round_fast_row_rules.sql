-- ScholarHelm JA - loopholes round (15 December 2026), part 3: faster
-- row rules and missing indexes.
--
-- Measured on a large FAKE school (scripts/perf: 1,500 students, 60
-- teachers, a term of registers and marks), the row rules called a
-- helper function for every row, each doing its own join on
-- memberships: a teacher reading attendance registers took over 12 s
-- (it timed out), assessments 4.9 s, the admin's merit points 4.3 s.
--
-- Supabase's RLS performance advice: put the person's facts in a
-- sub-select so they are worked out ONCE per query (an "initPlan"), and
-- compare columns against that answer, which can also use an index.
-- The new helpers below return the person's facts as arrays (schools
-- where they are admin, classes they teach, their children, ...). The
-- rules mean exactly the same as before; only the order of work changes.
-- Every helper keeps the same checks as the one it replaces (active
-- membership, not deleted, the authenticator code for staff).

-- ---------------------------------------------------------------
-- 1. The person's facts, once per query
-- ---------------------------------------------------------------
-- Schools where the person has one of these roles (role_verified: staff
-- need the authenticator code; drivers the code or a remembered phone).
create or replace function rls.my_schools_with(p_roles public.member_role[])
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct m.school_id), '{}')
    from public.memberships m
    join public.schools s on s.id = m.school_id and s.deleted_at is null
   where m.user_id = auth.uid() and m.active and m.deleted_at is null
     and m.role = any (p_roles) and rls.role_verified(m.role)
$$;

create or replace function rls.my_admin_schools()
returns uuid[] language sql stable security definer set search_path = ''
as $$ select rls.my_schools_with('{school_admin}') $$;

create or replace function rls.my_staff_schools()
returns uuid[] language sql stable security definer set search_path = ''
as $$ select rls.my_schools_with('{teacher,school_admin}') $$;

-- Schools where the person holds a staff power (has_cap).
create or replace function rls.my_cap_schools(p_cap public.staff_capability)
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct m.school_id), '{}')
    from public.memberships m
    join public.schools s on s.id = m.school_id and s.deleted_at is null
   where rls.aal2() and m.user_id = auth.uid() and m.active and m.deleted_at is null
     and m.role in ('teacher', 'school_admin') and p_cap = any (m.capabilities)
$$;

-- Classes the person teaches (teaches_class): form teacher or a subject teacher.
create or replace function rls.my_taught_classes()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct c.id), '{}')
    from public.memberships m
    join public.classes c on c.school_id = m.school_id and c.deleted_at is null
   where rls.aal2() and m.user_id = auth.uid() and m.role = 'teacher' and m.active and m.deleted_at is null
     and (c.form_teacher_id = m.id
          or exists (select 1 from public.class_subjects cs where cs.class_id = c.id and cs.teacher_id = m.id))
$$;

-- Students in the classes the person teaches (teaches_student).
create or replace function rls.my_taught_students()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(st.id), '{}')
    from public.students st
   where st.deleted_at is null and st.class_id = any ((select rls.my_taught_classes())::uuid[])
$$;

-- The person's children (is_guardian_of) and their own student record
-- (is_student_self).
create or replace function rls.my_children()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct g.student_id), '{}')
    from public.guardian_links g
    join public.students st on st.id = g.student_id and st.deleted_at is null
    join public.memberships m on m.user_id = g.guardian_user_id and m.school_id = g.school_id
                             and m.role = 'parent' and m.active and m.deleted_at is null
   where g.guardian_user_id = auth.uid() and g.deleted_at is null
$$;

create or replace function rls.my_self_students()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(st.id), '{}')
    from public.students st
    join public.memberships m on m.user_id = st.user_id and m.school_id = st.school_id
                             and m.role = 'student' and m.active and m.deleted_at is null
   where st.user_id = auth.uid() and st.deleted_at is null and st.status = 'enrolled'
$$;

-- Self and children together.
create or replace function rls.my_family_students()
returns uuid[] language sql stable security definer set search_path = ''
as $$ select rls.my_children() || rls.my_self_students() $$;

-- Classes of the person's own children or of themselves (in_class_family).
create or replace function rls.my_family_classes()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct st.class_id), '{}')
    from public.students st
   where st.deleted_at is null and st.class_id is not null and st.id = any ((select rls.my_family_students())::uuid[])
$$;

-- Students whose records the person may read (can_read_student), except
-- whole schools for the admin, which the rules check by school_id.
create or replace function rls.my_visible_students()
returns uuid[] language sql stable security definer set search_path = ''
as $$ select rls.my_family_students() || rls.my_taught_students() $$;

-- Class subjects of classes the person may read (can_read_class).
create or replace function rls.my_readable_class_subjects()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(cs.id), '{}')
    from public.class_subjects cs
   where cs.class_id = any ((select rls.my_taught_classes() || rls.my_family_classes())::uuid[])
      or cs.school_id = any ((select rls.my_admin_schools())::uuid[])
$$;

revoke all on function rls.my_schools_with(public.member_role[]), rls.my_admin_schools(), rls.my_staff_schools(),
  rls.my_cap_schools(public.staff_capability), rls.my_taught_classes(), rls.my_taught_students(), rls.my_children(),
  rls.my_self_students(), rls.my_family_students(), rls.my_family_classes(), rls.my_visible_students(),
  rls.my_readable_class_subjects() from public, anon;
grant execute on function rls.my_schools_with(public.member_role[]), rls.my_admin_schools(), rls.my_staff_schools(),
  rls.my_cap_schools(public.staff_capability), rls.my_taught_classes(), rls.my_taught_students(), rls.my_children(),
  rls.my_self_students(), rls.my_family_students(), rls.my_family_classes(), rls.my_visible_students(),
  rls.my_readable_class_subjects() to authenticated;

-- ---------------------------------------------------------------
-- 2. The rules, rewritten with the facts worked out once
-- ---------------------------------------------------------------
-- Pattern: column = any ((select rls.my_x())::uuid[]). The extra brackets make
-- PostgreSQL run the helper once per query, not once per row.

-- Attendance registers: teacher of the class, the admin, or a family
-- whose child has a mark in it.
-- The registers holding a mark of the person's own child (or of
-- themselves), worked out once. Runs as the reader role, row rules apply.
create or replace function records.my_family_registers()
returns uuid[] language sql stable security definer set search_path = ''
as $$ select coalesce(array_agg(distinct m.register_id), '{}') from public.attendance_marks m
       where m.student_id = any ((select rls.my_family_students())::uuid[]) $$;
alter function records.my_family_registers() owner to scholarhelm_record_reader;
revoke all on function records.my_family_registers() from public, anon;
grant execute on function records.my_family_registers() to authenticated;
drop policy attendance_registers_read on public.attendance_registers;
create policy attendance_registers_read on public.attendance_registers for select to authenticated
  using (class_id = any ((select rls.my_taught_classes())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[])
         or id = any ((select records.my_family_registers())::uuid[]));
drop function records.register_has_visible_mark(uuid);

drop policy attendance_marks_read on public.attendance_marks;
create policy attendance_marks_read on public.attendance_marks for select to authenticated
  using (student_id = any ((select rls.my_visible_students())::uuid[]) or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy marks_read on public.marks;
create policy marks_read on public.marks for select to authenticated
  using (student_id = any ((select rls.my_taught_students())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[])
         or (student_id = any ((select rls.my_family_students())::uuid[]) and rls.assessment_released(assessment_id)));

drop policy assessments_read on public.assessments;
create policy assessments_read on public.assessments for select to authenticated
  using (deleted_at is null and class_subject_id = any ((select rls.my_readable_class_subjects())::uuid[]));

drop policy homework_read on public.homework;
create policy homework_read on public.homework for select to authenticated
  using (deleted_at is null and class_subject_id = any ((select rls.my_readable_class_subjects())::uuid[]));

drop policy study_lists_read on public.study_lists;
create policy study_lists_read on public.study_lists for select to authenticated
  using (deleted_at is null and class_subject_id = any ((select rls.my_readable_class_subjects())::uuid[]));

drop policy merit_points_read on public.merit_points;
create policy merit_points_read on public.merit_points for select to authenticated
  using (deleted_at is null
         and (student_id = any ((select rls.my_visible_students())::uuid[]) or school_id = any ((select rls.my_admin_schools())::uuid[])));

drop policy homework_completions_read on public.homework_completions;
create policy homework_completions_read on public.homework_completions for select to authenticated
  using (student_id = any ((select rls.my_visible_students())::uuid[]) or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy sba_stage_done_read on public.sba_stage_done;
create policy sba_stage_done_read on public.sba_stage_done for select to authenticated
  using (student_id = any ((select rls.my_visible_students())::uuid[]) or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy study_ticks_read on public.study_ticks;
create policy study_ticks_read on public.study_ticks for select to authenticated
  using (student_id = any ((select rls.my_visible_students())::uuid[]) or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy guardian_links_read on public.guardian_links;
create policy guardian_links_read on public.guardian_links for select to authenticated
  using (deleted_at is null
         and (guardian_user_id = (select auth.uid())
              or student_id = any ((select rls.my_taught_students())::uuid[])
              or school_id = any ((select rls.my_admin_schools())::uuid[])));

drop policy memberships_read on public.memberships;
create policy memberships_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid())
         or (deleted_at is null and school_id is not null and school_id = any ((select rls.my_admin_schools())::uuid[])));

drop policy classes_read on public.classes;
create policy classes_read on public.classes for select to authenticated
  using (deleted_at is null
         and (school_id = any ((select rls.my_staff_schools())::uuid[]) or id = any ((select rls.my_family_classes())::uuid[])));

drop policy class_subjects_read on public.class_subjects;
create policy class_subjects_read on public.class_subjects for select to authenticated
  using (school_id = any ((select rls.my_staff_schools())::uuid[]) or class_id = any ((select rls.my_family_classes())::uuid[]));

drop policy timetable_slots_read on public.timetable_slots;
create policy timetable_slots_read on public.timetable_slots for select to authenticated
  using (school_id = any ((select rls.my_staff_schools())::uuid[]) or class_id = any ((select rls.my_family_classes())::uuid[]));

drop policy students_read on public.students;
create policy students_read on public.students for select to authenticated
  using (deleted_at is null and id = any ((select rls.my_family_students())::uuid[]));
drop policy students_read_records on public.students;
create policy students_read_records on public.students for select to scholarhelm_record_reader
  using (deleted_at is null
         and (id = any ((select rls.my_visible_students())::uuid[])
              or school_id = any ((select rls.my_admin_schools())::uuid[])
              or school_id = any ((select rls.my_cap_schools('counsellor'))::uuid[])
              or school_id = any ((select rls.my_cap_schools('behaviour_lead'))::uuid[])
              or school_id = any ((select rls.my_cap_schools('fees_clerk'))::uuid[])));

drop policy incidents_read on public.incidents;
create policy incidents_read on public.incidents for select to authenticated
  using (deleted_at is null
         and (reported_by = (select auth.uid())
              or school_id = any ((select rls.my_admin_schools())::uuid[])
              or school_id = any ((select rls.my_cap_schools('behaviour_lead'))::uuid[])));

drop policy absence_notes_read on public.absence_notes;
create policy absence_notes_read on public.absence_notes for select to authenticated
  using (deleted_at is null
         and (submitted_by = (select auth.uid())
              or student_id = any ((select rls.my_children())::uuid[])
              or student_id = any ((select rls.my_taught_students())::uuid[])
              or school_id = any ((select rls.my_admin_schools())::uuid[])));

drop policy progress_reports_read on public.progress_reports;
create policy progress_reports_read on public.progress_reports for select to authenticated
  using (student_id = any ((select rls.my_children())::uuid[])
         or student_id = any ((select rls.my_taught_students())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy notifications_read on public.notifications;
create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

-- Settings tables read by every member (has_role without driver).
drop policy academic_years_read on public.academic_years;
create policy academic_years_read on public.academic_years for select to authenticated
  using (school_id = any ((select rls.my_schools_with('{student,parent,teacher,school_admin}'))::uuid[]));
drop policy terms_read on public.terms;
create policy terms_read on public.terms for select to authenticated
  using (school_id = any ((select rls.my_schools_with('{student,parent,teacher,school_admin}'))::uuid[]));
drop policy subjects_read on public.subjects;
create policy subjects_read on public.subjects for select to authenticated
  using (school_id = any ((select rls.my_schools_with('{student,parent,teacher,school_admin}'))::uuid[]));
drop policy grading_bands_read on public.grading_bands;
create policy grading_bands_read on public.grading_bands for select to authenticated
  using (school_id = any ((select rls.my_schools_with('{student,parent,teacher,school_admin}'))::uuid[]));
drop policy grading_scales_read on public.grading_scales;
create policy grading_scales_read on public.grading_scales for select to authenticated
  using (school_id = any ((select rls.my_schools_with('{student,parent,teacher,school_admin}'))::uuid[]));

-- ---------------------------------------------------------------
-- 3. Missing indexes (found with EXPLAIN ANALYZE on the large school)
-- ---------------------------------------------------------------
create index if not exists assessments_class_subject on public.assessments (class_subject_id) where deleted_at is null;
create index if not exists class_subjects_teacher on public.class_subjects (teacher_id);
create index if not exists classes_form_teacher on public.classes (form_teacher_id) where deleted_at is null;
create index if not exists attendance_registers_school_date on public.attendance_registers (school_id, register_date);
create index if not exists incidents_school_at on public.incidents (school_id, occurred_at desc) where deleted_at is null;
create index if not exists incidents_reported_by on public.incidents (reported_by, occurred_at desc) where deleted_at is null;
create index if not exists merit_points_school on public.merit_points (school_id, term_id) where deleted_at is null;
create index if not exists homework_completions_student on public.homework_completions (student_id);
create index if not exists timetable_slots_class on public.timetable_slots (class_id, weekday);
create index if not exists students_school on public.students (school_id, last_name, first_name) where deleted_at is null;
create index if not exists guardian_links_school on public.guardian_links (school_id) where deleted_at is null;
create index if not exists memberships_user on public.memberships (user_id) where deleted_at is null;
