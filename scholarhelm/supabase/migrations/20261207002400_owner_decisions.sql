-- ScholarHelm JA - migration 2400: the owner's decisions of 7 Dec 2026.
--   1. Marks wait until the teacher releases them (recorded in the audit log).
--   2. Parents see a live map of their own child's bus, only while it is on route.
--   3. Absence-note photos: built, switched OFF until the attorney has reviewed them.
--   4. Each school sets its own grading scale (percentage plus a letter).
--   5. Each school's admin controls the list of incident types.
--   6. Voiding a payment: admin only, written reason, audit log, principal told.

-- ---------------------------------------------------------------
-- 1. Releasing marks
-- ---------------------------------------------------------------
alter table public.assessments
  add column released_at timestamptz,
  add column released_by uuid references public.profiles(id),
  add constraint assessments_release_pair check ((released_at is null) = (released_by is null));

create or replace function rls.assessment_released(p_assessment uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.assessments a where a.id = p_assessment and a.released_at is not null and a.deleted_at is null) $$;

-- Teachers of the pupil and the admin see marks at once; students and
-- parents only once the assessment is released.
drop policy marks_read on public.marks;
create policy marks_read on public.marks for select to authenticated
  using (rls.teaches_student(student_id) or rls.is_admin(school_id)
         or ((rls.is_student_self(student_id) or rls.is_guardian_of(student_id)) and rls.assessment_released(assessment_id)));

create or replace function public.release_marks(p_assessment_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_a public.assessments; v_subject text; v_count int;
begin
  select * into v_a from public.assessments where id = p_assessment_id and deleted_at is null for update;
  if not found or not (rls.teaches_subject(v_a.class_subject_id) or rls.is_admin(v_a.school_id)) then
    perform private.fail('not_allowed');
  end if;
  if v_a.released_at is not null then perform private.fail('conflict', 'These marks are already released.'); end if;
  select count(*) into v_count from public.marks where assessment_id = p_assessment_id and (score is not null or sba_status is not null);
  if v_count = 0 then perform private.fail('invalid_input', 'Enter at least one mark before releasing.'); end if;

  update public.assessments set released_at = now(), released_by = v_uid where id = p_assessment_id;
  perform private.audit('update', v_a.school_id, 'assessments', p_assessment_id::text,
                        jsonb_build_object('released_at', null),
                        jsonb_build_object('released_at', now(), 'marks', v_count),
                        'Released marks to students and parents');

  select s.name into v_subject from public.class_subjects cs join public.subjects s on s.id = cs.subject_id
   where cs.id = v_a.class_subject_id;
  -- Tell each pupil with a mark, and their parents.
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select v_a.school_id, st.user_id, 'marks_released', left('New mark: ' || v_subject, 120), left(v_a.title, 500), '/marks'
    from public.marks mk join public.students st on st.id = mk.student_id
   where mk.assessment_id = p_assessment_id and st.user_id is not null;
  perform private.notify_guardians(mk.student_id, 'marks_released', left('New mark: ' || v_subject, 120), v_a.title, '/marks')
     from public.marks mk where mk.assessment_id = p_assessment_id;
  return jsonb_build_object('released', v_count);
end;
$$;

-- ---------------------------------------------------------------
-- 2. Live bus map for parents
-- ---------------------------------------------------------------
-- Families see a position only while that trip is running.
drop policy bus_positions_read on public.bus_positions;
create policy bus_positions_read on public.bus_positions for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_trip(trip_id)
         or (rls.family_on_route(rls.route_of_trip(trip_id))
             and exists (select 1 from public.bus_trips t where t.id = trip_id and t.status = 'active')));

-- Where is my child's bus? Only the bus position, the route name and
-- the child's own stop. Nothing about other children. Null when the
-- bus is not on route today.
create or replace function public.family_bus_location(p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_signed_in();
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  select jsonb_build_object(
           'trip_id', t.id, 'route', r.name,
           'bus', case when p.trip_id is null then null else jsonb_build_object(
                    'lat', p.lat, 'lng', p.lng, 'accuracy_m', p.accuracy_m, 'recorded_at', p.recorded_at) end,
           'stop', jsonb_build_object('name', rs.name, 'lat', rs.lat, 'lng', rs.lng))
    into v
    from public.route_riders rr
    join public.bus_routes r on r.id = rr.route_id
    join public.route_stops rs on rs.id = rr.stop_id
    join public.bus_trips t on t.route_id = rr.route_id and t.service_date = private.today_jm() and t.status = 'active'
    left join public.bus_positions p on p.trip_id = t.id
   where rr.student_id = p_student_id
   order by t.started_at desc nulls last
   limit 1;
  return v;
end;
$$;

-- ---------------------------------------------------------------
-- 3. Absence-note photos: switched off by default
-- ---------------------------------------------------------------
-- The owner switches it on per school, after the attorney's review, with:
--   update public.school_settings set feature_absence_photos = true where school_id = '<school id>';
alter table public.school_settings add column feature_absence_photos boolean not null default false;

create or replace function public.absence_photos_enabled(p_school uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select feature_absence_photos from public.school_settings where school_id = p_school), false) $$;

create or replace function public.submit_absence_note(
  p_student_id uuid, p_from date, p_to date, p_reason text, p_photo_path text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid; v_id uuid;
begin
  if not rls.is_guardian_of(p_student_id) then perform private.fail('not_allowed'); end if;
  perform private.hit_rate_limit('absence_note', v_uid::text, 10, interval '1 day');
  v_school := rls.school_of_student(p_student_id);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 60 then
    perform private.fail('invalid_input', 'Choose the days the child was away (up to 60 days).');
  end if;
  if p_photo_path is not null and not public.absence_photos_enabled(v_school) then
    perform private.fail('feature_off', 'Photos are switched off. Type the reason instead.');
  end if;
  if p_photo_path is not null and (p_photo_path !~ '^[0-9a-f-]{36}/absence-notes/[0-9a-f-]{36}\.(jpg|png|webp)$'
                                   or split_part(p_photo_path, '/', 1)::uuid <> v_school) then
    perform private.fail('invalid_input', 'The photo could not be attached. Upload it again.');
  end if;
  insert into public.absence_notes (school_id, student_id, submitted_by, from_date, to_date, reason, photo_path)
  values (v_school, p_student_id, v_uid, p_from, p_to, private.clean_text(p_reason, 'Reason', 3, 1000), p_photo_path)
  returning id into v_id;
  return v_id;
end;
$$;

-- The storage rule also refuses uploads while photos are off.
drop policy absence_notes_upload on storage.objects;
create policy absence_notes_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'absence-notes'
              and name ~ '^[0-9a-f-]{36}/absence-notes/[0-9a-f-]{36}\.(jpg|png|webp)$'
              and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{parent}')
              and public.absence_photos_enabled(rls.uuid_or_null(split_part(name, '/', 1))));

-- ---------------------------------------------------------------
-- 4. Grading scale per school: the lowest percentage for each letter.
-- ---------------------------------------------------------------
create table public.grading_bands (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  min_percent numeric(5,2) not null check (min_percent between 0 and 100),
  letter text not null check (letter ~ '^[A-Z][+-]?$|^[0-9]$'),
  label text check (label is null or char_length(label) <= 40),
  unique (school_id, min_percent),
  unique (school_id, letter)
);
alter table public.grading_bands enable row level security;
create policy grading_bands_read on public.grading_bands for select to authenticated
  using (rls.has_role(school_id, '{student,parent,teacher,school_admin}'));
create trigger zz_audit after insert or update or delete on public.grading_bands
  for each row execute function private.write_audit();

-- Replaces the whole scale. p_bands: [{"min_percent": 80, "letter": "A", "label": "Excellent"}, ...]
-- One band must start at 0, so every percentage gets a letter. An empty list removes the scale.
create or replace function public.set_grading_scale(p_school uuid, p_bands jsonb)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_count int;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if jsonb_typeof(p_bands) <> 'array' or jsonb_array_length(p_bands) > 15 then
    perform private.fail('invalid_input', 'Use at most 15 grades.');
  end if;
  delete from public.grading_bands where school_id = p_school;
  if jsonb_array_length(p_bands) = 0 then return 0; end if;
  begin
    insert into public.grading_bands (school_id, min_percent, letter, label)
    select p_school, (b ->> 'min_percent')::numeric, upper(btrim(b ->> 'letter')), nullif(btrim(coalesce(b ->> 'label', '')), '')
      from jsonb_array_elements(p_bands) b;
  exception
    when unique_violation then perform private.fail('invalid_input', 'Each letter and each starting percentage can be used once.');
    when check_violation or invalid_text_representation or numeric_value_out_of_range then
      perform private.fail('invalid_input', 'Each grade needs a letter (like A, B+ or 1) and a percentage from 0 to 100.');
  end;
  if not exists (select 1 from public.grading_bands where school_id = p_school and min_percent = 0) then
    perform private.fail('invalid_input', 'The lowest grade must start at 0%.');
  end if;
  select count(*) into v_count from public.grading_bands where school_id = p_school;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------
-- 5. Incident types, set by each school's admin
-- ---------------------------------------------------------------
create table public.incident_categories (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  name text not null check (char_length(name) between 2 and 40),
  sort smallint not null default 0,
  active boolean not null default true,
  unique (school_id, name)
);
alter table public.incident_categories enable row level security;
create policy incident_categories_read on public.incident_categories for select to authenticated
  using (rls.is_staff(school_id));
create trigger zz_audit after insert or update or delete on public.incident_categories
  for each row execute function private.write_audit();

-- Replaces the list. Types no longer in the list are switched off, not
-- deleted, so old incidents keep their type.
create or replace function public.set_incident_categories(p_school uuid, p_names text[])
returns int language plpgsql security definer set search_path = ''
as $$
declare v_name text; i int := 0;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_names is null or cardinality(p_names) = 0 or cardinality(p_names) > 30 then
    perform private.fail('invalid_input', 'Give between 1 and 30 types.');
  end if;
  update public.incident_categories set active = false where school_id = p_school;
  foreach v_name in array p_names loop
    i := i + 1;
    v_name := private.clean_text(v_name, 'Type', 2, 40);
    insert into public.incident_categories (school_id, name, sort, active) values (p_school, v_name, i, true)
    on conflict (school_id, name) do update set sort = excluded.sort, active = true;
  end loop;
  return (select count(*) from public.incident_categories where school_id = p_school and active);
end;
$$;

create or replace function public.report_incident(
  p_student_id uuid, p_occurred_at timestamptz, p_category text, p_description text, p_action_taken text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_school uuid := rls.school_of_student(p_student_id); v_id uuid;
begin
  if v_school is null or not (rls.teaches_student(p_student_id) or rls.is_admin(v_school) or rls.has_cap(v_school, 'behaviour_lead')) then
    perform private.fail('not_allowed');
  end if;
  if p_occurred_at is null or p_occurred_at > now() + interval '5 minutes' or p_occurred_at < now() - interval '60 days' then
    perform private.fail('invalid_input', 'Choose when it happened (within the last 60 days).');
  end if;
  -- When the school has set its list, the type must be on it.
  if exists (select 1 from public.incident_categories where school_id = v_school and active)
     and not exists (select 1 from public.incident_categories where school_id = v_school and active and name = btrim(p_category)) then
    perform private.fail('invalid_input', 'Choose a type from the school''s list.');
  end if;
  insert into public.incidents (school_id, student_id, reported_by, occurred_at, category, description, action_taken)
  values (v_school, p_student_id, v_uid, p_occurred_at, private.clean_text(p_category, 'Category', 2, 40),
          private.clean_text(p_description, 'Description', 3, 2000), private.clean_text(p_action_taken, 'Action taken', 0, 1000))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------
-- 6. Voiding a payment: admin only, a written reason, an explicit audit
--    entry, and the principal is told.
-- ---------------------------------------------------------------
create or replace function public.void_payment(p_payment_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_p public.payments; v_reason text; v_who text;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if not found or not rls.is_admin(v_p.school_id) then perform private.fail('not_allowed'); end if;
  if v_p.voided_at is not null then perform private.fail('conflict', 'This payment is already voided.'); end if;
  v_reason := private.clean_text(p_reason, 'Reason', 3, 300);
  update public.payments set voided_at = now(), voided_by = v_uid, void_reason = v_reason where id = p_payment_id;
  perform private.audit('update', v_p.school_id, 'payments', p_payment_id::text,
                        jsonb_build_object('voided', false),
                        jsonb_build_object('voided', true, 'amount_jmd', v_p.amount_jmd, 'receipt_number', v_p.receipt_number),
                        'Payment voided: ' || v_reason);
  select first_name || ' ' || last_name into v_who from public.profiles where id = v_uid;
  insert into public.notifications (school_id, user_id, kind, title, body, link)
  select distinct v_p.school_id, m.user_id, 'payment_voided', 'Payment voided: receipt ' || v_p.receipt_number,
         left('J$' || to_char(v_p.amount_jmd, 'FM999,999,990.00') || ' voided by ' || coalesce(v_who, 'an admin') || '. Reason: ' || v_reason, 500),
         '/fees/' || v_p.student_id
    from public.memberships m
   where m.school_id = v_p.school_id and m.active and m.deleted_at is null and 'principal' = any (m.capabilities);
end;
$$;

-- ---------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------
revoke all on function public.release_marks(uuid), public.family_bus_location(uuid), public.absence_photos_enabled(uuid),
  public.set_grading_scale(uuid, jsonb), public.set_incident_categories(uuid, text[])
  from public, anon;
grant execute on function public.release_marks(uuid), public.family_bus_location(uuid), public.absence_photos_enabled(uuid),
  public.set_grading_scale(uuid, jsonb), public.set_incident_categories(uuid, text[])
  to authenticated;
revoke all on function rls.assessment_released(uuid) from public, anon;
grant execute on function rls.assessment_released(uuid) to authenticated;
grant select on public.grading_bands, public.incident_categories to authenticated;
