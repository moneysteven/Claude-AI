-- ScholarHelm JA - Helm AI, Stage 3 Part 4: access (owner's all-in-one prompt, Friday 1 January 2027).
--
-- "Parents can switch Helm AI off for their child at any time." A guardian of the child (any of them)
-- switches it off or back on; while it is off, the child (when 13 or over) has no Helm AI button and the
-- server refuses every question and every action ('parent_off'), the same as the school's own switch.
-- Everything else in Part 4 is in the Edge Function (supabase/functions/helm): only the person's own
-- session, ownership checked again by every tool, and a locked card for anyone else's child, class or
-- school, whether asked by name or by id.

create table public.helm_child_settings (
  student_id uuid primary key references public.students(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  helm_off boolean not null default false,
  set_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create index helm_child_settings_school on public.helm_child_settings (school_id);
create index helm_child_settings_set_by on public.helm_child_settings (set_by);
alter table public.helm_child_settings enable row level security;
grant select on public.helm_child_settings to authenticated;
-- The child's guardians and the child themselves can read it (the child sees why Helm AI is off).
create policy helm_child_settings_read on public.helm_child_settings for select to authenticated
  using (rls.is_guardian_of(student_id) or exists (select 1 from public.students s where s.id = student_id and s.user_id = (select auth.uid())));
create trigger zz_audit after insert or update or delete on public.helm_child_settings
  for each row execute function private.write_audit();

create function public.helm_child_set(p_student uuid, p_off boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid;
begin
  if p_student is null or p_off is null or not rls.is_guardian_of(p_student) then perform private.fail('not_allowed'); end if;
  select school_id into v_school from public.students where id = p_student and deleted_at is null;
  if v_school is null then perform private.fail('not_found'); end if;
  insert into public.helm_child_settings (student_id, school_id, helm_off, set_by, updated_at) values (p_student, v_school, p_off, v_uid, now())
  on conflict (student_id) do update set helm_off = excluded.helm_off, set_by = excluded.set_by, updated_at = now();
  return jsonb_build_object('student_id', p_student, 'helm_off', p_off);
end;
$$;
revoke all on function public.helm_child_set(uuid, boolean) from public, anon;
grant execute on function public.helm_child_set(uuid, boolean) to authenticated;

-- The rules, as before (20261229000100_helm.sql), with the parent's switch added for students.
create or replace function private.helm_blocked(p_user uuid, p_school uuid, p_role public.member_role)
returns text language plpgsql stable security definer set search_path = ''
as $$
declare v_set public.helm_settings; v_demo boolean; v_dob date; v_student uuid;
begin
  if p_user is null then return 'not_signed_in'; end if;
  if p_role not in ('parent', 'student', 'teacher', 'school_admin') then return 'role_not_supported'; end if;
  -- The caller really holds this role at this school (active, verified, school not removed).
  if not exists (select 1 from public.memberships m join public.schools s on s.id = m.school_id and s.deleted_at is null
                  where m.user_id = p_user and m.school_id = p_school and m.role = p_role
                    and m.active and m.deleted_at is null and rls.role_verified(m.role)) then
    return 'not_allowed';
  end if;
  select s.is_demo into v_demo from public.schools s where s.id = p_school;
  if not coalesce(v_demo, false) and not (select l.real_data_approved from private.helm_launch l where l.id) then
    return 'coming_soon';
  end if;
  select * into v_set from public.helm_settings where school_id = p_school;
  if found then
    if not v_set.enabled then return 'school_off'; end if;
    if (p_role = 'parent' and not v_set.parent_on) or (p_role = 'student' and not v_set.student_on)
       or (p_role = 'teacher' and not v_set.teacher_on) or (p_role = 'school_admin' and not v_set.admin_on) then
      return 'role_off';
    end if;
  end if;
  -- Students: 13 and over only for now. No date of birth on record: hidden (fail safe).
  if p_role = 'student' then
    select st.id, st.date_of_birth into v_student, v_dob from public.students st
     where st.user_id = p_user and st.school_id = p_school and st.deleted_at is null limit 1;
    if v_dob is null or v_dob > (private.today_jm() - interval '13 years')::date then return 'under_13'; end if;
    -- Stage 3, Part 4: a parent switched it off for this child.
    if exists (select 1 from public.helm_child_settings c where c.student_id = v_student and c.helm_off) then return 'parent_off'; end if;
  end if;
  return null;
end;
$$;
revoke all on function private.helm_blocked(uuid, uuid, public.member_role) from public, anon, authenticated;
