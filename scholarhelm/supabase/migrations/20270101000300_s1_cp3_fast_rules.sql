-- ScholarHelm JA, Stage 1 Checkpoint 3 (Friday 1 January 2027): the four new tables follow the
-- house rules for speed (test 35, the scale audit):
--  * every foreign key has an index that can check it;
--  * every row rule compares columns with the person's facts, worked out once per query
--    (rls.my_... in a sub-select), instead of asking "is this person ..." for every row.
-- Who may read what is exactly the same as in 20270101000100:
--  * Medical & Safety card: the child's parents and the school admin;
--  * a card update request: the parent who sent it and the school admin;
--  * a Spotlight: anyone who may read the student; a concern: the student's teachers and the admin;
--  * homework feedback: the student, their parents, their teachers and the admin.

create index if not exists student_safety_updated_by on public.student_safety (updated_by);
create index if not exists safety_update_requests_requested_by on public.safety_update_requests (requested_by);
create index if not exists safety_update_requests_resolved_by on public.safety_update_requests (resolved_by) where resolved_by is not null;
create index if not exists safety_update_requests_student on public.safety_update_requests (school_id, student_id);
create index if not exists student_notes_created_by on public.student_notes (created_by);
create index if not exists student_notes_school_student on public.student_notes (school_id, student_id);
create index if not exists homework_feedback_graded_by on public.homework_feedback (graded_by);
create index if not exists homework_feedback_school_student on public.homework_feedback (school_id, student_id);

drop policy if exists student_safety_read on public.student_safety;
create policy student_safety_read on public.student_safety for select to authenticated
  using (student_id = any ((select rls.my_children())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy if exists safety_update_requests_read on public.safety_update_requests;
create policy safety_update_requests_read on public.safety_update_requests for select to authenticated
  using (requested_by = (select auth.uid())
         or school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy if exists student_notes_read on public.student_notes;
create policy student_notes_read on public.student_notes for select to authenticated
  using (deleted_at is null and (
    (kind = 'spotlight' and (student_id = any ((select rls.my_visible_students())::uuid[])
                             or school_id = any ((select rls.my_admin_schools())::uuid[])))
    or (kind = 'concern' and (student_id = any ((select rls.my_taught_students())::uuid[])
                              or school_id = any ((select rls.my_admin_schools())::uuid[])))));

drop policy if exists homework_feedback_read on public.homework_feedback;
create policy homework_feedback_read on public.homework_feedback for select to authenticated
  using (student_id = any ((select rls.my_visible_students())::uuid[])
         or school_id = any ((select rls.my_admin_schools())::uuid[]));
