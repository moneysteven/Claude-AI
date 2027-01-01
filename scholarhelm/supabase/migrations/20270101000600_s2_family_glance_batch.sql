-- Stage 2 follow-up: parent Home's "Today at a glance" asks for every child's term average in one request.
--
-- The glance first called family_progress once per child, which repeats a request per row (the N+1 pattern
-- the 29 December pass removed) and spends the per-minute write allowance faster on every Home visit.
-- family_glance returns, for each of the signed-in person's own children (or the student themself), the same
-- term average and colour cut-offs family_progress gives, using family_progress itself so the numbers and
-- the checks are identical. It reads only the caller's own family (rls.my_family_students).

create or replace function public.family_glance()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_kid uuid; v_p jsonb; v_out jsonb := '[]'::jsonb;
begin
  perform private.require_signed_in();
  for v_kid in select unnest(rls.my_family_students()) loop
    v_p := public.family_progress(v_kid);
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'student_id', v_kid, 'term_average', v_p -> 'term_average', 'cutoffs', v_p -> 'cutoffs'));
  end loop;
  return v_out;
end;
$$;
revoke all on function public.family_glance() from public, anon;
grant execute on function public.family_glance() to authenticated;
