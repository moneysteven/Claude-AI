-- ScholarHelm JA - migration 1200: read rules (Row Level Security
-- policies) for every table, following docs/stage-2/ROLES-AND-PERMISSIONS.md.
--
-- * Only SELECT policies exist. There is no INSERT, UPDATE or DELETE
--   policy anywhere, and those privileges stay revoked, so the browser
--   can never write directly. Writes go through server functions.
-- * Soft-deleted rows (deleted_at set) are hidden from everyone.
-- * Tables with no policy here (app_settings, go_live_checks,
--   platform_operators, guardian_invites for non-admins,
--   counsellor_notes, audit_log, sign_in_attempts,
--   rate_limit_counters) are reached only through functions, or not at all.

-- ---------------------------------------------------------------
-- Platform and accounts
-- ---------------------------------------------------------------
create policy schools_read on public.schools for select to authenticated
  using (deleted_at is null and (
    rls.has_role(id, '{student,parent,teacher,school_admin,driver}') or rls.ministry_sees_school(id)));

create policy school_settings_read on public.school_settings for select to authenticated
  using (rls.is_admin(school_id));

create policy profiles_read on public.profiles for select to authenticated
  using (deleted_at is null and rls.can_see_profile(id));

create policy memberships_read on public.memberships for select to authenticated
  using (user_id = auth.uid() or (deleted_at is null and school_id is not null and rls.is_admin(school_id)));

create policy ministry_scopes_read on public.ministry_scopes for select to authenticated
  using (exists (select 1 from public.memberships m where m.id = membership_id and m.user_id = auth.uid()));

-- ---------------------------------------------------------------
-- School structure and people
-- ---------------------------------------------------------------
create policy academic_years_read on public.academic_years for select to authenticated
  using (rls.has_role(school_id, '{student,parent,teacher,school_admin}'));

create policy terms_read on public.terms for select to authenticated
  using (rls.has_role(school_id, '{student,parent,teacher,school_admin}'));

create policy classes_read on public.classes for select to authenticated
  using (deleted_at is null and (rls.is_staff(school_id) or rls.in_class_family(id)));

create policy subjects_read on public.subjects for select to authenticated
  using (rls.has_role(school_id, '{student,parent,teacher,school_admin}'));

create policy class_subjects_read on public.class_subjects for select to authenticated
  using (rls.is_staff(school_id) or rls.in_class_family(class_id));

create policy grading_scales_read on public.grading_scales for select to authenticated
  using (rls.has_role(school_id, '{student,parent,teacher,school_admin}'));

-- Counsellors, behaviour leads and fees clerks need the whole school's
-- student list (names and classes) for their work.
create policy students_read on public.students for select to authenticated
  using (deleted_at is null and (
    rls.can_read_student(id)
    or rls.has_cap(school_id, 'counsellor')
    or rls.has_cap(school_id, 'behaviour_lead')
    or rls.has_cap(school_id, 'fees_clerk')));

create policy guardian_links_read on public.guardian_links for select to authenticated
  using (deleted_at is null and (
    guardian_user_id = auth.uid() or rls.teaches_student(student_id) or rls.is_admin(school_id)));

create policy guardian_invites_read on public.guardian_invites for select to authenticated
  using (rls.is_admin(school_id));

create policy privacy_notices_read on public.privacy_notices for select to anon, authenticated
  using (published_at is not null and published_at <= now());

create policy consents_read on public.consents for select to authenticated
  using (guardian_user_id = auth.uid() or rls.is_admin(school_id));

-- ---------------------------------------------------------------
-- Attendance and grades
-- ---------------------------------------------------------------
create policy attendance_registers_read on public.attendance_registers for select to authenticated
  using (rls.teaches_class(class_id) or rls.is_admin(school_id));

create policy attendance_marks_read on public.attendance_marks for select to authenticated
  using (rls.can_read_student(student_id));

create policy absence_notes_read on public.absence_notes for select to authenticated
  using (deleted_at is null and (
    submitted_by = auth.uid() or rls.is_guardian_of(student_id)
    or rls.teaches_student(student_id) or rls.is_admin(school_id)));

create policy assessments_read on public.assessments for select to authenticated
  using (deleted_at is null and rls.can_read_class(rls.class_of_class_subject(class_subject_id)));

create policy marks_read on public.marks for select to authenticated
  using (rls.can_read_student(student_id));

create policy report_cards_read on public.report_cards for select to authenticated
  using (rls.teaches_student(student_id) or rls.is_admin(school_id)
         or (status = 'published' and (rls.is_student_self(student_id) or rls.is_guardian_of(student_id))));

-- ---------------------------------------------------------------
-- Learning and notices
-- ---------------------------------------------------------------
create policy timetable_slots_read on public.timetable_slots for select to authenticated
  using (rls.is_staff(school_id) or rls.in_class_family(rls.class_of_class_subject(class_subject_id)));

create policy homework_read on public.homework for select to authenticated
  using (deleted_at is null and rls.can_read_class(rls.class_of_class_subject(class_subject_id)));

create policy homework_completions_read on public.homework_completions for select to authenticated
  using (rls.can_read_student(student_id));

create policy notices_read on public.notices for select to authenticated
  using (deleted_at is null and (
    rls.is_admin(school_id)
    or created_by = auth.uid()
    or (publish_at <= now() and (expires_at is null or expires_at > now())
        and rls.in_audience(school_id, audience, class_id))));

create policy notice_reads_read on public.notice_reads for select to authenticated
  using (user_id = auth.uid() or rls.is_admin(school_id)
         or exists (select 1 from public.notices n where n.id = notice_id and n.created_by = auth.uid()));

create policy calendar_events_read on public.calendar_events for select to authenticated
  using (deleted_at is null and rls.in_audience(school_id, audience, class_id));

-- ---------------------------------------------------------------
-- Messaging (students have no access at all)
-- ---------------------------------------------------------------
create policy conversations_read on public.conversations for select to authenticated
  using (rls.in_conversation(id) or rls.is_admin(school_id));

create policy messages_read on public.messages for select to authenticated
  using (rls.in_conversation(conversation_id) or rls.is_admin(school_id));

create policy message_reports_read on public.message_reports for select to authenticated
  using (reported_by = auth.uid() or rls.is_admin(school_id));

create policy hidden_message_bodies_read on public.hidden_message_bodies for select to authenticated
  using (rls.is_admin(school_id));

-- ---------------------------------------------------------------
-- School bus. Drivers get the roster only through driver_roster().
-- ---------------------------------------------------------------
create policy buses_read on public.buses for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_bus(id) or rls.family_on_bus(id));

create policy bus_routes_read on public.bus_routes for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_route(id) or rls.family_on_route(id));

create policy route_stops_read on public.route_stops for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_route(route_id) or rls.family_on_route(route_id));

create policy route_drivers_read on public.route_drivers for select to authenticated
  using (rls.is_admin(school_id)
         or exists (select 1 from public.memberships m where m.id = driver_membership_id and m.user_id = auth.uid()));

create policy route_riders_read on public.route_riders for select to authenticated
  using (rls.is_admin(school_id) or rls.is_guardian_of(student_id));

create policy bus_trips_read on public.bus_trips for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_trip(id) or rls.family_on_route(route_id));

create policy trip_stop_visits_read on public.trip_stop_visits for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_trip(trip_id) or rls.family_on_route(rls.route_of_trip(trip_id)));

create policy trip_rider_events_read on public.trip_rider_events for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_trip(trip_id) or rls.is_guardian_of(student_id));

create policy bus_positions_read on public.bus_positions for select to authenticated
  using (rls.is_admin(school_id) or rls.drives_trip(trip_id) or rls.family_on_route(rls.route_of_trip(trip_id)));

create policy sos_alerts_read on public.sos_alerts for select to authenticated
  using (rls.is_admin(school_id) or raised_by = auth.uid());

-- ---------------------------------------------------------------
-- Fees, welfare, emergency
-- ---------------------------------------------------------------
create policy fee_items_read on public.fee_items for select to authenticated
  using (rls.is_admin(school_id) or rls.has_cap(school_id, 'fees_clerk')
         or exists (select 1 from public.fee_charges fc
                     where fc.fee_item_id = fee_items.id and fc.voided_at is null and rls.is_guardian_of(fc.student_id)));

create policy fee_charges_read on public.fee_charges for select to authenticated
  using (rls.is_admin(school_id) or rls.has_cap(school_id, 'fees_clerk') or rls.is_guardian_of(student_id));

create policy payments_read on public.payments for select to authenticated
  using (rls.is_admin(school_id) or rls.has_cap(school_id, 'fees_clerk') or rls.is_guardian_of(student_id));

create policy canteen_ledger_read on public.canteen_ledger for select to authenticated
  using (rls.is_admin(school_id) or rls.has_cap(school_id, 'fees_clerk')
         or rls.is_guardian_of(student_id) or rls.is_student_self(student_id));

-- Parents see incidents only through parent_incident_summaries().
create policy incidents_read on public.incidents for select to authenticated
  using (deleted_at is null and (
    reported_by = auth.uid() or rls.is_admin(school_id) or rls.has_cap(school_id, 'behaviour_lead')));

create policy broadcast_templates_read on public.broadcast_templates for select to authenticated
  using ((school_id is null and exists (select 1 from public.memberships m
                                         where m.user_id = auth.uid() and m.role in ('teacher', 'school_admin')
                                           and m.active and m.deleted_at is null))
         or (school_id is not null and rls.is_staff(school_id)));

create policy broadcasts_read on public.broadcasts for select to authenticated
  using (rls.is_admin(school_id)
         or exists (select 1 from public.broadcast_receipts r where r.broadcast_id = broadcasts.id and r.user_id = auth.uid()));

create policy broadcast_receipts_read on public.broadcast_receipts for select to authenticated
  using (user_id = auth.uid() or rls.is_admin(school_id));

create policy notifications_read on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy push_subscriptions_read on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- Privacy and security
-- ---------------------------------------------------------------
create policy data_requests_read on public.data_requests for select to authenticated
  using (requested_by = auth.uid() or rls.is_admin(school_id));

create policy retention_rules_read on public.retention_rules for select to authenticated
  using (rls.is_admin(school_id));

create policy breach_records_read on public.breach_records for select to authenticated
  using (school_id is not null and rls.is_admin(school_id));

-- ---------------------------------------------------------------
-- SELECT grants. A table without a grant cannot be read at all, even
-- before RLS is considered. No INSERT, UPDATE or DELETE is granted.
-- ---------------------------------------------------------------
grant select on
  public.schools, public.school_settings, public.profiles, public.memberships, public.ministry_scopes,
  public.academic_years, public.terms, public.classes, public.subjects, public.class_subjects,
  public.grading_scales, public.students, public.guardian_links, public.guardian_invites,
  public.privacy_notices, public.consents,
  public.attendance_registers, public.attendance_marks, public.absence_notes, public.assessments,
  public.marks, public.report_cards,
  public.timetable_slots, public.homework, public.homework_completions, public.notices,
  public.notice_reads, public.calendar_events,
  public.conversations, public.messages, public.message_reports, public.hidden_message_bodies,
  public.buses, public.bus_routes, public.route_stops, public.route_drivers, public.route_riders,
  public.bus_trips, public.trip_stop_visits, public.trip_rider_events, public.bus_positions, public.sos_alerts,
  public.fee_items, public.fee_charges, public.payments, public.canteen_ledger,
  public.incidents, public.broadcast_templates, public.broadcasts, public.broadcast_receipts,
  public.notifications, public.push_subscriptions,
  public.data_requests, public.retention_rules, public.breach_records
to authenticated;

-- Signed-out visitors may read the published privacy notice only.
grant select on public.privacy_notices to anon;

-- Guardian invites hold a code hash: never expose that column.
revoke select on public.guardian_invites from authenticated;
grant select (id, school_id, student_id, relationship, contact_email, contact_phone, attempts,
              expires_at, accepted_at, accepted_by, created_by, created_at, revoked_at)
  on public.guardian_invites to authenticated;

-- Push subscription keys are only for the server.
revoke select on public.push_subscriptions from authenticated;
grant select (id, user_id, endpoint, user_agent, created_at, last_used_at)
  on public.push_subscriptions to authenticated;
