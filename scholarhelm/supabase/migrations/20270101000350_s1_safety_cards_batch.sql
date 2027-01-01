-- ScholarHelm JA, Stage 1 Checkpoint 3 fix (Friday 1 January 2027): My Children asked the server for
-- each child's Medical & Safety card one at a time, so a family with five children made five calls
-- (the N+1 test). public.student_safety_cards gives every card the parent asks for in one call, or,
-- with no list, every card of the parent's own children.
-- Who may read a card is exactly the same as public.student_safety_card: the child's parents and the
-- school admin; asking for a child you may not see refuses the whole call. The read is logged as
-- before (one list entry per school, counting the cards read).

-- One card's contents, shared by both functions. Not callable from the browser.
create or replace function private.safety_card_json(p_student uuid, p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v public.student_safety; v_open int;
begin
  select * into v from public.student_safety where student_id = p_student;
  select count(*)::int into v_open from public.safety_update_requests r
   where r.student_id = p_student and r.resolved_at is null
     and (rls.is_admin(p_school) or r.requested_by = auth.uid());
  return jsonb_build_object(
    'student_id', p_student,
    'name', private.student_name(p_student),
    'allergies', v.allergies,
    'medical_notes', v.medical_notes,
    'contacts', (
      select coalesce(jsonb_agg(c order by c ->> 'n'), '[]'::jsonb) from (
        select jsonb_build_object('n', 1, 'name', v.contact1_name, 'relationship', v.contact1_relationship, 'phone', v.contact1_phone) as c
         where v.contact1_name is not null
        union all
        select jsonb_build_object('n', 2, 'name', v.contact2_name, 'relationship', v.contact2_relationship, 'phone', v.contact2_phone)
         where v.contact2_name is not null) q),
    'updated_at', v.updated_at,
    'open_requests', v_open,
    'can_edit', rls.is_admin(p_school));
end;
$$;

-- One student's card (unchanged answer; now shares the body above).
create or replace function public.student_safety_card(p_student uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student);
begin
  perform private.require_signed_in();
  if v_school is null or not (rls.is_guardian_of(p_student) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed');
  end if;
  perform private.log_list('student_safety_card', v_school, 1);
  return private.safety_card_json(p_student, v_school);
end;
$$;

-- Several students' cards in one call, in the order asked (repeats dropped). At most 20 at once.
-- With no list (null), the cards of the caller's own children, so My Children can ask for them at the
-- same time as the list of children instead of after it (open time).
create or replace function public.student_safety_cards(p_students uuid[] default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_ids uuid[]; v_id uuid; v_school uuid; v_out jsonb := '[]'::jsonb; v_schools uuid[] := '{}'; v_counts int[] := '{}'; i int;
begin
  perform private.require_signed_in();
  if p_students is null then
    v_ids := rls.my_children();
  else
    select coalesce(array_agg(x order by first_at), '{}') into v_ids
      from (select x, min(o) as first_at from unnest(p_students) with ordinality as u(x, o) where x is not null group by x) d;
    if cardinality(v_ids) > 20 then perform private.fail('invalid_input', 'Ask for at most 20 cards at once.'); end if;
  end if;
  foreach v_id in array v_ids loop
    v_school := rls.school_of_student(v_id);
    if v_school is null or not (rls.is_guardian_of(v_id) or rls.is_admin(v_school)) then
      perform private.fail('not_allowed');
    end if;
    i := array_position(v_schools, v_school);
    if i is null then v_schools := v_schools || v_school; v_counts := v_counts || 1;
    else v_counts[i] := v_counts[i] + 1; end if;
  end loop;
  for i in 1 .. coalesce(cardinality(v_schools), 0) loop
    perform private.log_list('student_safety_card', v_schools[i], v_counts[i]);
  end loop;
  foreach v_id in array v_ids loop
    v_out := v_out || jsonb_build_array(private.safety_card_json(v_id, rls.school_of_student(v_id)));
  end loop;
  return v_out;
end;
$$;

revoke all on function private.safety_card_json(uuid, uuid) from public, anon, authenticated;
revoke all on function public.student_safety_cards(uuid[]) from public, anon;
grant execute on function public.student_safety_cards(uuid[]) to authenticated;
