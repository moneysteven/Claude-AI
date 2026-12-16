-- Step 4b: search for staff. A teacher finds a student or a class by name
-- among the pupils and classes they teach; the school admin searches the
-- whole school. Families and students are refused. Each search is a list
-- of personal data, so it is counted and logged like the other lists.

create or replace function private.staff_search_unlogged(p_school uuid, p_q text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_q text := btrim(coalesce(p_q, '')); v_admin boolean;
begin
  if p_school is null or not (rls.is_admin(p_school) or (rls.has_role(p_school, '{teacher}') and rls.role_verified('teacher'))) then
    perform private.fail('not_allowed', 'Search is for staff.');
  end if;
  if char_length(v_q) < 2 or char_length(v_q) > 40 then perform private.fail('invalid_input', 'Type 2 to 40 letters.'); end if;
  v_q := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');
  v_admin := rls.is_admin(p_school);
  return jsonb_build_object(
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.last_name || ', ' || coalesce(s.preferred_name, s.first_name),
                            'class', c.name, 'number', s.student_number) order by s.last_name, s.first_name)
                     from (select * from public.students s
                            where s.school_id = p_school and s.deleted_at is null
                              and (s.first_name ilike '%' || v_q || '%' or s.last_name ilike '%' || v_q || '%' or s.preferred_name ilike '%' || v_q || '%'
                                   or (s.first_name || ' ' || s.last_name) ilike '%' || v_q || '%' or s.student_number ilike v_q || '%')
                              and (v_admin or rls.teaches_student(s.id))
                            order by s.last_name, s.first_name limit 30) s
                     left join public.classes c on c.id = s.class_id), '[]'::jsonb),
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
                            'pupils', (select count(*) from public.students st where st.class_id = c.id and st.deleted_at is null and st.status = 'enrolled'))
                          order by c.grade_level, c.name)
                     from public.classes c
                    where c.school_id = p_school and c.deleted_at is null and c.name ilike '%' || v_q || '%'
                      and (v_admin or rls.teaches_class(c.id))), '[]'::jsonb));
end;
$$;

create or replace function public.staff_search(p_school uuid, p_q text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  perform private.hit_rate_limit('staff_search', auth.uid()::text, 120, interval '1 hour');
  v := private.staff_search_unlogged(p_school, p_q);
  perform private.log_list('staff_search', p_school, jsonb_array_length(v -> 'students'));
  return v;
end;
$$;

revoke all on function public.staff_search(uuid, text), private.staff_search_unlogged(uuid, text) from public, anon;
grant execute on function public.staff_search(uuid, text) to authenticated;
