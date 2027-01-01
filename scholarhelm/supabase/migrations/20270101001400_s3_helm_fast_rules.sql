-- Stage 3 (Helm AI), found by the full database test run (test 35, scale audit), Friday 1 January 2027.
-- 1. Row rules work out the person's facts once per query (rls.my_... in a sub-select) instead of asking
--    "is this person admin / a parent ..." for every row. Same people see the same rows as before.
-- 2. Every foreign key has an index that can check it (the partial indexes did not count).

drop policy helm_docs_read on public.helm_docs;
create policy helm_docs_read on public.helm_docs for select to authenticated
  using (deleted_at is null and (school_id = any ((select rls.my_schools_with('{parent,student,teacher,school_admin}'))::uuid[])
                                 or school_id = any ((select rls.my_guardian_schools())::uuid[])));

drop policy helm_chunks_read on public.helm_chunks;
create policy helm_chunks_read on public.helm_chunks for select to authenticated
  using ((school_id = any ((select rls.my_schools_with('{parent,student,teacher,school_admin}'))::uuid[])
          or school_id = any ((select rls.my_guardian_schools())::uuid[]))
         and exists (select 1 from public.helm_docs d where d.id = helm_chunks.doc_id and d.deleted_at is null));

drop policy helm_child_settings_read on public.helm_child_settings;
create policy helm_child_settings_read on public.helm_child_settings for select to authenticated
  using (student_id = any ((select rls.my_children())::uuid[]) or student_id = any ((select rls.my_self_students())::uuid[]));

drop policy helm_alerts_admin on public.helm_alerts;
create policy helm_alerts_admin on public.helm_alerts for select to authenticated
  using (school_id = any ((select rls.my_admin_schools())::uuid[]));

drop policy helm_traces_admin on public.helm_traces;
create policy helm_traces_admin on public.helm_traces for select to authenticated
  using (school_id = any ((select rls.my_admin_schools())::uuid[]));

create index helm_docs_school_fk on public.helm_docs (school_id);
create index helm_reminders_school_fk on public.helm_reminders (school_id);
create index helm_reminders_user_fk on public.helm_reminders (user_id);
