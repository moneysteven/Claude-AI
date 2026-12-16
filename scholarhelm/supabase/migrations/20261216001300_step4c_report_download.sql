-- Step 4c (owner, Wednesday 16 December 2026, "whats not done yet do them"):
-- download a term report as a PDF.
--
-- The app builds the PDF itself (real text, no picture) from what this
-- function returns. The function is the gate:
-- - a fresh sign-in (within 5 minutes), as for other sensitive actions;
-- - families (a guardian of the child) and staff who teach the child or
--   the school admin, through the same rule as reading the report
--   (`rls.can_read_student`); a student downloads nothing (they can still
--   read and print their released report);
-- - released reports only, for everyone, staff included;
-- - every download is written to the audit log as an export, and counts in
--   the read limits.

create or replace function public.term_report_download(p_student uuid, p_term uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v jsonb; v_rc public.report_cards; v_school uuid; v_demo boolean;
begin
  perform private.require_fresh_sign_in();
  perform private.count_read();
  if p_student is null or p_term is null or not rls.can_read_student(p_student) then perform private.fail('not_allowed'); end if;
  -- Parents and staff; not the student themself.
  if not (rls.is_guardian_of(p_student) or rls.teaches_student(p_student) or rls.is_admin(rls.school_of_student(p_student))) then
    perform private.fail('not_allowed', 'Only parents and the child''s teachers can download the report. You can still read and print it.');
  end if;
  perform private.hit_rate_limit('report_download', v_uid::text, 30, interval '1 hour');
  select * into v_rc from public.report_cards where student_id = p_student and term_id = p_term;
  if v_rc.id is null or v_rc.status <> 'published' then
    perform private.fail('not_found', 'This term''s report is not released yet, so it cannot be downloaded.');
  end if;
  v := private.term_report_unlogged(p_student, p_term);
  select s.school_id, sc.is_demo into v_school, v_demo from public.students s join public.schools sc on sc.id = s.school_id where s.id = p_student;
  perform private.audit('export', v_school, 'report_cards', v_rc.id::text, null,
    jsonb_build_object('student_id', p_student, 'term_id', p_term, 'format', 'pdf'), 'Term report downloaded as a PDF');
  return v || jsonb_build_object('term_id', p_term, 'demo', coalesce(v_demo, false),
    'downloaded_by', (select p.first_name || ' ' || p.last_name from public.profiles p where p.id = v_uid),
    'downloaded_at', now());
end;
$$;

revoke all on function public.term_report_download(uuid, uuid) from public, anon;
grant execute on function public.term_report_download(uuid, uuid) to authenticated;
