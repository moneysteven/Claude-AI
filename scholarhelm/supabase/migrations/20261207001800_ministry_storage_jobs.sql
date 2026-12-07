-- ScholarHelm JA - migration 1800: Ministry aggregate functions (no
-- individual records, groups under 10 hidden), private file storage
-- with type and size limits, and the nightly clean-up jobs.

-- ---------------------------------------------------------------
-- Ministry view: aggregates only
-- ---------------------------------------------------------------
create or replace function private.ministry_school_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select s.id from public.schools s
   where s.deleted_at is null and rls.ministry_sees_school(s.id)
$$;

create or replace function private.require_ministry()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_signed_in();
  perform private.require_mfa();
  if not exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'ministry_viewer'
                   and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
end;
$$;

create or replace function private.ministry_label(p_group_by text, p_school uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case p_group_by
           when 'school' then s.name
           when 'parish' then initcap(replace(s.parish::text, '_', ' '))
           else coalesce(s.region, 'Region not set') end
    from public.schools s where s.id = p_school
$$;

-- Attendance rates for a period. Any group with fewer than 10
-- distinct students returns hidden = true and no numbers at all.
create or replace function public.ministry_attendance(p_from date, p_to date, p_group_by text default 'school')
returns table (group_label text, students int, sessions int, attendance_percent numeric,
               late_percent numeric, absent_percent numeric, hidden boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_ministry();
  if p_group_by not in ('school', 'parish', 'region') then perform private.fail('invalid_input', 'Group by school, parish or region.'); end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    perform private.fail('invalid_input', 'Choose a period of up to about one school year.');
  end if;
  return query
    with base as (
      select private.ministry_label(p_group_by, m.school_id) as label, m.student_id, m.status
        from public.attendance_marks m
        join public.attendance_registers r on r.id = m.register_id
       where m.school_id in (select private.ministry_school_ids())
         and r.register_date between p_from and p_to
    ), g as (
      select label, count(distinct student_id)::int as n_students, count(*)::int as n_sessions,
             count(*) filter (where status in ('present', 'late'))::numeric as attended,
             count(*) filter (where status = 'late')::numeric as late,
             count(*) filter (where status = 'absent')::numeric as absent,
             count(*) filter (where status <> 'excused')::numeric as countable
        from base group by label
    )
    select g.label,
           case when g.n_students < 10 then null else g.n_students end,
           case when g.n_students < 10 then null else g.n_sessions end,
           case when g.n_students < 10 or g.countable = 0 then null else round(100 * g.attended / g.countable, 1) end,
           case when g.n_students < 10 or g.countable = 0 then null else round(100 * g.late / g.countable, 1) end,
           case when g.n_students < 10 or g.countable = 0 then null else round(100 * g.absent / g.countable, 1) end,
           g.n_students < 10
      from g order by g.label;
end;
$$;

-- Enrolment by grade level.
create or replace function public.ministry_enrolment(p_group_by text default 'school')
returns table (group_label text, grade_level smallint, students int, hidden boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_ministry();
  if p_group_by not in ('school', 'parish', 'region') then perform private.fail('invalid_input', 'Group by school, parish or region.'); end if;
  -- Secondary suppression (found by the Stage 3 tests): group totals are
  -- shown elsewhere, so if only ONE grade in a group were hidden, it
  -- could be worked out by subtraction. When that happens, the next
  -- smallest grade in the same group is hidden too.
  return query
    with x as (
      select private.ministry_label(p_group_by, st.school_id) as label, c.grade_level, count(*)::int as n
        from public.students st join public.classes c on c.id = st.class_id
       where st.school_id in (select private.ministry_school_ids())
         and st.deleted_at is null and st.status = 'enrolled'
       group by 1, 2
    ), r as (
      select x.*, x.n < 10 as small,
             count(*) filter (where x.n < 10) over (partition by x.label) as small_in_group,
             row_number() over (partition by x.label order by (x.n < 10) desc, x.n, x.grade_level) as rank_small
        from x
    ), s as (
      select r.label, r.grade_level, r.n,
             r.small or (r.small_in_group = 1 and r.rank_small = 2) as hide
        from r
    )
    select s.label, s.grade_level, case when s.hide then null else s.n end, s.hide
      from s order by 1, 2;
end;
$$;

-- Schools in the viewer's scope (names and places only).
create or replace function public.ministry_schools()
returns table (school_id uuid, name text, parish public.parish, region text, school_type public.school_type)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_ministry();
  return query select s.id, s.name, s.parish, s.region, s.school_type
                 from public.schools s where s.id in (select private.ministry_school_ids()) order by s.name;
end;
$$;

grant execute on function public.ministry_attendance(date, date, text), public.ministry_enrolment(text),
  public.ministry_schools() to authenticated;

-- ---------------------------------------------------------------
-- File storage: private buckets with type and size limits.
-- Paths always start with the school id: <school_id>/<area>/<file>
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('absence-notes', 'absence-notes', false, 2097152,  array['image/jpeg', 'image/png', 'image/webp']),
  ('homework',      'homework',      false, 5242880,  array['application/pdf', 'image/jpeg', 'image/png']),
  ('reports',       'reports',       false, 2097152,  array['application/pdf']),
  ('crests',        'crests',        false, 512000,   array['image/png', 'image/svg+xml'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

create or replace function rls.uuid_or_null(p text)
returns uuid language plpgsql immutable set search_path = ''
as $$ begin return p::uuid; exception when others then return null; end; $$;
grant execute on function rls.uuid_or_null(text) to authenticated;

-- Absence-note photos: a parent uploads into their child's school
-- folder; afterwards only the uploader, the child's teachers and the
-- school admin can open it.
create policy absence_notes_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'absence-notes'
              and name ~ '^[0-9a-f-]{36}/absence-notes/[0-9a-f-]{36}\.(jpg|png|webp)$'
              and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{parent}'));
create policy absence_notes_open on storage.objects for select to authenticated
  using (bucket_id = 'absence-notes' and (
    owner_id = auth.uid()::text
    or exists (select 1 from public.absence_notes n where n.photo_path = name
                 and (rls.teaches_student(n.student_id) or rls.is_admin(n.school_id)))));

create policy homework_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'homework' and name ~ '^[0-9a-f-]{36}/homework/[0-9a-f-]{36}\.(pdf|jpg|png)$'
              and rls.is_staff(rls.uuid_or_null(split_part(name, '/', 1))));
create policy homework_open on storage.objects for select to authenticated
  using (bucket_id = 'homework'
         and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{student,parent,teacher,school_admin}'));

-- Report PDFs: <school_id>/reports/<student_id>/<file>.pdf
create policy reports_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'reports' and name ~ '^[0-9a-f-]{36}/reports/[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'
              and rls.is_admin(rls.uuid_or_null(split_part(name, '/', 1))));
create policy reports_open on storage.objects for select to authenticated
  using (bucket_id = 'reports' and (
    rls.is_admin(rls.uuid_or_null(split_part(name, '/', 1)))
    or rls.can_read_student(rls.uuid_or_null(split_part(name, '/', 3)))));

create policy crests_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'crests' and name ~ '^[0-9a-f-]{36}/crests/crest\.(png|svg)$'
              and rls.is_admin(rls.uuid_or_null(split_part(name, '/', 1))));
create policy crests_open on storage.objects for select to authenticated
  using (bucket_id = 'crests'
         and rls.has_role(rls.uuid_or_null(split_part(name, '/', 1)), '{student,parent,teacher,school_admin,driver}'));

-- ---------------------------------------------------------------
-- Retention clean-up. Each school sets how long each kind of data is
-- kept (retention_rules). Kinds with no rule are kept. The audit log
-- is append-only and is never deleted by this job; old audit rows are
-- archived by the owner as part of the backup routine.
-- ---------------------------------------------------------------
create or replace function private.run_retention_cleanup()
returns void language plpgsql security definer set search_path = ''
as $$
declare r public.retention_rules; v_before timestamptz;
begin
  for r in select * from public.retention_rules loop
    v_before := now() - make_interval(days => r.keep_days);
    case r.data_kind
      when 'notifications' then
        delete from public.notifications where school_id = r.school_id and created_at < v_before;
      when 'bus_events' then
        delete from public.trip_rider_events where school_id = r.school_id and recorded_at < v_before;
        delete from public.trip_stop_visits where school_id = r.school_id and reached_at < v_before;
      when 'bus_positions' then
        delete from public.bus_positions p using public.bus_trips t
         where t.id = p.trip_id and p.school_id = r.school_id and t.status <> 'active';
      when 'attendance' then
        delete from public.attendance_marks m using public.attendance_registers g
         where g.id = m.register_id and m.school_id = r.school_id and g.register_date < v_before::date;
      when 'messages' then
        delete from public.message_reports mr using public.messages m
         where m.id = mr.message_id and m.school_id = r.school_id and m.created_at < v_before;
        delete from public.hidden_message_bodies h using public.messages m
         where m.id = h.message_id and m.school_id = r.school_id and m.created_at < v_before;
        delete from public.messages where school_id = r.school_id and created_at < v_before;
      when 'incidents' then
        delete from public.incidents where school_id = r.school_id and created_at < v_before;
      when 'counsellor_notes' then
        delete from public.counsellor_notes where school_id = r.school_id and created_at < v_before;
      else
        null;  -- marks, absence-note photos and the audit log: handled manually (see BACKUP-AND-RETENTION in Stage 7)
    end case;
  end loop;
  delete from public.rate_limit_counters where window_start < now() - interval '2 days';
  delete from public.sign_in_attempts where at < now() - interval '90 days';
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;

-- Nightly jobs (times in UTC; 08:15 UTC is 3:15 am in Jamaica).
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('scholarhelm-retention', '15 8 * * *', 'select private.run_retention_cleanup()');
select cron.schedule('scholarhelm-purge-deleted', '30 8 * * *', 'select private.purge_soft_deleted()');
