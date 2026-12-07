-- ScholarHelm JA - migration 0100: foundations
-- Purpose: shared types (enums), the private helper schema and the
-- small trigger functions every table uses (updated_at, version).
-- Stage 2 (schema only). Row Level Security policies and server
-- functions are added in Stage 3.

-- Private schema: helper functions that the browser can never call.
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------

-- The 14 parishes of Jamaica.
create type public.parish as enum (
  'kingston', 'st_andrew', 'st_thomas', 'portland', 'st_mary', 'st_ann',
  'trelawny', 'st_james', 'hanover', 'westmoreland', 'st_elizabeth',
  'manchester', 'clarendon', 'st_catherine'
);

-- School type. GUESS: common Jamaican categories; the owner or the
-- Ministry may want a different list. 'other' keeps it safe.
create type public.school_type as enum (
  'primary', 'primary_junior_high', 'all_age', 'secondary', 'other'
);

-- One account can hold several memberships (for example a teacher who
-- is also a parent at the same school).
create type public.member_role as enum (
  'student', 'parent', 'teacher', 'school_admin', 'driver', 'ministry_viewer'
);

-- Extra powers that sit on top of a teacher or school_admin membership.
create type public.staff_capability as enum (
  'principal', 'vice_principal', 'counsellor', 'behaviour_lead', 'fees_clerk'
);

create type public.ministry_scope_level as enum ('national', 'region', 'parish');

create type public.student_status as enum ('enrolled', 'withdrawn', 'transferred', 'graduated');

create type public.guardian_relationship as enum (
  'mother', 'father', 'guardian', 'grandparent', 'other_relative', 'other'
);

create type public.attendance_status as enum ('present', 'absent', 'late', 'excused');
create type public.register_session as enum ('day', 'am', 'pm');
create type public.review_status as enum ('pending', 'approved', 'rejected');

-- Exam track of a subject. PEP, CSEC and CAPE are the national and
-- regional exams named in the brief; 'school' means internal only.
create type public.exam_track as enum ('school', 'pep', 'csec', 'cape');
create type public.assessment_kind as enum ('classwork', 'homework', 'test', 'exam', 'project', 'sba');
create type public.sba_status as enum ('not_started', 'in_progress', 'submitted', 'marked');
create type public.report_status as enum ('draft', 'published');

create type public.audience as enum ('everyone', 'parents', 'staff', 'students', 'drivers', 'class');

create type public.report_review as enum ('open', 'upheld', 'dismissed');

create type public.route_direction as enum ('to_school', 'from_school');
create type public.trip_status as enum ('scheduled', 'active', 'completed', 'cancelled');
create type public.rider_event_kind as enum ('boarded', 'dropped_off', 'absent', 'not_at_stop');

create type public.payment_method as enum ('cash', 'bank_transfer', 'cheque', 'card_in_person', 'online');
create type public.canteen_entry_kind as enum ('top_up', 'purchase', 'adjustment');

create type public.incident_status as enum ('open', 'under_review', 'closed');
create type public.broadcast_kind as enum ('closure', 'early_dismissal', 'lockdown', 'weather', 'other');

create type public.data_request_kind as enum ('access', 'correction', 'deletion');
create type public.data_request_status as enum ('received', 'in_progress', 'completed', 'refused', 'withdrawn');

create type public.retention_data_kind as enum (
  'attendance', 'marks', 'messages', 'incidents', 'counsellor_notes',
  'bus_positions', 'bus_events', 'absence_note_photos', 'notifications', 'audit_log'
);

create type public.audit_action as enum (
  'create', 'update', 'delete', 'restore', 'read_confidential', 'export',
  'sign_in', 'sign_in_failed', 'sign_out', 'mfa_enrolled', 'role_change', 'setting_change'
);

-- ---------------------------------------------------------------
-- Trigger helpers
-- ---------------------------------------------------------------

-- Keeps updated_at correct on every UPDATE.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Bumps the row version on every UPDATE. Offline clients send the
-- version they last saw; the server rejects the change if it differs,
-- so nobody's change is silently overwritten (used from Stage 3).
create or replace function private.bump_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

revoke all on all functions in schema private from public;
