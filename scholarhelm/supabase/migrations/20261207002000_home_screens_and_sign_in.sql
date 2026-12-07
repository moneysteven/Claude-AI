-- ScholarHelm JA - migration 2000 (Stage 4): what the app shell and the
-- home screens need.
--   1. Privacy notice acknowledgement and first-run guide, per person.
--   2. One "Today" function per role. These run with the CALLER's rights
--      (security invoker), so the read rules (RLS) decide what they see:
--      they cannot show anything the person could not read anyway.
--   3. Marking notifications as read.
--   4. Every sign-in and MFA set-up written to the audit log by the
--      database itself (cannot be skipped by the browser).
--   5. A per-account sign-in lockout hook, built but SWITCHED OFF: the
--      Supabase hook that can enforce it is a paid-plan feature.

-- ---------------------------------------------------------------
-- 1. Privacy notice acknowledgement and first-run guide
-- ---------------------------------------------------------------
alter table public.profiles
  add column privacy_ack_notice_id uuid references public.privacy_notices(id),
  add column privacy_ack_at timestamptz,
  add column onboarding_done public.member_role[] not null default '{}';

-- Records that the person has read the current privacy notice. Only the
-- notice that is currently published can be acknowledged.
create or replace function public.acknowledge_privacy_notice(p_notice_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not exists (select 1 from public.privacy_notices n
                  where n.id = p_notice_id and n.published_at is not null and n.published_at <= now()) then
    perform private.fail('invalid_input', 'That privacy notice is not published.');
  end if;
  update public.profiles set privacy_ack_notice_id = p_notice_id, privacy_ack_at = now() where id = v_uid;
  if not found then perform private.fail('not_found'); end if;
end;
$$;

-- Records that the person finished (or skipped) the first-run guide for
-- one of their roles.
create or replace function public.complete_onboarding(p_role public.member_role)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in();
begin
  if not exists (select 1 from public.memberships m where m.user_id = v_uid and m.role = p_role
                   and m.active and m.deleted_at is null) then
    perform private.fail('not_allowed');
  end if;
  update public.profiles set onboarding_done = array(select distinct unnest(onboarding_done || p_role))
   where id = v_uid;
end;
$$;

-- my_context, now also telling the app whether the privacy notice still
-- needs reading and which first-run guides are done.
create or replace function public.my_context()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_notice uuid;
begin
  select n.id into v_notice from public.privacy_notices n
   where n.published_at is not null and n.published_at <= now() and n.school_id is null
   order by n.published_at desc limit 1;
  return jsonb_build_object(
    'user_id', v_uid,
    'mfa', rls.aal2(),
    'app', public.app_status(),
    'current_privacy_notice_id', v_notice,
    'profile', (select jsonb_build_object('first_name', p.first_name, 'last_name', p.last_name,
                                          'email', p.email, 'phone', p.phone, 'is_demo', p.is_demo,
                                          'privacy_ack_notice_id', p.privacy_ack_notice_id,
                                          'privacy_ack_at', p.privacy_ack_at,
                                          'onboarding_done', to_jsonb(p.onboarding_done))
                  from public.profiles p where p.id = v_uid),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
               'membership_id', m.id, 'role', m.role, 'capabilities', m.capabilities, 'title', m.title,
               'school', case when s.id is null then null else jsonb_build_object(
                  'id', s.id, 'name', s.name, 'short_code', s.short_code, 'parish', s.parish, 'is_demo', s.is_demo,
                  'dpo_name', s.dpo_name, 'dpo_email', s.dpo_email, 'dpo_phone', s.dpo_phone) end,
               'settings', case when ss.school_id is null then null else jsonb_build_object(
                  'messaging_opens', ss.messaging_opens, 'messaging_closes', ss.messaging_closes,
                  'messaging_weekdays', ss.messaging_weekdays, 'feature_bus', ss.feature_bus,
                  'feature_canteen', ss.feature_canteen, 'feature_sms', ss.feature_sms,
                  'feature_online_payments', ss.feature_online_payments,
                  'attendance_alert_percent', ss.attendance_alert_percent,
                  'timeout_minutes', case when m.role = 'school_admin' then ss.timeout_admin_minutes
                                          when m.role in ('teacher', 'driver') then ss.timeout_staff_minutes
                                          else ss.timeout_family_minutes end,
                  'timeout_sensitive_minutes', ss.timeout_sensitive_minutes) end,
               'needs_mfa', m.role in ('school_admin', 'ministry_viewer') or cardinality(m.capabilities) > 0)
             order by s.name, m.role)
        from public.memberships m
        left join public.schools s on s.id = m.school_id
        left join public.school_settings ss on ss.school_id = m.school_id
       where m.user_id = v_uid and m.active and m.deleted_at is null
         and (s.id is null or s.deleted_at is null)), '[]'::jsonb));
end;
$$;

-- Two read rules widened slightly (found while testing the Today screens):
-- * a register's header (class, date, who took it) can be read by anyone
--   who can already read at least one mark in it - for example a parent
--   for their own child's register. It holds no pupil data itself.
-- * a driver can read the rider list (child id and stop only) of the
--   routes they drive; names still come only from driver_roster.
drop policy attendance_registers_read on public.attendance_registers;
create policy attendance_registers_read on public.attendance_registers for select to authenticated
  using (rls.teaches_class(class_id) or rls.is_admin(school_id)
         or exists (select 1 from public.attendance_marks m where m.register_id = attendance_registers.id));

drop policy route_riders_read on public.route_riders;
create policy route_riders_read on public.route_riders for select to authenticated
  using (rls.is_admin(school_id) or rls.is_guardian_of(student_id) or rls.drives_route(route_id));

-- ---------------------------------------------------------------
-- 2. Today screens (security invoker: the read rules apply)
-- ---------------------------------------------------------------

-- Student: today's lessons, homework due in the next 7 days, latest notices.
create or replace function public.home_student()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with me as (
    select s.id, s.class_id, coalesce(s.preferred_name, s.first_name) as first_name
      from public.students s where s.user_id = auth.uid() and s.deleted_at is null limit 1
  ), d as (select (now() at time zone 'America/Jamaica')::date as today)
  select case when not exists (select 1 from me) then null else jsonb_build_object(
    'today', (select today from d),
    'student', (select jsonb_build_object('id', me.id, 'first_name', me.first_name,
                         'class', (select c.name from public.classes c where c.id = me.class_id)) from me),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('starts_at', t.starts_at, 'ends_at', t.ends_at, 'room', t.room, 'subject', sj.name)
                       order by t.starts_at)
        from public.timetable_slots t
        join public.class_subjects cs on cs.id = t.class_subject_id
        join public.subjects sj on sj.id = cs.subject_id
       where cs.class_id = (select class_id from me)
         and t.weekday = extract(isodow from (select today from d))::int), '[]'::jsonb),
    'homework', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'title', h.title, 'due_on', h.due_on, 'subject', sj.name,
                                          'done', exists (select 1 from public.homework_completions hc
                                                           where hc.homework_id = h.id and hc.student_id = (select id from me)))
                       order by h.due_on, h.title)
        from public.homework h
        join public.class_subjects cs on cs.id = h.class_subject_id
        join public.subjects sj on sj.id = cs.subject_id
       where cs.class_id = (select class_id from me) and h.deleted_at is null
         and h.due_on between (select today from d) and (select today from d) + 7), '[]'::jsonb),
    'notices', coalesce((
      select jsonb_agg(x.n order by x.publish_at desc) from (
        select jsonb_build_object('id', n.id, 'title', n.title, 'publish_at', n.publish_at,
                                  'read', exists (select 1 from public.notice_reads r where r.notice_id = n.id and r.user_id = auth.uid())) as n,
               n.publish_at
          from public.notices n
         where n.deleted_at is null and n.publish_at <= now() and (n.expires_at is null or n.expires_at > now())
         order by n.publish_at desc limit 3) x), '[]'::jsonb)
  ) end
$$;

-- Parent or guardian: each linked child with today's attendance, the
-- attendance rate this term, today's bus status; and recent alerts.
create or replace function public.home_family()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with d as (select (now() at time zone 'America/Jamaica')::date as today),
  kids as (
    select s.id, coalesce(s.preferred_name, s.first_name) as first_name, s.last_name, s.class_id, s.school_id
      from public.students s
      join public.guardian_links g on g.student_id = s.id and g.guardian_user_id = auth.uid() and g.deleted_at is null
     where s.deleted_at is null
  ), term as (
    select t.school_id, t.starts_on from public.terms t, d
     where (select today from d) between t.starts_on and t.ends_on
  )
  select jsonb_build_object(
    'today', (select today from d),
    'children', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'first_name', k.first_name, 'last_name', k.last_name,
        'class', (select c.name from public.classes c where c.id = k.class_id),
        'school', (select sc.name from public.schools sc where sc.id = k.school_id),
        'attendance_today', (
          select jsonb_build_object('status', m.status, 'minutes_late', m.minutes_late)
            from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
           where m.student_id = k.id and r.register_date = (select today from d)
           order by r.taken_at desc limit 1),
        'attendance_rate', (
          select case when count(*) filter (where m.status <> 'excused') = 0 then null
                      else round(100.0 * count(*) filter (where m.status in ('present', 'late'))
                                 / count(*) filter (where m.status <> 'excused'), 1) end
            from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
           where m.student_id = k.id
             and r.register_date >= coalesce((select starts_on from term where term.school_id = k.school_id), (select today from d) - 30)),
        'alert_percent', (select ss.attendance_alert_percent from public.school_settings ss where ss.school_id = k.school_id),
        'bus', (
          select jsonb_build_object('route', br.name, 'stop', st.name, 'trip_status', tr.status, 'delay_minutes', tr.delay_minutes,
                   'last_event', (select jsonb_build_object('event', e.event, 'at', e.recorded_at)
                                    from public.trip_rider_events e
                                   where e.trip_id = tr.id and e.student_id = k.id
                                   order by e.recorded_at desc limit 1))
            from public.route_riders rr
            join public.bus_routes br on br.id = rr.route_id
            join public.route_stops st on st.id = rr.stop_id
            left join public.bus_trips tr on tr.route_id = br.id and tr.service_date = (select today from d)
           where rr.student_id = k.id and br.active
           order by (tr.status = 'active') desc nulls last, br.direction
           limit 1),
        'consent_given', exists (select 1 from public.consents co where co.student_id = k.id
                                    and co.guardian_user_id = auth.uid() and co.withdrawn_at is null))
        order by k.first_name) from kids k), '[]'::jsonb),
    'unread', (select count(*) from public.notifications n where n.user_id = auth.uid() and n.read_at is null),
    'alerts', coalesce((
      select jsonb_agg(x.a order by x.created_at desc) from (
        select jsonb_build_object('id', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body, 'link', n.link,
                                  'created_at', n.created_at, 'read', n.read_at is not null) as a, n.created_at
          from public.notifications n where n.user_id = auth.uid()
         order by n.created_at desc limit 5) x), '[]'::jsonb)
  )
$$;

-- Teacher: form classes with today's register status, today's lessons,
-- absence notes waiting, unread alerts. p_school picks the school.
create or replace function public.home_teacher(p_school uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with d as (select (now() at time zone 'America/Jamaica')::date as today),
  mine as (
    select m.id from public.memberships m
     where m.user_id = auth.uid() and m.school_id = p_school and m.role = 'teacher' and m.active and m.deleted_at is null
  )
  select jsonb_build_object(
    'today', (select today from d),
    'form_classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name,
        'pupils', (select count(*) from public.students s where s.class_id = c.id and s.status = 'enrolled' and s.deleted_at is null),
        'register', (select jsonb_build_object('taken_at', r.taken_at, 'version', r.version,
                              'absent', (select count(*) from public.attendance_marks am where am.register_id = r.id and am.status = 'absent'),
                              'late', (select count(*) from public.attendance_marks am where am.register_id = r.id and am.status = 'late'))
                       from public.attendance_registers r
                      where r.class_id = c.id and r.register_date = (select today from d)
                      order by r.taken_at desc limit 1))
        order by c.name)
        from public.classes c
       where c.school_id = p_school and c.deleted_at is null and c.form_teacher_id in (select id from mine)), '[]'::jsonb),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('starts_at', t.starts_at, 'ends_at', t.ends_at, 'room', t.room,
                                          'subject', sj.name, 'class', c.name, 'class_id', c.id)
                       order by t.starts_at)
        from public.timetable_slots t
        join public.class_subjects cs on cs.id = t.class_subject_id
        join public.subjects sj on sj.id = cs.subject_id
        join public.classes c on c.id = cs.class_id
       where cs.teacher_id in (select id from mine)
         and t.weekday = extract(isodow from (select today from d))::int), '[]'::jsonb),
    'absence_notes_waiting', (
      select count(*) from public.absence_notes a
       where a.school_id = p_school and a.status = 'pending' and a.deleted_at is null),
    'unread', (select count(*) from public.notifications n where n.user_id = auth.uid() and n.read_at is null)
  )
$$;

-- School admin: today's attendance for the whole school and the things
-- that need someone's attention. Without MFA the read rules show nothing.
create or replace function public.home_admin(p_school uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with d as (select (now() at time zone 'America/Jamaica')::date as today),
  today_marks as (
    select m.status from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
     where r.school_id = p_school and r.register_date = (select today from d)
  )
  select jsonb_build_object(
    'today', (select today from d),
    'students', (select count(*) from public.students s where s.school_id = p_school and s.status = 'enrolled' and s.deleted_at is null),
    'classes', (select count(*) from public.classes c where c.school_id = p_school and c.deleted_at is null),
    'registers_taken', (select count(distinct r.class_id) from public.attendance_registers r
                         where r.school_id = p_school and r.register_date = (select today from d)),
    'present', (select count(*) from today_marks where status = 'present'),
    'late', (select count(*) from today_marks where status = 'late'),
    'absent', (select count(*) from today_marks where status = 'absent'),
    'excused', (select count(*) from today_marks where status = 'excused'),
    'classes_without_register', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
        from public.classes c
       where c.school_id = p_school and c.deleted_at is null
         and not exists (select 1 from public.attendance_registers r where r.class_id = c.id and r.register_date = (select today from d))), '[]'::jsonb),
    'open_sos', (select count(*) from public.sos_alerts a where a.school_id = p_school and a.resolved_at is null),
    'reported_messages', (select count(*) from public.message_reports mr where mr.school_id = p_school and mr.status = 'open'),
    'absence_notes_waiting', (select count(*) from public.absence_notes a where a.school_id = p_school and a.status = 'pending' and a.deleted_at is null),
    'data_requests_open', (select count(*) from public.data_requests q where q.school_id = p_school and q.status in ('received', 'in_progress')),
    'data_request_next_due', (select min(q.due_on) from public.data_requests q where q.school_id = p_school and q.status in ('received', 'in_progress')),
    'incidents_open', (select count(*) from public.incidents i where i.school_id = p_school and i.status <> 'closed' and i.deleted_at is null),
    'last_broadcast', (select jsonb_build_object('id', b.id, 'title', b.title, 'sent_at', b.sent_at)
                         from public.broadcasts b where b.school_id = p_school order by b.sent_at desc limit 1)
  )
$$;

-- Driver: the routes they drive, with stops, riders and today's trip.
create or replace function public.home_driver(p_school uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with d as (select (now() at time zone 'America/Jamaica')::date as today)
  select jsonb_build_object(
    'today', (select today from d),
    'routes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', br.id, 'name', br.name, 'direction', br.direction,
        'bus', (select b.name from public.buses b where b.id = br.bus_id),
        'stops', (select count(*) from public.route_stops s where s.route_id = br.id),
        'riders', (select count(*) from public.route_riders rr where rr.route_id = br.id),
        'first_stop', (select jsonb_build_object('name', s.name, 'planned_time', s.planned_time)
                         from public.route_stops s where s.route_id = br.id order by s.seq limit 1),
        'trip', (select jsonb_build_object('id', t.id, 'status', t.status, 'started_at', t.started_at, 'ended_at', t.ended_at,
                                           'open_sos', exists (select 1 from public.sos_alerts a where a.trip_id = t.id and a.resolved_at is null))
                   from public.bus_trips t where t.route_id = br.id and t.service_date = (select today from d)))
        order by br.direction, br.name)
        from public.bus_routes br
       where br.school_id = p_school and br.active and rls.drives_route(br.id)), '[]'::jsonb)
  )
$$;

-- ---------------------------------------------------------------
-- 3. Notifications: mark as read (own only)
-- ---------------------------------------------------------------
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns int language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_signed_in(); v_n int;
begin
  if p_ids is not null and cardinality(p_ids) > 200 then perform private.fail('invalid_input', 'Too many at once.'); end if;
  update public.notifications set read_at = now()
   where user_id = v_uid and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

grant execute on function
  public.acknowledge_privacy_notice(uuid), public.complete_onboarding(public.member_role),
  public.home_student(), public.home_family(), public.home_teacher(uuid), public.home_admin(uuid),
  public.home_driver(uuid), public.mark_notifications_read(uuid[])
to authenticated;

-- ---------------------------------------------------------------
-- 4. Sign-ins and MFA set-up are logged by the database itself
-- ---------------------------------------------------------------
create or replace function private.log_auth_session()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, device, ip, note)
  values (new.user_id, 'authenticated', 'sign_in', 'auth.sessions', new.id::text,
          left(new.user_agent, 200), new.ip, 'Signed in');
  return new;
end;
$$;

create or replace function private.log_mfa_factor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status::text = 'verified' and (tg_op = 'INSERT' or old.status::text is distinct from 'verified') then
    insert into public.audit_log (actor_user_id, actor_role, action, table_name, row_id, note)
    values (new.user_id, 'authenticated', 'mfa_enrolled', 'auth.mfa_factors', new.id::text,
            'Authenticator app set up (' || new.factor_type::text || ')');
  end if;
  return new;
end;
$$;

-- GUESS: hosted Supabase allows triggers on these auth tables (it does
-- for auth.users). If it refuses, the migration continues and says so,
-- and sign-ins are then only in Supabase's own auth log.
do $$
begin
  create trigger scholarhelm_log_session after insert on auth.sessions
    for each row execute function private.log_auth_session();
  create trigger scholarhelm_log_mfa after insert or update of status on auth.mfa_factors
    for each row execute function private.log_mfa_factor();
exception when insufficient_privilege then
  raise notice 'ScholarHelm: could not add sign-in logging triggers on auth tables (%).', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------
-- 5. Per-account sign-in lockout hook (SWITCHED OFF)
-- ---------------------------------------------------------------
-- Supabase calls this before accepting a password, if the "Password
-- verification attempt" hook is switched on. That hook is only on the
-- Teams and Enterprise plans, so on the free plan it stays off and
-- Supabase's per-address rate limit protects sign-in instead.
-- GUESS defaults: 5 failures in 15 minutes pauses the account for 15
-- minutes. To use it on a paid plan: Dashboard > Authentication > Hooks >
-- Password verification attempt > Postgres > private.hook_password_verification_attempt.
create or replace function private.hook_password_verification_attempt(event jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_hash text := encode(extensions.digest(coalesce(event ->> 'user_id', ''), 'sha256'), 'hex');
  v_fails int;
begin
  insert into public.sign_in_attempts (identifier_hash, succeeded) values (v_hash, coalesce((event ->> 'valid')::boolean, false));
  if coalesce((event ->> 'valid')::boolean, false) then
    return jsonb_build_object('decision', 'continue');
  end if;
  select count(*) into v_fails from public.sign_in_attempts a
   where a.identifier_hash = v_hash and not a.succeeded and a.at > now() - interval '15 minutes'
     and a.at > coalesce((select max(b.at) from public.sign_in_attempts b where b.identifier_hash = v_hash and b.succeeded), '-infinity');
  if v_fails >= 5 then
    insert into public.audit_log (actor_user_id, actor_role, action, table_name, note)
    values ((event ->> 'user_id')::uuid, 'auth', 'sign_in_failed', 'auth', 'Account paused after repeated wrong passwords');
    return jsonb_build_object('decision', 'reject',
      'message', 'Too many wrong passwords. Wait 15 minutes, or reset your password.', 'should_logout_user', false);
  end if;
  return jsonb_build_object('decision', 'continue');
end;
$$;

revoke execute on function private.hook_password_verification_attempt(jsonb) from public, anon, authenticated;
do $$
begin
  grant usage on schema private to supabase_auth_admin;
  grant execute on function private.hook_password_verification_attempt(jsonb) to supabase_auth_admin;
  grant select, insert on public.sign_in_attempts to supabase_auth_admin;
  grant insert on public.audit_log to supabase_auth_admin;
  grant usage, select on all sequences in schema public to supabase_auth_admin;
exception when undefined_object then
  raise notice 'ScholarHelm: supabase_auth_admin role not found; hook grants skipped.';
end;
$$;
