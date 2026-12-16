-- Extra demo records for the check script (e2e/audit-all.spec.ts), LOCAL
-- demo only. The demo seed has no conversation, no school alert and no
-- running bus route, so the screens /messages/<id>, /broadcast/<id>,
-- /alerts/broadcast/<id> and /roster/<trip> would have nothing to open.
-- This adds one of each, through the app's own server functions where it
-- can (acting as the demo person), and only if none exists yet. The
-- conversation is written directly because start_conversation refuses
-- outside the school's messaging hours, and the check must run at any hour.
-- Every row is marked "(DEMO check)". scripts/load-demo.sh removes them.
-- It also clears the demo accounts' rate-limit counters (section 0).
\set ON_ERROR_STOP on
begin;

-- The driver and Ministry roles are switched off on the server (step 4).
-- The check still opens their screens, so it switches them on here;
-- loading the demo again (docs/CHECKS.md) switches them off.
update private.role_switches set enabled = true where role in ('driver', 'ministry_viewer');

-- 0. Start the demo accounts' daily limits again (for example "remember
-- this phone", 10 a day for a driver): the check signs in as every demo
-- role in six projects, far more than one real person in a day.
delete from public.rate_limit_counters c
 where c.subject in (select p.id::text from public.profiles p where p.is_demo)
    or c.subject in (select s.id::text from public.schools s where s.is_demo);

-- 1. A school alert from the demo admin (send_emergency_broadcast).
do $$
declare v_admin uuid; v_school uuid;
begin
  select id into v_admin from auth.users where email = 'demo.admin@demohigh.example';
  select id into v_school from public.schools where short_code = 'DHS';
  if v_admin is null or v_school is null then raise exception 'demo not loaded'; end if;
  if exists (select 1 from public.broadcasts where school_id = v_school and title like '%(DEMO check)') then return; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  perform public.send_emergency_broadcast(v_school, 'other', 'Sports day moved (DEMO check)', 'Sports day is now on Friday. Demo data - not real.');
  reset role;
end $$;

-- 2. Today's route started by the demo driver (start_trip).
do $$
declare v_driver uuid; v_route uuid;
begin
  select id into v_driver from auth.users where email = 'demo.driver@demohigh.example';
  select r.id into v_route from public.bus_routes r
    join public.memberships m on m.user_id = v_driver and m.school_id = r.school_id and m.role = 'driver'
   where r.active order by r.name limit 1;
  if v_route is null then raise exception 'no route for the demo driver'; end if;
  if exists (select 1 from public.bus_trips where route_id = v_route and service_date = private.today_jm() and status = 'active') then return; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_driver, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  perform public.start_trip(v_route);
  reset role;
end $$;

-- 3. A conversation between the demo parent and a teacher of their child.
do $$
declare v_parent uuid; v_teacher uuid; v_student uuid; v_school uuid; v_staff uuid; v_id uuid;
begin
  select id into v_parent from auth.users where email = 'demo.parent@demohigh.example';
  select id into v_teacher from auth.users where email = 'demo.teacher@demohigh.example';
  select g.student_id, s.school_id, m.id into v_student, v_school, v_staff
    from public.guardian_links g
    join public.students s on s.id = g.student_id
    join public.memberships m on m.user_id = v_teacher and m.school_id = s.school_id and m.role = 'teacher' and m.active
   where g.guardian_user_id = v_parent and g.deleted_at is null
     and (exists (select 1 from public.classes c where c.id = s.class_id and c.form_teacher_id = m.id)
          or exists (select 1 from public.class_subjects cs where cs.class_id = s.class_id and cs.teacher_id = m.id))
   limit 1;
  if v_student is null then raise exception 'no child of the demo parent is taught by the demo teacher'; end if;
  if exists (select 1 from public.conversations where guardian_user_id = v_parent and subject like '%(DEMO check)') then return; end if;
  insert into public.conversations (school_id, student_id, guardian_user_id, staff_membership_id, subject)
  values (v_school, v_student, v_parent, v_staff, 'Homework question (DEMO check)') returning id into v_id;
  insert into public.messages (school_id, conversation_id, sender_user_id, body)
  values (v_school, v_id, v_parent, 'Is the maths homework due on Friday? Demo data - not real.');
  insert into public.messages (school_id, conversation_id, sender_user_id, body)
  values (v_school, v_id, v_teacher, 'Yes, Friday. Demo data - not real.');
end $$;

commit;
