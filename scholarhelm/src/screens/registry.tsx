/**
 * Every screen the app can show on its own route (#/s/<id>), with the mockup
 * it was built from. The design page and the screenshot script use this list.
 */
import type { ComponentType } from 'preact';
import { SignIn } from './SignIn';
import { ParentToday } from './ParentToday';
import { ChildDetail } from './ChildDetail';
import { ParentBus } from './ParentBus';
import { TeacherRegister } from './TeacherRegister';
import { AdminToday } from './AdminToday';
import { MinistryAttendance, MinistryOverview, MinistryReports, MinistrySafety, MinistryTransport } from './Ministry';
import { MessagesScreen, MoreScreen, NotificationsScreen, SettingsScreen } from './common';
import { AdminNotices, AdminPeople, AdminTransport, ChildAaliyah, DriverRun, ParentChildren, StudentBus, StudentGrades, StudentTimetable, StudentToday, StudentWork, TeacherClasses, TeacherMarks } from './roles';

export type NotYet = { onNotYet?: (what: string) => void };

export type ScreenId =
  | 'signin'
  | 'parent-today'
  | 'child-detail'
  | 'parent-bus'
  | 'teacher-register'
  | 'admin-today'
  | 'ministry-overview'
  | 'ministry-attendance'
  | 'ministry-transport'
  | 'ministry-safety'
  | 'ministry-reports'
  // The rest of each role's app (no mockup; built in the mockups' style).
  | 'parent-children'
  | 'child-aaliyah'
  | 'parent-messages'
  | 'parent-more'
  | 'parent-settings'
  | 'student-today'
  | 'student-timetable'
  | 'student-work'
  | 'student-grades'
  | 'student-bus'
  | 'student-more'
  | 'student-settings'
  | 'teacher-classes'
  | 'teacher-marks'
  | 'teacher-messages'
  | 'teacher-more'
  | 'teacher-settings'
  | 'admin-people'
  | 'admin-transport'
  | 'admin-notices'
  | 'admin-more'
  | 'admin-settings'
  | 'driver'
  | 'driver-settings'
  | 'parent-notifications'
  | 'student-notifications'
  | 'teacher-notifications'
  | 'admin-notifications'
  | 'driver-notifications';

export type ScreenEntry = { title: string; mockup: string | null; group: 'mockup' | 'proposal' | 'app'; Component: ComponentType<NotYet> };

const app = (title: string, Component: ComponentType<NotYet>): ScreenEntry => ({ title, mockup: null, group: 'app', Component });

export const SCREENS: Record<ScreenId, ScreenEntry> = {
  signin: { title: '01 Sign In', mockup: '01-sign-in.png', group: 'mockup', Component: SignIn },
  'parent-today': { title: '02 Parent Today', mockup: '02-parent-home.png', group: 'mockup', Component: ParentToday },
  'child-detail': { title: '03 Child detail', mockup: '03-child-detail.png', group: 'mockup', Component: ChildDetail },
  'parent-bus': { title: '04 Bus', mockup: '04-bus.png', group: 'mockup', Component: ParentBus as ComponentType<NotYet> },
  'teacher-register': { title: '05 Teacher Register', mockup: '05-teacher-register.png', group: 'mockup', Component: TeacherRegister as ComponentType<NotYet> },
  'admin-today': { title: '06 Admin Today', mockup: '06-admin-overview.png', group: 'mockup', Component: AdminToday },
  'ministry-overview': { title: 'Ministry viewer: Overview (proposal)', mockup: null, group: 'proposal', Component: MinistryOverview },
  'ministry-attendance': { title: 'Ministry viewer: Attendance (proposal)', mockup: null, group: 'proposal', Component: MinistryAttendance },
  'ministry-transport': { title: 'Ministry viewer: Transport (proposal)', mockup: null, group: 'proposal', Component: MinistryTransport },
  'ministry-safety': { title: 'Ministry viewer: Safety (proposal)', mockup: null, group: 'proposal', Component: MinistrySafety },
  'ministry-reports': { title: 'Ministry viewer: Reports (proposal)', mockup: null, group: 'proposal', Component: MinistryReports },
  'parent-children': app('Parent Children', ParentChildren),
  'child-aaliyah': app('Child detail (primary)', ChildAaliyah),
  'parent-messages': app('Parent Messages', () => <MessagesScreen role="parent" />),
  'parent-more': app('Parent More', () => <MoreScreen role="parent" />),
  'parent-settings': app('Parent Settings', () => <SettingsScreen role="parent" />),
  'student-today': app('Student Today', StudentToday),
  'student-timetable': app('Student Timetable', StudentTimetable),
  'student-work': app('Student Work', StudentWork),
  'student-grades': app('Student Grades', StudentGrades),
  'student-bus': app('Student Bus', StudentBus),
  'student-more': app('Student More', () => <MoreScreen role="student" />),
  'student-settings': app('Student Settings', () => <SettingsScreen role="student" />),
  'teacher-classes': app('Teacher Classes', TeacherClasses),
  'teacher-marks': app('Teacher Marks', TeacherMarks),
  'teacher-messages': app('Teacher Messages', () => <MessagesScreen role="teacher" />),
  'teacher-more': app('Teacher More', () => <MoreScreen role="teacher" />),
  'teacher-settings': app('Teacher Settings', () => <SettingsScreen role="teacher" />),
  'admin-people': app('Admin People', AdminPeople),
  'admin-transport': app('Admin Transport', AdminTransport),
  'admin-notices': app('Admin Notices', AdminNotices),
  'admin-more': app('Admin More', () => <MoreScreen role="admin" />),
  'admin-settings': app('Admin Settings', () => <SettingsScreen role="admin" />),
  driver: app('Driver Run', DriverRun),
  'driver-settings': app('Driver Settings', () => <SettingsScreen role="driver" />),
  'parent-notifications': app('Parent Notifications', () => <NotificationsScreen role="parent" />),
  'student-notifications': app('Student Notifications', () => <NotificationsScreen role="student" />),
  'teacher-notifications': app('Teacher Notifications', () => <NotificationsScreen role="teacher" />),
  'admin-notifications': app('Admin Notifications', () => <NotificationsScreen role="admin" />),
  'driver-notifications': app('Driver Notifications', () => <NotificationsScreen role="driver" />),
};
