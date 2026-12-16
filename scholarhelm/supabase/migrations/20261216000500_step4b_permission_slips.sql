-- Step 4b: permission slips. A teacher (of that class) or the school admin
-- sends a trip or activity form to a class. Each parent answers Yes or No
-- (with an optional note) for their own child. The teacher sees who has
-- answered and who is still waiting, and can send one reminder.
-- Lists of children's answers are counted and logged (POST-only functions).

create table public.permission_slips (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  class_id uuid not null references public.classes(id),
  title text not null check (char_length(title) between 2 and 80),
  details text check (details is null or char_length(details) <= 1000),
  event_on date not null,
  reply_by date not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  reminded_at timestamptz,
  deleted_at timestamptz,
  check (reply_by <= event_on)
);
create index permission_slips_class on public.permission_slips (class_id, event_on desc);

create table public.permission_slip_replies (
  slip_id uuid not null references public.permission_slips(id) on delete cascade,
  student_id uuid not null references public.students(id),
  school_id uuid not null references public.schools(id),
  answer boolean not null,
  note text check (note is null or char_length(note) <= 300),
  answered_by uuid not null references public.profiles(id),
  answered_at timestamptz not null default now(),
  primary key (slip_id, student_id)
);

alter table public.permission_slips enable row level security;
alter table public.permission_slip_replies enable row level security;
-- Reads: staff who teach the class and the admin; families of that class.
create policy permission_slips_read on public.permission_slips for select to authenticated
  using (deleted_at is null and (rls.teaches_class(class_id) or rls.is_admin(school_id) or rls.in_class_family(class_id)));
-- A reply: the child's own guardians, the class's teachers and the admin. Never another family.
create policy permission_slip_replies_read on public.permission_slip_replies for select to authenticated
  using (rls.is_guardian_of(student_id) or rls.is_admin(school_id)
         or rls.teaches_class((select s.class_id from public.permission_slips s where s.id = slip_id)));
-- No insert, update or delete rules: every change goes through the functions below.
revoke all on public.permission_slips, public.permission_slip_replies from anon;
grant select on public.permission_slips, public.permission_slip_replies to authenticated;

create trigger zz_audit after insert or update or delete on public.permission_slips for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.permission_slip_replies for each row execute function private.write_audit();

create or replace function public.send_permission_slip(p_class uuid, p_title text, p_details text, p_event_on date, p_reply_by date)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_class text; v_id uuid; v_title text; v_details text; k record;
begin
  select c.school_id, c.name into v_school, v_class from public.classes c where c.id = p_class and c.deleted_at is null;
  if v_school is null or not (rls.teaches_class(p_class) or rls.is_admin(v_school)) then
    perform private.fail('not_allowed', 'Only the class''s teachers or the school admin can send a slip to this class.');
  end if;
  perform private.hit_rate_limit('permission_slip', v_uid::text, 20, interval '1 day');
  v_title := private.clean_text(p_title, 'title', 2, 80);
  v_details := nullif(btrim(coalesce(p_details, '')), '');
  if v_details is not null then v_details := private.clean_text(v_details, 'details', 1, 1000); end if;
  if p_event_on is null or p_event_on < private.today_jm() or p_event_on > private.today_jm() + 365 then
    perform private.fail('invalid_input', 'Choose the day of the trip or activity, within the next year.');
  end if;
  if p_reply_by is null or p_reply_by < private.today_jm() or p_reply_by > p_event_on then
    perform private.fail('invalid_input', 'The answer-by date must be from today up to the day itself.');
  end if;
  insert into public.permission_slips (school_id, class_id, title, details, event_on, reply_by, created_by)
  values (v_school, p_class, v_title, v_details, p_event_on, p_reply_by, v_uid) returning id into v_id;
  for k in select s.id from public.students s where s.class_id = p_class and s.deleted_at is null and s.status = 'enrolled' loop
    perform private.notify_guardians(k.id, 'permission_slip', 'Permission slip: ' || left(v_title, 90),
      'For ' || private.student_name(k.id) || ', ' || v_class || '. Please answer by ' || private.long_date(p_reply_by) || '.', '/slips');
  end loop;
  return v_id;
end;
$$;

create or replace function public.answer_permission_slip(p_slip uuid, p_student uuid, p_yes boolean, p_note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s public.permission_slips; v_note text;
begin
  select * into v_s from public.permission_slips where id = p_slip and deleted_at is null;
  -- Only a guardian of this child, and only for a slip sent to the child's class.
  if v_s.id is null or p_student is null or not rls.is_guardian_of(p_student)
     or rls.class_of_student(p_student) is distinct from v_s.class_id then
    perform private.fail('not_allowed');
  end if;
  if p_yes is null then perform private.fail('invalid_input', 'Choose Yes or No.'); end if;
  if v_s.event_on < private.today_jm() then perform private.fail('invalid_input', 'This trip or activity has already happened.'); end if;
  perform private.hit_rate_limit('permission_slip_answer', v_uid::text, 60, interval '1 hour');
  v_note := nullif(btrim(coalesce(p_note, '')), '');
  if v_note is not null then v_note := private.clean_text(v_note, 'note', 1, 300); end if;
  insert into public.permission_slip_replies (slip_id, student_id, school_id, answer, note, answered_by)
  values (p_slip, p_student, v_s.school_id, p_yes, v_note, v_uid)
  on conflict (slip_id, student_id) do update set answer = excluded.answer, note = excluded.note,
    answered_by = excluded.answered_by, answered_at = now();
end;
$$;

-- One reminder per slip, to the families who have not answered.
create or replace function public.remind_permission_slip(p_slip uuid)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s public.permission_slips; v_n int := 0; k record;
begin
  select * into v_s from public.permission_slips where id = p_slip and deleted_at is null;
  if v_s.id is null or not (rls.teaches_class(v_s.class_id) or rls.is_admin(v_s.school_id)) then perform private.fail('not_allowed'); end if;
  if v_s.reminded_at is not null then perform private.fail('invalid_input', 'A reminder has already been sent for this slip.'); end if;
  update public.permission_slips set reminded_at = now() where id = p_slip;
  for k in
    select s.id from public.students s
     where s.class_id = v_s.class_id and s.deleted_at is null and s.status = 'enrolled'
       and not exists (select 1 from public.permission_slip_replies r where r.slip_id = p_slip and r.student_id = s.id)
  loop
    perform private.notify_guardians(k.id, 'permission_slip', 'Reminder: ' || left(v_s.title, 100),
      'Please answer for ' || private.student_name(k.id) || ' by ' || private.long_date(v_s.reply_by) || '.', '/slips');
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- Staff: the classes they may send to, and their slips with counts.
create or replace function private.staff_permission_slips_unlogged(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_school is null or not (rls.is_admin(p_school) or rls.has_role(p_school, '{teacher}')) then perform private.fail('not_allowed'); end if;
  return jsonb_build_object(
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.grade_level, c.name)
                           from public.classes c
                          where c.school_id = p_school and c.deleted_at is null and (rls.is_admin(p_school) or rls.teaches_class(c.id))), '[]'::jsonb),
    'slips', coalesce((select jsonb_agg(jsonb_build_object(
               'id', s.id, 'title', s.title, 'details', s.details, 'event_on', s.event_on, 'reply_by', s.reply_by, 'class', c.name,
               'reminded', s.reminded_at is not null,
               'pupils', (select count(*) from public.students st where st.class_id = s.class_id and st.deleted_at is null and st.status = 'enrolled'),
               'yes', (select count(*) from public.permission_slip_replies r where r.slip_id = s.id and r.answer),
               'no', (select count(*) from public.permission_slip_replies r where r.slip_id = s.id and not r.answer))
             order by s.event_on desc)
             from public.permission_slips s join public.classes c on c.id = s.class_id
            where s.school_id = p_school and s.deleted_at is null and s.event_on >= private.today_jm() - 30
              and (rls.is_admin(p_school) or rls.teaches_class(s.class_id))), '[]'::jsonb));
end;
$$;

-- Staff: one slip, child by child (personal data: counted and logged).
create or replace function private.permission_slip_status_unlogged(p_slip uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_s public.permission_slips;
begin
  select * into v_s from public.permission_slips where id = p_slip and deleted_at is null;
  if v_s.id is null or not (rls.teaches_class(v_s.class_id) or rls.is_admin(v_s.school_id)) then perform private.fail('not_allowed'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('student_id', st.id, 'name', private.student_name(st.id),
                     'answer', r.answer, 'note', r.note, 'answered_at', r.answered_at)
                   order by r.answer is not null, st.last_name, st.first_name)
                     from public.students st
                     left join public.permission_slip_replies r on r.slip_id = p_slip and r.student_id = st.id
                    where st.class_id = v_s.class_id and st.deleted_at is null and st.status = 'enrolled'), '[]'::jsonb);
end;
$$;

-- Families: the slips for their own children, with their answer.
create or replace function private.family_permission_slips_unlogged()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('slip_id', s.id, 'title', s.title, 'details', s.details, 'event_on', s.event_on,
           'reply_by', s.reply_by, 'student_id', st.id, 'child', coalesce(st.preferred_name, st.first_name), 'class', c.name,
           'answer', r.answer, 'note', r.note, 'answered_at', r.answered_at)
         order by s.event_on, st.first_name), '[]'::jsonb)
    from public.students st
    join public.permission_slips s on s.class_id = st.class_id and s.deleted_at is null and s.event_on >= private.today_jm() - 14
    join public.classes c on c.id = s.class_id
    left join public.permission_slip_replies r on r.slip_id = s.id and r.student_id = st.id
   where st.deleted_at is null and rls.is_guardian_of(st.id)
$$;

create or replace function public.staff_permission_slips(p_school uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.staff_permission_slips_unlogged(p_school);
  perform private.log_list('staff_permission_slips', p_school, jsonb_array_length(v -> 'slips'));
  return v;
end;
$$;

create or replace function public.permission_slip_status(p_slip uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.permission_slip_status_unlogged(p_slip);
  perform private.log_list('permission_slip_status', (select school_id from public.permission_slips where id = p_slip), private.jsonb_rows(v));
  return v;
end;
$$;

create or replace function public.family_permission_slips()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.family_permission_slips_unlogged();
  perform private.log_list('family_permission_slips', null, private.jsonb_rows(v));
  return v;
end;
$$;

revoke all on function public.send_permission_slip(uuid, text, text, date, date), public.answer_permission_slip(uuid, uuid, boolean, text),
  public.remind_permission_slip(uuid), public.staff_permission_slips(uuid), public.permission_slip_status(uuid), public.family_permission_slips(),
  private.staff_permission_slips_unlogged(uuid), private.permission_slip_status_unlogged(uuid), private.family_permission_slips_unlogged() from public, anon;
grant execute on function public.send_permission_slip(uuid, text, text, date, date), public.answer_permission_slip(uuid, uuid, boolean, text),
  public.remind_permission_slip(uuid), public.staff_permission_slips(uuid), public.permission_slip_status(uuid), public.family_permission_slips() to authenticated;
