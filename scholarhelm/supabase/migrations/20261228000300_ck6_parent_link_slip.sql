-- Checkpoint 6 (owner, Monday 28 December 2026): "Young pupils without a login: YES, let School
-- Admins print the student's permanent QR/link code slip so parents of primary/infant school kids
-- can still scan and link immediately."
--
-- public.admin_student_link_slip(p_student) gives the school admin what one printed slip needs:
-- the school's name, the student's first name and surname, the class and the student's permanent
-- parent code. Nothing else: never the date of birth.
--  - Only an admin of that student's own school (rls.is_admin, which needs the authenticator
--    sign-in). Teachers, parents, students and other schools' admins are refused. Students still
--    read only their own code (student_parent_code); nobody else can read student_link_codes.
--  - One student per call: there is no class or whole-school version (staff exports of class lists
--    stay off until the attorney's review, decisions 236 and 247). A limit of 60 slips an hour per
--    admin stops a loop from printing a whole school one by one.
--  - Every call is a print request and is written in the audit log (who, which student, when),
--    without the code itself.
--  - It works for every student, with or without an email or login.

create or replace function public.admin_student_link_slip(p_student uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_st public.students;
begin
  select st.* into v_st from public.students st where st.id = p_student and st.deleted_at is null;
  if v_st.id is null or not rls.is_admin(v_st.school_id) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('link_slip', v_uid::text, 60, interval '1 hour');
  perform private.audit('read_confidential', v_st.school_id, 'student_link_codes', v_st.id::text, null,
    jsonb_build_object('student_id', v_st.id, 'printed', true), 'Parent link slip printed (the code is not logged)');
  return jsonb_build_object(
    'student_id', v_st.id,
    'school', (select s.name from public.schools s where s.id = v_st.school_id),
    'first_name', coalesce(v_st.preferred_name, v_st.first_name),
    'last_name', v_st.last_name,
    'class', (select c.name from public.classes c where c.id = v_st.class_id),
    'code', private.issue_link_code(v_st.id));
end;
$$;

revoke all on function public.admin_student_link_slip(uuid) from public, anon;
grant execute on function public.admin_student_link_slip(uuid) to authenticated;
