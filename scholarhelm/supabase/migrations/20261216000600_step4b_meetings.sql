-- Step 4b: parent and teacher meetings. A teacher opens time slots; a
-- parent books one with a teacher who teaches their child. Each slot can
-- be booked only once: a unique index on the slot (for bookings not
-- cancelled) is the rule, so two parents pressing "Book" at the same
-- moment cannot both get it. Either side can cancel.

create table public.meeting_slots (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  teacher_id uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  minutes int not null check (minutes between 5 and 60),
  place text check (place is null or char_length(place) <= 80),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create index meeting_slots_teacher on public.meeting_slots (teacher_id, starts_at);

create table public.meeting_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.meeting_slots(id),
  school_id uuid not null references public.schools(id),
  student_id uuid not null references public.students(id),
  parent_id uuid not null references public.profiles(id),
  note text check (note is null or char_length(note) <= 300),
  booked_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id)
);
-- meetings › slot booked only once
create unique index meeting_bookings_one_per_slot on public.meeting_bookings (slot_id) where cancelled_at is null;

alter table public.meeting_slots enable row level security;
alter table public.meeting_bookings enable row level security;
create policy meeting_slots_read on public.meeting_slots for select to authenticated
  using (teacher_id = auth.uid() or rls.is_admin(school_id) or rls.guardian_at_school(school_id));
create policy meeting_bookings_read on public.meeting_bookings for select to authenticated
  using (parent_id = auth.uid() or rls.is_admin(school_id)
         or exists (select 1 from public.meeting_slots s where s.id = slot_id and s.teacher_id = auth.uid()));
revoke all on public.meeting_slots, public.meeting_bookings from anon;
grant select on public.meeting_slots, public.meeting_bookings to authenticated;
create trigger zz_audit after insert or update or delete on public.meeting_slots for each row execute function private.write_audit();
create trigger zz_audit after insert or update or delete on public.meeting_bookings for each row execute function private.write_audit();

-- Does this teacher (a person) teach this student, as form teacher or subject teacher?
create or replace function private.person_teaches_student(p_teacher uuid, p_student uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.students st
      join public.classes c on c.id = st.class_id and c.deleted_at is null
      join public.memberships m on m.school_id = c.school_id and m.user_id = p_teacher and m.role = 'teacher' and m.active and m.deleted_at is null
     where st.id = p_student and st.deleted_at is null
       and (c.form_teacher_id = m.id or exists (select 1 from public.class_subjects cs where cs.class_id = c.id and cs.teacher_id = m.id)))
$$;

create or replace function public.open_meeting_slots(p_school uuid, p_day date, p_start time, p_count int, p_minutes int, p_place text default null)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_place text; v_first timestamptz; v_last timestamptz;
begin
  if p_school is null or not (rls.has_role(p_school, '{teacher}') and rls.role_verified('teacher')) then
    perform private.fail('not_allowed', 'Only teachers open meeting times.');
  end if;
  perform private.hit_rate_limit('meetings', v_uid::text, 30, interval '1 hour');
  if p_count is null or p_count < 1 or p_count > 20 then perform private.fail('invalid_input', 'Open 1 to 20 times at once.'); end if;
  if p_minutes is null or p_minutes < 5 or p_minutes > 60 then perform private.fail('invalid_input', 'Each meeting is 5 to 60 minutes.'); end if;
  if p_day is null or p_day < private.today_jm() or p_day > private.today_jm() + 120 or p_start is null then
    perform private.fail('invalid_input', 'Choose a day within the next four months, and a start time.');
  end if;
  v_place := nullif(btrim(coalesce(p_place, '')), '');
  if v_place is not null then v_place := private.clean_text(v_place, 'place', 1, 80); end if;
  v_first := (p_day::timestamp + p_start) at time zone 'America/Jamaica';
  v_last := v_first + make_interval(mins => p_count * p_minutes);
  if v_first < now() then perform private.fail('invalid_input', 'That time has passed.'); end if;
  if exists (select 1 from public.meeting_slots s where s.teacher_id = v_uid and s.cancelled_at is null
               and s.starts_at < v_last and s.starts_at + make_interval(mins => s.minutes) > v_first) then
    perform private.fail('conflict', 'You already have meeting times then.');
  end if;
  insert into public.meeting_slots (school_id, teacher_id, starts_at, minutes, place)
  select p_school, v_uid, v_first + make_interval(mins => g * p_minutes), p_minutes, v_place from generate_series(0, p_count - 1) g;
  return p_count;
end;
$$;

create or replace function public.book_meeting(p_slot uuid, p_student uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s public.meeting_slots; v_id uuid; v_note text;
begin
  select * into v_s from public.meeting_slots where id = p_slot and cancelled_at is null;
  if v_s.id is null or p_student is null or not rls.is_guardian_of(p_student)
     or not private.person_teaches_student(v_s.teacher_id, p_student) then
    perform private.fail('not_allowed');
  end if;
  if v_s.starts_at < now() then perform private.fail('invalid_input', 'That time has passed.'); end if;
  perform private.hit_rate_limit('meetings_book', v_uid::text, 20, interval '1 hour');
  if (select count(*) from public.meeting_bookings b join public.meeting_slots s on s.id = b.slot_id
       where b.parent_id = v_uid and b.cancelled_at is null and s.teacher_id = v_s.teacher_id and b.student_id = p_student and s.starts_at > now()) >= 1 then
    perform private.fail('conflict', 'You already have a time booked with this teacher for this child. Cancel it first to choose another.');
  end if;
  v_note := nullif(btrim(coalesce(p_note, '')), '');
  if v_note is not null then v_note := private.clean_text(v_note, 'note', 1, 300); end if;
  begin
    insert into public.meeting_bookings (slot_id, school_id, student_id, parent_id, note)
    values (p_slot, v_s.school_id, p_student, v_uid, v_note) returning id into v_id;
  exception when unique_violation then
    perform private.fail('conflict', 'Someone has just booked this time. Choose another.');
  end;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_s.school_id, v_s.teacher_id, 'meeting_booked', 'Meeting booked',
          'A parent of ' || private.student_name(p_student) || ' booked ' || private.long_date((v_s.starts_at at time zone 'America/Jamaica')::date) || '.', '/meetings');
  return v_id;
end;
$$;

create or replace function public.cancel_meeting_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_b public.meeting_bookings; v_s public.meeting_slots;
begin
  select * into v_b from public.meeting_bookings where id = p_booking and cancelled_at is null;
  select * into v_s from public.meeting_slots where id = v_b.slot_id;
  if v_b.id is null or not (v_b.parent_id = v_uid or v_s.teacher_id = v_uid or rls.is_admin(v_b.school_id)) then perform private.fail('not_allowed'); end if;
  perform set_config('app.change_reason', 'Meeting cancelled', true);
  update public.meeting_bookings set cancelled_at = now(), cancelled_by = v_uid where id = p_booking;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  values (v_b.school_id, case when v_uid = v_b.parent_id then v_s.teacher_id else v_b.parent_id end, 'meeting_cancelled', 'Meeting cancelled',
          'The meeting on ' || private.long_date((v_s.starts_at at time zone 'America/Jamaica')::date) || ' about ' || private.student_name(v_b.student_id) || ' is cancelled.', '/meetings');
end;
$$;

create or replace function public.cancel_meeting_slot(p_slot uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_s public.meeting_slots; v_b uuid;
begin
  select * into v_s from public.meeting_slots where id = p_slot and cancelled_at is null;
  if v_s.id is null or not (v_s.teacher_id = v_uid or rls.is_admin(v_s.school_id)) then perform private.fail('not_allowed'); end if;
  select id into v_b from public.meeting_bookings where slot_id = p_slot and cancelled_at is null;
  if v_b is not null then perform public.cancel_meeting_booking(v_b); end if;
  perform set_config('app.change_reason', 'Meeting time removed', true);
  update public.meeting_slots set cancelled_at = now() where id = p_slot;
end;
$$;

-- Parents: for each child, the teachers who teach them with their free
-- times to come, and the family's own bookings.
create or replace function private.family_meetings_unlogged()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'free', coalesce((select jsonb_agg(jsonb_build_object('slot_id', s.id, 'starts_at', s.starts_at, 'minutes', s.minutes, 'place', s.place,
                        'teacher', p.first_name || ' ' || p.last_name, 'student_id', st.id, 'child', coalesce(st.preferred_name, st.first_name))
                      order by st.first_name, s.starts_at)
              from public.students st
              join public.meeting_slots s on s.school_id = st.school_id and s.cancelled_at is null and s.starts_at > now()
              join public.profiles p on p.id = s.teacher_id
             where st.deleted_at is null and rls.is_guardian_of(st.id) and private.person_teaches_student(s.teacher_id, st.id)
               and not exists (select 1 from public.meeting_bookings b where b.slot_id = s.id and b.cancelled_at is null)
               -- One time with each teacher for each child: once booked, that teacher's other times are not offered for that child.
               and not exists (select 1 from public.meeting_bookings b join public.meeting_slots s2 on s2.id = b.slot_id
                                where b.student_id = st.id and b.cancelled_at is null and s2.teacher_id = s.teacher_id and s2.starts_at > now())), '[]'::jsonb),
    'booked', coalesce((select jsonb_agg(jsonb_build_object('booking_id', b.id, 'starts_at', s.starts_at, 'minutes', s.minutes, 'place', s.place,
                          'teacher', p.first_name || ' ' || p.last_name, 'child', coalesce(st.preferred_name, st.first_name)) order by s.starts_at)
              from public.meeting_bookings b join public.meeting_slots s on s.id = b.slot_id
              join public.profiles p on p.id = s.teacher_id join public.students st on st.id = b.student_id
             where b.parent_id = auth.uid() and b.cancelled_at is null and s.starts_at > now() - interval '1 day'), '[]'::jsonb))
$$;

-- Teachers: their own times to come, with who booked each.
create or replace function private.teacher_meetings_unlogged()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('slot_id', s.id, 'starts_at', s.starts_at, 'minutes', s.minutes, 'place', s.place,
           'booking_id', b.id, 'child', case when b.id is null then null else private.student_name(b.student_id) end,
           'parent', case when b.id is null then null else p.first_name || ' ' || p.last_name end, 'note', b.note)
         order by s.starts_at), '[]'::jsonb)
    from public.meeting_slots s
    left join public.meeting_bookings b on b.slot_id = s.id and b.cancelled_at is null
    left join public.profiles p on p.id = b.parent_id
   where s.teacher_id = auth.uid() and s.cancelled_at is null and s.starts_at > now() - interval '1 day'
$$;

create or replace function public.family_meetings()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.family_meetings_unlogged();
  perform private.log_list('family_meetings', null, jsonb_array_length(v -> 'free') + jsonb_array_length(v -> 'booked'));
  return v;
end;
$$;

create or replace function public.teacher_meetings()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  perform private.count_read();
  v := private.teacher_meetings_unlogged();
  perform private.log_list('teacher_meetings', null, private.jsonb_rows(v));
  return v;
end;
$$;

revoke all on function public.open_meeting_slots(uuid, date, time, int, int, text), public.book_meeting(uuid, uuid, text),
  public.cancel_meeting_booking(uuid), public.cancel_meeting_slot(uuid), public.family_meetings(), public.teacher_meetings(),
  private.person_teaches_student(uuid, uuid), private.family_meetings_unlogged(), private.teacher_meetings_unlogged() from public, anon;
grant execute on function public.open_meeting_slots(uuid, date, time, int, int, text), public.book_meeting(uuid, uuid, text),
  public.cancel_meeting_booking(uuid), public.cancel_meeting_slot(uuid), public.family_meetings(), public.teacher_meetings() to authenticated;
