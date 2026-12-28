-- ScholarHelm JA - scale and reliability audit (owner, Monday 28 December 2026).
--
-- "Run a Scale & Reliability Audit ... so the architecture is ready to grow
-- cleanly from one pilot school to millions of users." What this migration
-- changes (the full report, with timings, is docs/SCALE-AUDIT-2026-12-28.md):
--
-- 1. Indexes. Every foreign key now has an index that starts with its
--    column(s) (for the school-and-row keys such as (school_id, student_id),
--    an index on the row column, which is just as selective). Before, 110
--    foreign keys had none, and 12 more only had an index limited to rows
--    that are not deleted, which Postgres cannot use to check a key. Without
--    them, removing a person, a class or a pupil reads the whole child table
--    once per key. The 12 limited indexes are replaced by full ones with the
--    same name and columns (they still serve every read that used them).
--    Two more for real reads: invite codes are looked up by code_hash (that
--    read every invite on the system), and old bus positions are cleared by
--    school and time. Test 35 fails if a foreign key without an index is
--    ever added.
-- 2. Row rules (RLS). 49 rules still called a helper for every row (for
--    example rls.is_admin(school_id)) or read auth.uid() for every row. They
--    now compare the row's column with the person's facts worked out once
--    per query, in a sub-select (the same helpers as the 15 December round:
--    rls.my_admin_schools() and the rest). The meaning of every rule is the
--    same: each replacement helper makes exactly the checks of the one it
--    replaces. One new helper, rls.my_guardian_schools(), stands in for
--    rls.guardian_at_school(). Left as they are: bus_positions (one row per
--    bus; its rule rls.sees_school_buses is also what Realtime checks, see
--    test 20), the file rules in storage (one file at a time), and rules
--    that call a helper about one specific
--    row (drives_route(id), in_conversation(id) and the like) are unchanged:
--    they are only reached for the few rows a screen asks for.
-- 3. Lists. people_directory pages (p_limit, p_offset) instead of stopping
--    at 200 with no way to see the rest. The messages list starts from the
--    person's own conversations instead of checking every conversation on
--    the system, and returns the newest 200.
-- 4. Summaries that slowed down as the whole system grows: early_warning
--    reads each pupil's own marks through the student index; school_overview
--    and merit_totals_by_class read only that school's rows.
--
-- Nothing here changes who can see or do what. The full security suite
-- (pgTAP and the API scripts) runs unchanged.

-- ---------------------------------------------------------------
-- 0. One more "facts once per query" helper
-- ---------------------------------------------------------------
-- Schools where the person is the parent of a pupil (the same check as
-- rls.guardian_at_school: a pupil who is not deleted, through my_children).
create or replace function rls.my_guardian_schools()
returns uuid[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct st.school_id), '{}')
    from public.students st
   where st.deleted_at is null and st.id = any ((select rls.my_children())::uuid[])
$$;
revoke all on function rls.my_guardian_schools() from public, anon;
grant execute on function rls.my_guardian_schools() to authenticated;

-- ---------------------------------------------------------------
-- 1a. Indexes limited to rows that are not deleted, replaced by full ones
-- ---------------------------------------------------------------
drop index if exists public.assessments_class_subject;
create index assessments_class_subject ON public.assessments (class_subject_id);
drop index if exists public.calendar_events_school_start;
create index calendar_events_school_start ON public.calendar_events (school_id, starts_at);
drop index if exists public.classes_form_teacher;
create index classes_form_teacher ON public.classes (form_teacher_id);
drop index if exists public.counsellor_notes_student;
create index counsellor_notes_student ON public.counsellor_notes (student_id);
drop index if exists public.guardian_links_guardian;
create index guardian_links_guardian ON public.guardian_links (guardian_user_id);
drop index if exists public.homework_cs_due;
create index homework_cs_due ON public.homework (class_subject_id, due_on);
drop index if exists public.incidents_reported_by;
create index incidents_reported_by ON public.incidents (reported_by, occurred_at DESC);
drop index if exists public.incidents_student;
create index incidents_student ON public.incidents (student_id);
drop index if exists public.memberships_user;
create index memberships_user ON public.memberships (user_id);
drop index if exists public.merit_points_student;
create index merit_points_student ON public.merit_points (student_id, term_id);
drop index if exists public.students_class;
create index students_class ON public.students (class_id);
drop index if exists public.study_lists_cs;
create index study_lists_cs ON public.study_lists (class_subject_id, test_on);

-- ---------------------------------------------------------------
-- 1b. An index for every foreign key that had none
-- ---------------------------------------------------------------
-- A nullable column gets an index of its filled-in rows only ("where ...
-- is not null"): a key check always looks for a value, so Postgres can use
-- it, and it stays small.
create index if not exists absence_notes_reviewed_by_fk on public.absence_notes (reviewed_by) where reviewed_by is not null;
create index if not exists absence_notes_submitted_by_fk on public.absence_notes (submitted_by);
create index if not exists assessments_created_by_fk on public.assessments (created_by);
create index if not exists assessments_released_by_fk on public.assessments (released_by) where released_by is not null;
create index if not exists assessments_term_id_fk on public.assessments (term_id);
create index if not exists attendance_marks_updated_by_fk on public.attendance_marks (updated_by);
create index if not exists attendance_registers_taken_by_fk on public.attendance_registers (taken_by);
create index if not exists breach_records_school_id_fk on public.breach_records (school_id) where school_id is not null;
create index if not exists broadcast_receipts_user_id_fk on public.broadcast_receipts (user_id);
create index if not exists broadcast_templates_school_id_fk on public.broadcast_templates (school_id) where school_id is not null;
create index if not exists broadcasts_sent_by_fk on public.broadcasts (sent_by);
create index if not exists bus_leave_alerts_user_id_fk on public.bus_leave_alerts (user_id);
create index if not exists bus_positions_route_id_fk on public.bus_positions (route_id) where route_id is not null;
create index if not exists bus_routes_bus_id_fk on public.bus_routes (bus_id);
create index if not exists bus_routes_cross_parish_approved_by_fk on public.bus_routes (cross_parish_approved_by) where cross_parish_approved_by is not null;
create index if not exists bus_trackers_bus_id_fk on public.bus_trackers (bus_id);
create index if not exists bus_trackers_created_by_fk on public.bus_trackers (created_by) where created_by is not null;
create index if not exists bus_trips_driver_membership_id_fk on public.bus_trips (driver_membership_id);
create index if not exists bus_zones_bus_id_fk on public.bus_zones (bus_id) where bus_id is not null;
create index if not exists calendar_events_class_id_fk on public.calendar_events (class_id) where class_id is not null;
create index if not exists calendar_events_created_by_fk on public.calendar_events (created_by);
create index if not exists canteen_ledger_recorded_by_fk on public.canteen_ledger (recorded_by);
create index if not exists canteen_ledger_student_id_fk on public.canteen_ledger (student_id);
create index if not exists class_subjects_subject_id_fk on public.class_subjects (subject_id);
create index if not exists consents_guardian_user_id_fk on public.consents (guardian_user_id);
create index if not exists consents_privacy_notice_id_fk on public.consents (privacy_notice_id);
create index if not exists conversations_closed_by_fk on public.conversations (closed_by) where closed_by is not null;
create index if not exists conversations_student_id_fk on public.conversations (student_id);
create index if not exists counsellor_notes_author_membership_id_fk on public.counsellor_notes (author_membership_id);
create index if not exists data_requests_assigned_to_fk on public.data_requests (assigned_to) where assigned_to is not null;
create index if not exists data_requests_requested_by_fk on public.data_requests (requested_by);
create index if not exists data_requests_student_id_fk on public.data_requests (student_id);
create index if not exists fee_charges_created_by_fk on public.fee_charges (created_by);
create index if not exists fee_charges_student_id_fk on public.fee_charges (student_id);
create index if not exists fee_charges_voided_by_fk on public.fee_charges (voided_by) where voided_by is not null;
create index if not exists fee_items_academic_year_id_fk on public.fee_items (academic_year_id);
create index if not exists guardian_invites_accepted_by_fk on public.guardian_invites (accepted_by) where accepted_by is not null;
create index if not exists guardian_invites_created_by_fk on public.guardian_invites (created_by);
create index if not exists guardian_invites_student_id_fk on public.guardian_invites (student_id);
create index if not exists guardian_links_removed_by_fk on public.guardian_links (removed_by) where removed_by is not null;
create index if not exists guardian_links_student_id_fk on public.guardian_links (student_id);
create index if not exists guardian_links_verified_by_fk on public.guardian_links (verified_by) where verified_by is not null;
create index if not exists hidden_message_bodies_hidden_by_fk on public.hidden_message_bodies (hidden_by);
create index if not exists hidden_message_bodies_school_id_fk on public.hidden_message_bodies (school_id);
create index if not exists homework_posted_by_fk on public.homework (posted_by);
create index if not exists incidents_reviewed_by_fk on public.incidents (reviewed_by) where reviewed_by is not null;
create index if not exists marks_updated_by_fk on public.marks (updated_by);
create index if not exists meeting_bookings_cancelled_by_fk on public.meeting_bookings (cancelled_by) where cancelled_by is not null;
create index if not exists meeting_bookings_parent_id_fk on public.meeting_bookings (parent_id);
create index if not exists meeting_bookings_school_id_fk on public.meeting_bookings (school_id);
create index if not exists meeting_bookings_slot_id_fk on public.meeting_bookings (slot_id);
create index if not exists meeting_bookings_student_id_fk on public.meeting_bookings (student_id);
create index if not exists meeting_slots_school_id_fk on public.meeting_slots (school_id);
create index if not exists memberships_created_by_fk on public.memberships (created_by) where created_by is not null;
create index if not exists merit_points_given_by_fk on public.merit_points (given_by);
create index if not exists merit_points_term_id_fk on public.merit_points (term_id);
create index if not exists message_reports_reported_by_fk on public.message_reports (reported_by);
create index if not exists message_reports_reviewed_by_fk on public.message_reports (reviewed_by) where reviewed_by is not null;
create index if not exists messages_hidden_by_fk on public.messages (hidden_by) where hidden_by is not null;
create index if not exists messages_sender_user_id_fk on public.messages (sender_user_id);
create index if not exists ministry_scopes_membership_id_fk on public.ministry_scopes (membership_id);
create index if not exists notice_reads_user_id_fk on public.notice_reads (user_id);
create index if not exists notices_class_id_fk on public.notices (class_id) where class_id is not null;
create index if not exists notices_created_by_fk on public.notices (created_by);
create index if not exists notifications_school_id_fk on public.notifications (school_id) where school_id is not null;
create index if not exists parent_unlink_requests_link_id_fk on public.parent_unlink_requests (link_id);
create index if not exists parent_unlink_requests_parent_id_fk on public.parent_unlink_requests (parent_id);
create index if not exists parent_unlink_requests_school_id_fk on public.parent_unlink_requests (school_id);
create index if not exists parent_unlink_requests_student_id_fk on public.parent_unlink_requests (student_id);
create index if not exists payments_recorded_by_fk on public.payments (recorded_by);
create index if not exists payments_voided_by_fk on public.payments (voided_by) where voided_by is not null;
create index if not exists permission_slip_replies_answered_by_fk on public.permission_slip_replies (answered_by);
create index if not exists permission_slip_replies_school_id_fk on public.permission_slip_replies (school_id);
create index if not exists permission_slip_replies_student_id_fk on public.permission_slip_replies (student_id);
create index if not exists permission_slips_created_by_fk on public.permission_slips (created_by);
create index if not exists permission_slips_school_id_fk on public.permission_slips (school_id);
create index if not exists privacy_notices_school_id_fk on public.privacy_notices (school_id) where school_id is not null;
create index if not exists account_locks_unlocked_by_fk on private.account_locks (unlocked_by) where unlocked_by is not null;
create index if not exists account_setups_class_id_fk on private.account_setups (class_id) where class_id is not null;
create index if not exists account_setups_created_by_fk on private.account_setups (created_by);
create index if not exists account_setups_made_student_fk on private.account_setups (made_student) where made_student is not null;
create index if not exists account_setups_school_id_fk on private.account_setups (school_id);
create index if not exists account_setups_user_id_fk on private.account_setups (user_id) where user_id is not null;
create index if not exists backup_code_sessions_code_id_fk on private.backup_code_sessions (code_id) where code_id is not null;
create index if not exists backup_code_sessions_user_id_fk on private.backup_code_sessions (user_id);
create index if not exists trusted_sessions_phone_id_fk on private.trusted_sessions (phone_id);
create index if not exists trusted_sessions_user_id_fk on private.trusted_sessions (user_id);
create index if not exists uploads_school_id_fk on private.uploads (school_id);
create index if not exists uploads_user_id_fk on private.uploads (user_id);
create index if not exists profiles_privacy_ack_notice_id_fk on public.profiles (privacy_ack_notice_id) where privacy_ack_notice_id is not null;
create index if not exists progress_reports_school_id_fk on public.progress_reports (school_id);
create index if not exists progress_reports_sent_by_fk on public.progress_reports (sent_by);
create index if not exists push_subscriptions_user_id_fk on public.push_subscriptions (user_id);
create index if not exists report_cards_published_by_fk on public.report_cards (published_by) where published_by is not null;
create index if not exists report_cards_term_id_fk on public.report_cards (term_id);
create index if not exists retention_rules_set_by_fk on public.retention_rules (set_by) where set_by is not null;
create index if not exists route_riders_stop_id_fk on public.route_riders (stop_id);
create index if not exists route_riders_student_id_fk on public.route_riders (student_id);
create index if not exists sba_stage_done_ticked_by_fk on public.sba_stage_done (ticked_by);
create index if not exists school_locations_updated_by_fk on public.school_locations (updated_by) where updated_by is not null;
create index if not exists sos_alerts_acknowledged_by_fk on public.sos_alerts (acknowledged_by) where acknowledged_by is not null;
create index if not exists sos_alerts_raised_by_fk on public.sos_alerts (raised_by);
create index if not exists sos_alerts_resolved_by_fk on public.sos_alerts (resolved_by) where resolved_by is not null;
create index if not exists sos_alerts_trip_id_fk on public.sos_alerts (trip_id);
create index if not exists student_link_codes_school_id_fk on public.student_link_codes (school_id);
create index if not exists study_lists_posted_by_fk on public.study_lists (posted_by);
create index if not exists trip_rider_events_recorded_by_fk on public.trip_rider_events (recorded_by);
create index if not exists trip_rider_events_student_id_fk on public.trip_rider_events (student_id);
create index if not exists trip_stop_visits_stop_id_fk on public.trip_stop_visits (stop_id);
create index if not exists trip_stop_visits_trip_id_fk on public.trip_stop_visits (trip_id);

-- ---------------------------------------------------------------
-- 1c. Indexes for real reads
-- ---------------------------------------------------------------
-- link_child_by_code looks an invite up by the hash of its code.
create index if not exists guardian_invites_code_hash on public.guardian_invites (code_hash)
  where accepted_at is null and revoked_at is null;
-- One row per bus (the primary key is bus_id). The daily clean-up removes a
-- school's positions older than a day: by school, then time.
drop index if exists public.bus_positions_school;
create index bus_positions_school on public.bus_positions (school_id, updated_at);

-- ---------------------------------------------------------------
-- 2. Row rules: the person's facts once per query
-- ---------------------------------------------------------------
alter policy absence_notes_read on public.absence_notes
  using (((deleted_at IS NULL) AND ((submitted_by = (select auth.uid())) OR (student_id = ANY (( SELECT rls.my_children() AS my_children)::uuid[])) OR (student_id = ANY (( SELECT rls.my_taught_students() AS my_taught_students)::uuid[])) OR (school_id = ANY (( SELECT rls.my_admin_schools() AS my_admin_schools)::uuid[])))));

alter policy breach_records_read on public.breach_records
  using (((school_id IS NOT NULL) AND (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy broadcast_receipts_read on public.broadcast_receipts
  using (((user_id = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy broadcast_templates_read on public.broadcast_templates
  using ((((school_id IS NULL) AND (EXISTS ( SELECT 1
   FROM public.memberships m
  WHERE ((m.user_id = (select auth.uid())) AND (m.role = ANY (ARRAY['teacher'::public.member_role, 'school_admin'::public.member_role])) AND m.active AND (m.deleted_at IS NULL))))) OR ((school_id IS NOT NULL) AND (school_id = ANY ((select rls.my_staff_schools())::uuid[])))));

alter policy broadcasts_read on public.broadcasts
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (EXISTS ( SELECT 1
   FROM public.broadcast_receipts r
  WHERE ((r.broadcast_id = broadcasts.id) AND (r.user_id = (select auth.uid())))))));

alter policy bus_leave_alerts_own on public.bus_leave_alerts
  using ((user_id = (select auth.uid())));

alter policy bus_prefs_own on public.bus_prefs
  using ((user_id = (select auth.uid())));

alter policy bus_routes_read on public.bus_routes
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.drives_route(id) OR rls.family_on_route(id)));

alter policy bus_trips_read on public.bus_trips
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.drives_trip(id) OR rls.family_on_route(route_id)));

alter policy bus_zones_own on public.bus_zones
  using ((user_id = (select auth.uid())));

alter policy buses_read on public.buses
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.drives_bus(id) OR rls.family_on_bus(id)));

alter policy calendar_events_read on public.calendar_events
  using (((deleted_at IS NULL) AND (school_id = ANY ((select rls.my_admin_schools())::uuid[]) OR CASE audience WHEN 'everyone'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{student,parent,teacher,school_admin,driver}'::public.member_role[]))::uuid[]) WHEN 'parents'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{parent}'::public.member_role[]))::uuid[]) WHEN 'staff'::public.audience THEN school_id = ANY ((select rls.my_staff_schools())::uuid[]) WHEN 'students'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{student}'::public.member_role[]))::uuid[]) WHEN 'drivers'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{driver}'::public.member_role[]))::uuid[]) WHEN 'class'::public.audience THEN (class_id = ANY ((select rls.my_taught_classes())::uuid[]) OR class_id = ANY ((select rls.my_family_classes())::uuid[])) END)));

alter policy canteen_ledger_read on public.canteen_ledger
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (school_id = ANY ((select rls.my_cap_schools('fees_clerk'::public.staff_capability))::uuid[])) OR (student_id = ANY ((select rls.my_children())::uuid[])) OR (student_id = ANY ((select rls.my_self_students())::uuid[]))));

alter policy consents_read on public.consents
  using (((guardian_user_id = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy conversations_read on public.conversations
  using ((rls.in_conversation(id) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy data_requests_read on public.data_requests
  using (((requested_by = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy fee_charges_read on public.fee_charges
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (school_id = ANY ((select rls.my_cap_schools('fees_clerk'::public.staff_capability))::uuid[])) OR (student_id = ANY ((select rls.my_children())::uuid[]))));

alter policy fee_items_read on public.fee_items
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (school_id = ANY ((select rls.my_cap_schools('fees_clerk'::public.staff_capability))::uuid[])) OR (EXISTS ( SELECT 1
   FROM public.fee_charges fc
  WHERE ((fc.fee_item_id = fee_items.id) AND (fc.voided_at IS NULL) AND (fc.student_id = ANY ((select rls.my_children())::uuid[])))))));

alter policy grade_colour_cutoffs_read on public.grade_colour_cutoffs
  using ((school_id = ANY ((select rls.my_schools_with('{student,parent,teacher,school_admin}'::public.member_role[]))::uuid[])));

alter policy guardian_invites_read on public.guardian_invites
  using ((school_id = ANY ((select rls.my_admin_schools())::uuid[])));

alter policy guardian_links_read on public.guardian_links
  using (((deleted_at IS NULL) AND ((guardian_user_id = (select auth.uid())) OR (student_id = ANY (( SELECT rls.my_taught_students() AS my_taught_students)::uuid[])) OR (school_id = ANY (( SELECT rls.my_admin_schools() AS my_admin_schools)::uuid[])))));

alter policy hidden_message_bodies_read on public.hidden_message_bodies
  using ((school_id = ANY ((select rls.my_admin_schools())::uuid[])));

alter policy incident_categories_read on public.incident_categories
  using ((school_id = ANY ((select rls.my_staff_schools())::uuid[])));

alter policy incidents_read on public.incidents
  using (((deleted_at IS NULL) AND ((reported_by = (select auth.uid())) OR (school_id = ANY (( SELECT rls.my_admin_schools() AS my_admin_schools)::uuid[])) OR (school_id = ANY (( SELECT rls.my_cap_schools('behaviour_lead'::public.staff_capability) AS my_cap_schools)::uuid[])))));

alter policy meeting_bookings_read on public.meeting_bookings
  using (((parent_id = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (EXISTS ( SELECT 1
   FROM public.meeting_slots s
  WHERE ((s.id = meeting_bookings.slot_id) AND (s.teacher_id = (select auth.uid())))))));

alter policy meeting_slots_read on public.meeting_slots
  using (((teacher_id = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (school_id = ANY ((select rls.my_guardian_schools())::uuid[]))));

alter policy memberships_read on public.memberships
  using (((user_id = (select auth.uid())) OR ((deleted_at IS NULL) AND (school_id IS NOT NULL) AND (school_id = ANY (( SELECT rls.my_admin_schools() AS my_admin_schools)::uuid[])))));

alter policy message_reports_read on public.message_reports
  using (((reported_by = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy messages_read on public.messages
  using ((rls.in_conversation(conversation_id) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[]))));

alter policy ministry_scopes_read on public.ministry_scopes
  using ((EXISTS ( SELECT 1
   FROM public.memberships m
  WHERE ((m.id = ministry_scopes.membership_id) AND (m.user_id = (select auth.uid()))))));

alter policy notice_reads_read on public.notice_reads
  using (((user_id = (select auth.uid())) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (EXISTS ( SELECT 1
   FROM public.notices n
  WHERE ((n.id = notice_reads.notice_id) AND (n.created_by = (select auth.uid())))))));

alter policy notices_read on public.notices
  using (((deleted_at IS NULL) AND ((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (created_by = (select auth.uid())) OR ((publish_at <= now()) AND ((expires_at IS NULL) OR (expires_at > now())) AND (school_id = ANY ((select rls.my_admin_schools())::uuid[]) OR CASE audience WHEN 'everyone'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{student,parent,teacher,school_admin,driver}'::public.member_role[]))::uuid[]) WHEN 'parents'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{parent}'::public.member_role[]))::uuid[]) WHEN 'staff'::public.audience THEN school_id = ANY ((select rls.my_staff_schools())::uuid[]) WHEN 'students'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{student}'::public.member_role[]))::uuid[]) WHEN 'drivers'::public.audience THEN school_id = ANY ((select rls.my_schools_with('{driver}'::public.member_role[]))::uuid[]) WHEN 'class'::public.audience THEN (class_id = ANY ((select rls.my_taught_classes())::uuid[]) OR class_id = ANY ((select rls.my_family_classes())::uuid[])) END)))));

alter policy notifications_read on public.notifications
  using ((user_id = (select auth.uid())));

alter policy parent_unlink_requests_read on public.parent_unlink_requests
  using (((parent_id = (select auth.uid())) OR (student_id = ANY (( SELECT rls.my_self_students() AS my_self_students)::uuid[])) OR (school_id = ANY (( SELECT rls.my_admin_schools() AS my_admin_schools)::uuid[]))));

alter policy payments_read on public.payments
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (school_id = ANY ((select rls.my_cap_schools('fees_clerk'::public.staff_capability))::uuid[])) OR (student_id = ANY ((select rls.my_children())::uuid[]))));

alter policy permission_slip_replies_read on public.permission_slip_replies
  using (((student_id = ANY ((select rls.my_children())::uuid[])) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.teaches_class(( SELECT s.class_id
   FROM public.permission_slips s
  WHERE (s.id = permission_slip_replies.slip_id)))));

alter policy permission_slips_read on public.permission_slips
  using (((deleted_at IS NULL) AND (rls.teaches_class(class_id) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.in_class_family(class_id))));

alter policy profiles_read on public.profiles
  using (((deleted_at IS NULL) AND (id = (select auth.uid()))));

alter policy push_subscriptions_read on public.push_subscriptions
  using ((user_id = (select auth.uid())));

alter policy report_cards_read on public.report_cards
  using ((rls.teaches_student(student_id) OR (school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR ((status = 'published'::public.report_status) AND ((student_id = ANY ((select rls.my_self_students())::uuid[])) OR (student_id = ANY ((select rls.my_children())::uuid[]))))));

alter policy retention_rules_read on public.retention_rules
  using ((school_id = ANY ((select rls.my_admin_schools())::uuid[])));

alter policy route_riders_read on public.route_riders
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (student_id = ANY ((select rls.my_children())::uuid[])) OR rls.drives_route(route_id)));

alter policy route_stops_read on public.route_stops
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.drives_route(route_id) OR rls.family_on_route(route_id)));

alter policy school_locations_read on public.school_locations
  using (((school_id = ANY ((select rls.my_schools_with('{student,teacher,school_admin,driver}'::public.member_role[]))::uuid[])) OR (school_id = ANY ((select rls.my_guardian_schools())::uuid[]))));

alter policy school_settings_read on public.school_settings
  using ((school_id = ANY ((select rls.my_admin_schools())::uuid[])));

alter policy schools_read on public.schools
  using (((deleted_at IS NULL) AND ((id = ANY ((select rls.my_schools_with('{student,parent,teacher,school_admin,driver}'::public.member_role[]))::uuid[])) OR rls.ministry_sees_school(id))));

alter policy sos_alerts_read on public.sos_alerts
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR (raised_by = (select auth.uid()))));

alter policy trip_rider_events_read on public.trip_rider_events
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.drives_trip(trip_id) OR (student_id = ANY ((select rls.my_children())::uuid[]))));

alter policy trip_stop_visits_read on public.trip_stop_visits
  using (((school_id = ANY ((select rls.my_admin_schools())::uuid[])) OR rls.drives_trip(trip_id) OR rls.family_on_route(rls.route_of_trip(trip_id))));

-- ---------------------------------------------------------------
-- 3 and 4. Lists and summaries
-- ---------------------------------------------------------------
-- People lists, page by page (scale audit, item 2). A school with more than
-- 200 students used to see only the first 200 (and a note to search).
-- Now the app asks for 100 at a time and shows "Show more". p_limit is
-- 1 to 200 (default 200, as before, for any older caller); p_offset is 0
-- to 50,000. Every order ends with the id, so pages never skip or repeat
-- a person. The checks are unchanged: an admin of that school, with the
-- authenticator sign-in.
drop function if exists public.people_directory(uuid, text, text);
drop function if exists private.people_directory_unlogged(uuid, text, text);
drop function if exists public.people_directory(uuid, text, text, int, int);
drop function if exists private.people_directory_unlogged(uuid, text, text, int, int);
create function private.people_directory_unlogged(p_school uuid, p_kind text, p_search text default null,
                                                  p_limit int default 200, p_offset int default 0)
returns table (id uuid, name text, detail text, extra text, has_login boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare v_q text := nullif(btrim(coalesce(p_search, '')), '');
        v_limit int := least(greatest(coalesce(p_limit, 200), 1), 200);
        v_offset int := least(greatest(coalesce(p_offset, 0), 0), 50000);
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  if p_kind not in ('students', 'staff', 'parents') then perform private.fail('invalid_input', 'Choose students, staff or parents.'); end if;
  if v_q is not null and char_length(v_q) > 60 then perform private.fail('invalid_input', 'Search is too long.'); end if;

  if p_kind = 'students' then
    return query
      select s.id, s.last_name || ', ' || coalesce(s.preferred_name, s.first_name),
             coalesce(c.name, 'No class') || ' · ' || s.student_number,
             (select count(*)::text from public.guardian_links g where g.student_id = s.id and g.deleted_at is null),
             (s.user_id is not null and not exists (select 1 from auth.users u where u.id = s.user_id and u.email like '%.students.scholarhelm.invalid'))
        from public.students s left join public.classes c on c.id = s.class_id
       where s.school_id = p_school and s.deleted_at is null
         and (v_q is null or s.first_name ilike '%' || v_q || '%' or s.last_name ilike '%' || v_q || '%'
              or s.student_number ilike '%' || v_q || '%')
       order by c.name nulls last, s.last_name, s.first_name, s.id
       limit v_limit offset v_offset;
  elsif p_kind = 'staff' then
    return query
      select m.id, p.last_name || ', ' || p.first_name,
             coalesce(m.title, initcap(replace(m.role::text, '_', ' '))),
             nullif(array_to_string(array(select initcap(replace(x::text, '_', ' ')) from unnest(m.capabilities) x), ', '), ''),
             null::boolean
        from public.memberships m join public.profiles p on p.id = m.user_id
       where m.school_id = p_school and m.deleted_at is null and m.active
         and m.role in ('teacher', 'school_admin', 'driver')
         and (v_q is null or p.first_name ilike '%' || v_q || '%' or p.last_name ilike '%' || v_q || '%')
       order by m.role, p.last_name, p.first_name, m.id
       limit v_limit offset v_offset;
  else
    return query
      select p.id, p.last_name || ', ' || p.first_name,
             string_agg(distinct coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name, ', '),
             p.phone, null::boolean
        from public.guardian_links g
        join public.profiles p on p.id = g.guardian_user_id
        join public.students s on s.id = g.student_id and s.deleted_at is null
       where g.school_id = p_school and g.deleted_at is null
         and (v_q is null or p.first_name ilike '%' || v_q || '%' or p.last_name ilike '%' || v_q || '%')
       group by p.id, p.last_name, p.first_name, p.phone
       order by p.last_name, p.first_name, p.id
       limit v_limit offset v_offset;
  end if;
end;
$$;
revoke all on function private.people_directory_unlogged(uuid, text, text, int, int) from public, anon, authenticated;

create function public.people_directory(p_school uuid, p_kind text, p_search text default null,
                                        p_limit int default 200, p_offset int default 0)
returns table (id uuid, name text, detail text, extra text, has_login boolean)
language plpgsql volatile security definer set search_path = ''
as $$
declare v_n bigint;
begin
  perform private.count_read();
  return query select * from private.people_directory_unlogged(p_school, p_kind, p_search, p_limit, p_offset);
  get diagnostics v_n = row_count;
  perform private.log_list('people_directory', p_school, v_n::int);
end;
$$;
revoke all on function public.people_directory(uuid, text, text, int, int) from public, anon;
grant execute on function public.people_directory(uuid, text, text, int, int) to authenticated;

-- Merit totals per class: two grouped reads for the whole school instead
-- of three small reads for every class (each of which could fall back to
-- reading every student on the system).
create or replace function private.merit_totals_by_class_unlogged(p_school uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_term uuid;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  v_term := private.current_term(p_school);
  return jsonb_build_object(
    'term', (select t.name from public.terms t where t.id = v_term),
    'classes', coalesce((
      with kids as (
        select s.class_id, count(*) as n
          from public.students s
         where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
         group by s.class_id
      ), pts as (
        select s.class_id, sum(mp.points) as points, count(distinct mp.student_id) as who
          from public.merit_points mp join public.students s on s.id = mp.student_id
         where mp.school_id = p_school and mp.term_id = v_term and mp.deleted_at is null
         group by s.class_id
      )
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id, 'class', c.name,
        'students', coalesce(k.n, 0),
        'points', coalesce(p.points, 0),
        'students_with_points', coalesce(p.who, 0))
        order by c.grade_level, c.name)
        from public.classes c
        left join kids k on k.class_id = c.id
        left join pts p on p.class_id = c.id
       where c.school_id = p_school and c.deleted_at is null), '[]'::jsonb));
end;
$$;

-- Messages list: start from the person's own conversations (as the parent,
-- or through their own staff memberships), both found through an index,
-- instead of checking every conversation on the system one by one. The
-- newest 200 conversations are returned; the order is unchanged.
create or replace function private.my_conversations_unlogged()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with mine as (
    select c.id from public.conversations c where c.guardian_user_id = (select auth.uid())
    union
    select c.id from public.conversations c
      join public.memberships m on m.id = c.staff_membership_id
     where m.user_id = (select auth.uid()) and m.active and m.deleted_at is null
  ), latest as (
    select c.id, lm.body, lm.sender_user_id, lm.created_at
      from mine c
      left join lateral (select m.body, m.sender_user_id, m.created_at from public.messages m
                          where m.conversation_id = c.id order by m.created_at desc limit 1) lm on true
     order by lm.created_at desc
     limit 200
  )
  select coalesce(jsonb_agg(row order by l_at desc), '[]'::jsonb) from (
    select l.created_at as l_at, jsonb_build_object(
      'id', c.id, 'subject', c.subject, 'closed', c.closed_at is not null, 'school_id', c.school_id,
      'student', st.first_name || ' ' || st.last_name,
      'with', case when c.guardian_user_id = (select auth.uid())
                   then coalesce(sm.title || ' ', '') || sp.last_name
                   else gp.first_name || ' ' || gp.last_name end,
      'last_body', left(l.body, 120),
      'last_from_me', l.sender_user_id = (select auth.uid()),
      'last_at', l.created_at) as row
      from latest l
      join public.conversations c on c.id = l.id
      join public.students st on st.id = c.student_id
      join public.profiles gp on gp.id = c.guardian_user_id
      join public.memberships sm on sm.id = c.staff_membership_id
      join public.profiles sp on sp.id = sm.user_id
  ) t
$$;

-- Early warning: each pupil's attendance and marks through the student index.
create or replace function private.early_warning_unlogged(p_school uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_whole boolean; v_me uuid; v_classes uuid[]; v_scope text; v_term public.terms; v_to date;
begin
  perform private.require_signed_in();
  v_whole := rls.is_admin(p_school) or rls.has_cap(p_school, 'counsellor') or rls.has_cap(p_school, 'behaviour_lead');
  if v_whole then
    v_scope := 'school';
    select coalesce(array_agg(c.id), '{}') into v_classes from public.classes c where c.school_id = p_school and c.deleted_at is null;
  else
    v_me := rls.my_membership(p_school, 'teacher');
    if v_me is null then perform private.fail('not_allowed'); end if;
    select coalesce(array_agg(c.id), '{}') into v_classes from public.classes c
     where c.school_id = p_school and c.deleted_at is null and c.form_teacher_id = v_me;
    v_scope := 'form';
    if cardinality(v_classes) = 0 then
      v_scope := 'taught';
      select coalesce(array_agg(distinct c.id), '{}') into v_classes from public.classes c
        join public.class_subjects cs on cs.class_id = c.id
       where c.school_id = p_school and c.deleted_at is null and cs.teacher_id = v_me;
    end if;
  end if;

  select * into v_term from public.terms where id = private.current_term(p_school);
  v_to := least(private.today_jm(), v_term.ends_on);

  return jsonb_build_object(
    'scope', v_scope,
    'term', case when v_term.id is not null then jsonb_build_object('name', v_term.name, 'starts_on', v_term.starts_on, 'ends_on', v_term.ends_on) end,
    'threshold', 90,
    'students', coalesce((
      with pupils as (
        select s.id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name, c.name as class, c.grade_level
          from public.students s join public.classes c on c.id = s.class_id
         where s.class_id = any (v_classes) and s.deleted_at is null and s.status = 'enrolled'
      ),
      att as (
        -- One pupil at a time through the student index (scale audit): the cost
        -- follows the size of the class, not the number of schools on the system.
        select p.id, x.total, x.attended, x.excused
          from pupils p
          cross join lateral (
            select count(*) as total,
                   count(*) filter (where am.status in ('present', 'late')) as attended,
                   count(*) filter (where am.status = 'excused') as excused
              from public.attendance_marks am
              join public.attendance_registers r on r.id = am.register_id
             where am.student_id = p.id and r.register_date between v_term.starts_on and v_to) x
         where v_term.id is not null and x.total > 0
      ),
      pct as (
        select id, round(100.0 * attended / nullif(total - excused, 0), 1) as attendance from att
      ),
      ranked as (
        select p.id, x.subject, x.exact, x.pc, x.rn
          from pupils p
          cross join lateral (
            select sj.name as subject,
                   100.0 * mk.score / a.max_score as exact,
                   round(100.0 * mk.score / a.max_score) as pc,
                   row_number() over (partition by a.class_subject_id order by coalesce(a.released_at, a.created_at) desc, a.created_at desc) as rn
              from public.marks mk
              join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
              join public.class_subjects cs on cs.id = a.class_subject_id
              join public.subjects sj on sj.id = cs.subject_id
             where mk.student_id = p.id and mk.score is not null) x
      ),
      drops as (
        select l.id, count(*) as n,
               string_agg(l.subject || ' ' || prev.pc || '% to ' || l.pc || '%', ', ' order by l.subject) as detail
          from ranked l join ranked prev on prev.id = l.id and prev.subject = l.subject and prev.rn = 2
         where l.rn = 1 and prev.exact - l.exact >= 5
         group by l.id
      )
      select jsonb_agg(jsonb_build_object(
               'student_id', p.id, 'name', p.name, 'class', p.class,
               'attendance_percent', pc.attendance,
               'subjects_down', coalesce(d.n, 0),
               'reasons', to_jsonb(array_remove(array[
                  case when pc.attendance < 90 then 'Attendance this term is ' || trim(to_char(pc.attendance, 'FM990.0')) || '% (under 90%).' end,
                  case when coalesce(d.n, 0) >= 2 then 'Marks down in ' || d.n || ' subjects: ' || d.detail || '.' end], null)))
             order by p.grade_level, p.class, p.name)
        from pupils p
        left join pct pc on pc.id = p.id
        left join drops d on d.id = p.id
       where pc.attendance < 90 or coalesce(d.n, 0) >= 2), '[]'::jsonb));
end;
$$;

-- School overview: each pupil's registers and marks through the student index.
create or replace function private.school_overview_unlogged(p_school uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare v jsonb; v_from date;
begin
  perform private.require_signed_in();
  if not rls.is_admin(p_school) then perform private.fail('not_allowed'); end if;
  v_from := coalesce((select t.starts_on from public.terms t
                       where t.school_id = p_school and private.today_jm() between t.starts_on and t.ends_on
                       order by t.starts_on desc limit 1), private.today_jm() - 90);
  with kids as (
    select s.id, s.class_id, coalesce(s.preferred_name, s.first_name) || ' ' || s.last_name as name
      from public.students s
     where s.school_id = p_school and s.deleted_at is null and s.status = 'enrolled'
  ), att as (
    -- Each pupil through the student index (scale audit): the cost follows
    -- the size of the school, not the number of schools on the system.
    select k.id as student_id, x.counted, x.here
      from kids k
      cross join lateral (
        select count(*) filter (where m.status <> 'excused') as counted,
               count(*) filter (where m.status in ('present', 'late')) as here
          from public.attendance_marks m join public.attendance_registers r on r.id = m.register_id
         where m.student_id = k.id and r.register_date >= v_from) x
  ), subj as (
    select k.id as student_id, x.name, x.percent, x.comment
      from kids k
      cross join lateral (
        select sb.name,
               round(avg(100.0 * mk.score / a.max_score) filter (where mk.score is not null), 0) as percent,
               (array_agg(mk.comment order by a.created_at desc) filter (where mk.comment is not null))[1] as comment
          from public.marks mk
          join public.assessments a on a.id = mk.assessment_id and a.deleted_at is null and a.released_at is not null
          join public.class_subjects cs on cs.id = a.class_subject_id
          join public.subjects sb on sb.id = cs.subject_id
         where mk.student_id = k.id
         group by sb.name) x
  ), subj_j as (
    select x.student_id,
           jsonb_agg(jsonb_build_object('name', x.name, 'percent', x.percent, 'comment', x.comment) order by x.name) as subjects,
           round(avg(x.percent), 0) as avg_mark
      from subj x group by x.student_id
  ), kid_rows as (
    select k.id, k.class_id, k.name,
           case when coalesce(a.counted, 0) = 0 then null else round(100.0 * a.here / a.counted, 0) end as att,
           coalesce(sj.subjects, '[]'::jsonb) as subjects, sj.avg_mark
      from kids k left join att a on a.student_id = k.id left join subj_j sj on sj.student_id = k.id
  )
  select jsonb_build_object(
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'name', c.name, 'grade_level', c.grade_level,
               'teacher', (select pr.first_name || ' ' || pr.last_name from public.memberships m
                             join public.profiles pr on pr.id = m.user_id where m.id = c.form_teacher_id),
               'children', (select count(*) from kid_rows r where r.class_id = c.id),
               'attendance_percent', (select round(avg(r.att), 0) from kid_rows r where r.class_id = c.id),
               'average_mark', (select round(avg(r.avg_mark), 0) from kid_rows r where r.class_id = c.id),
               'students', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'attendance_percent', r.att,
                                                                         'average_mark', r.avg_mark, 'subjects', r.subjects)
                                                      order by r.name)
                                       from kid_rows r where r.class_id = c.id), '[]'::jsonb))
             order by c.grade_level, c.name)
        from public.classes c
       where c.school_id = p_school and c.deleted_at is null
         and c.academic_year_id = private.current_year(p_school)), '[]'::jsonb),
    'needs_attention', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name,
               'class', (select name from public.classes where id = r.class_id),
               'attendance_percent', r.att, 'average_mark', r.avg_mark) order by r.name)
        from kid_rows r
       where r.att < coalesce((select ss.attendance_alert_percent from public.school_settings ss where ss.school_id = p_school), 85)
          or r.avg_mark < 50), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;
