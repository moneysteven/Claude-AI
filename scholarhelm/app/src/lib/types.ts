// Shapes of what the server sends back (from my_context and the Today
// functions in migration 2000).

export type Role = 'student' | 'parent' | 'teacher' | 'school_admin' | 'driver' | 'ministry_viewer';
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
  timeout_minutes: number;
  timeout_sensitive_minutes: number;
}

export interface Membership {
  membership_id: string;
  role: Role;
  capabilities: Capability[];
  title: string | null;
  school: SchoolRef | null;
  settings: SchoolSettings | null;
  needs_mfa: boolean;
  /** every_sign_in: admins, teachers, the Ministry; once_per_phone: drivers (remembered 30 days); optional: families. */
  mfa_rule?: 'every_sign_in' | 'once_per_phone' | 'optional';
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
  /** This sign-in is on a driver's phone remembered in the last 30 days. */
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
  driver: 'Bus driver',
  ministry_viewer: 'Ministry view',
};
