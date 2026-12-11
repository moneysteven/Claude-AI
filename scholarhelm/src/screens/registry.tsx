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

export type NotYet = { onNotYet?: (what: string) => void };

export type ScreenId =
  | 'signin'
  | 'signin-email'
  | 'parent-today'
  | 'child-detail'
  | 'parent-bus'
  | 'teacher-register'
  | 'admin-today'
  | 'ministry-overview'
  | 'ministry-attendance'
  | 'ministry-transport'
  | 'ministry-safety'
  | 'ministry-reports';

export type ScreenEntry = { title: string; mockup: string | null; group: 'mockup' | 'proposal'; Component: ComponentType<NotYet> };

export const SCREENS: Record<ScreenId, ScreenEntry> = {
  signin: { title: '01 Sign In', mockup: '01-sign-in.png', group: 'mockup', Component: SignIn },
  'signin-email': { title: '01 Sign In, with "Continue with Email" (for you to decide)', mockup: null, group: 'proposal', Component: (p: NotYet) => <SignIn {...p} showEmail /> },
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
};
