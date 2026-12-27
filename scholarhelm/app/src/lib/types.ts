// Shapes of what the server sends back (from my_context and the Today
// functions in migration 2000).

export type Role = 'student' | 'parent' | 'teacher' | 'school_admin' | 'ministry_viewer';
// The Bus Driver role was removed in Checkpoint 4 (27 December 2026): GPS
// trackers on the buses replace it. The server ends any old driver membership.
export type Capability = 'principal' | 'vice_principal' | 'counsellor' | 'behaviour_lead' | 'fees_clerk';

export interface SchoolRef {
  id: string;
  name: string;
  short_code: string;
  parish: string;
  is_demo: boolean;
  dpo_name: string | null;
  dpo_email: string | null;
  dpo_phone: string | null;
}

export interface SchoolSettings {
  messaging_opens: string | null;
  messaging_closes: string | null;
  messaging_weekdays: number[];
  feature_bus: boolean;
  feature_canteen: boolean;
  feature_sms: boolean;
  feature_online_payments: boolean;
  attendance_alert_percent: number | null;
}

export interface Membership {
  membership_id: string;
  role: Role;
  capabilities: Capability[];
  title: string | null;
  school: SchoolRef | null;
  settings: SchoolSettings | null;
  needs_mfa: boolean;
  /** once_per_device: staff type the code on the first sign-in on a new device; optional: families. */
  mfa_rule?: 'once_per_device' | 'optional';
}

export interface Profile {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  is_demo: boolean;
  privacy_ack_notice_id: string | null;
  privacy_ack_at: string | null;
  onboarding_done: Role[];
}

export interface AppStatus {
  live_mode: boolean;
  banner: string | null;
}

export interface MyContext {
  user_id: string;
  mfa: boolean;
  /** This sign-in is on a remembered (trusted) device. */
  remembered_phone?: boolean;
  app: AppStatus;
  current_privacy_notice_id: string | null;
  profile: Profile | null;
  memberships: Membership[];
}

export const ROLE_LABEL: Record<Role, string> = {
  student: 'Student',
  parent: 'Parent or guardian',
  teacher: 'Teacher',
  school_admin: 'School admin',
  ministry_viewer: 'Ministry view',
};
