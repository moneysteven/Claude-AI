-- ScholarHelm JA - migration 2200: what the Messages screens need to show
-- names. Profiles of other people are not readable from the browser, so
-- these functions return only the names a person is allowed to see:
--   * a parent sees the teachers of their own child (and the office);
--   * a teacher or the office sees the parents of a pupil they teach;
--   * each side of a conversation sees the other side's name.

-- People a caller may start a conversation with about one child.
create or replace function public.message_contacts(p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid := rls.school_of_student(p_student_id); v_class uuid := rls.class_of_student(p_student_id);
begin
  perform private.require_signed_in();
  if v_school is null then perform private.fail('not_allowed'); end if;
  if rls.is_guardian_of(p_student_id) then
    return coalesce((
      select jsonb_agg(x order by x ->> 'sort', x ->> 'name') from (
        select jsonb_build_object('membership_id', m.id, 'name', coalesce(m.title || ' ', '') || p.last_name,
                 'detail', 'Form teacher', 'sort', '1') as x
          from public.classes c join public.memberships m on m.id = c.form_teacher_id and m.active and m.deleted_at is null
          join public.profiles p on p.id = m.user_id
         where c.id = v_class
        union all
        select jsonb_build_object('membership_id', m.id, 'name', coalesce(m.title || ' ', '') || p.last_name,
                 'detail', string_agg(sj.name, ', ' order by sj.name), 'sort', '2')
          from public.class_subjects cs join public.subjects sj on sj.id = cs.subject_id
          join public.memberships m on m.id = cs.teacher_id and m.active and m.deleted_at is null
          join public.profiles p on p.id = m.user_id
         where cs.class_id = v_class
           and m.id is distinct from (select form_teacher_id from public.classes where id = v_class)
         group by m.id, m.title, p.last_name
        union all
        select jsonb_build_object('membership_id', min(m.id::text)::uuid, 'name', 'School office', 'detail', 'Office and principal', 'sort', '3')
          from public.memberships m
         where m.school_id = v_school and m.role = 'school_admin' and m.active and m.deleted_at is null
        having count(*) > 0
      ) t), '[]'::jsonb);
  elsif rls.teaches_student(p_student_id) or rls.is_admin(v_school) then
    return coalesce((
      select jsonb_agg(jsonb_build_object('user_id', g.guardian_user_id, 'name', p.first_name || ' ' || p.last_name,
                                          'detail', initcap(g.relationship::text)) order by g.is_primary desc, p.last_name)
        from public.guardian_links g join public.profiles p on p.id = g.guardian_user_id
       where g.student_id = p_student_id and g.deleted_at is null), '[]'::jsonb);
  end if;
  perform private.fail('not_allowed');
end;
$$;

-- The caller's conversations, newest activity first.
create or replace function public.my_conversations()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(row order by row ->> 'last_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', c.id, 'subject', c.subject, 'closed', c.closed_at is not null, 'school_id', c.school_id,
      'student', st.first_name || ' ' || st.last_name,
      'with', case when c.guardian_user_id = auth.uid()
                   then coalesce(sm.title || ' ', '') || sp.last_name
                   else gp.first_name || ' ' || gp.last_name end,
      'last_body', (select left(m.body, 120) from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
      'last_from_me', (select m.sender_user_id = auth.uid() from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
      'last_at', (select max(m.created_at) from public.messages m where m.conversation_id = c.id)) as row
      from public.conversations c
      join public.students st on st.id = c.student_id
      join public.profiles gp on gp.id = c.guardian_user_id
      join public.memberships sm on sm.id = c.staff_membership_id
      join public.profiles sp on sp.id = sm.user_id
     where rls.in_conversation(c.id)
  ) t
$$;

-- Is messaging open at this school right now? (Same rule the send
-- functions enforce; the screen uses it to explain, not to protect.)
create or replace function public.messaging_open_now(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case when rls.has_role(p_school, '{parent,teacher,school_admin}') then private.messaging_open(p_school) end
$$;

revoke execute on function public.message_contacts(uuid), public.my_conversations(), public.messaging_open_now(uuid) from public, anon;
grant execute on function public.message_contacts(uuid), public.my_conversations(), public.messaging_open_now(uuid) to authenticated;
