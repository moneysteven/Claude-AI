// The tabs each role sees (at most 5 on phones), from the design guide.
import {
  BookOpen, Calendar, ChartColumn, Circle, CircleHelp, ClipboardCheck, House, LayoutGrid, Map as MapIcon, MessageSquare,
  MessageSquareText, Bell, School, TriangleAlert, UserRound, Users, type LucideIcon,
} from 'lucide-react';
import type { Role } from './types';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: Record<Role, NavItem[]> = {
  student: [
    { to: '/today', label: 'Today', icon: House },
    { to: '/timetable', label: 'Timetable', icon: Calendar },
    { to: '/homework', label: 'Homework', icon: BookOpen },
    { to: '/notices', label: 'Notices', icon: Bell },
    { to: '/me', label: 'Me', icon: UserRound },
  ],
  // Checkpoint 3 of the owner's final locked design: the parent dock is Home, Map,
  // Progress, Notes. Attendance, Messages, Fees, Report, Timetable, Settings and
  // Sign out are in the sheet behind the child pill on Home (screens/home/FamilySheet.tsx);
  // Messages, Notices and Alerts are also in Notes.
  parent: [
    { to: '/today', label: 'Home', icon: House },
    { to: '/bus', label: 'Map', icon: MapIcon },
    { to: '/marks', label: 'Progress', icon: Circle },
    { to: '/notes', label: 'Notes', icon: MessageSquareText },
  ],
  teacher: [
    { to: '/today', label: 'Today', icon: House },
    { to: '/register', label: 'Register', icon: ClipboardCheck },
    { to: '/classes', label: 'Classes', icon: Users },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/more', label: 'More', icon: LayoutGrid },
  ],
  school_admin: [
    { to: '/today', label: 'Today', icon: House },
    { to: '/attendance', label: 'Attendance', icon: ClipboardCheck },
    { to: '/people', label: 'People', icon: Users },
    { to: '/alerts', label: 'Alerts', icon: TriangleAlert },
    { to: '/more', label: 'More', icon: LayoutGrid },
  ],
  ministry_viewer: [
    { to: '/today', label: 'Overview', icon: ChartColumn },
    { to: '/ministry/attendance', label: 'Attendance', icon: ClipboardCheck },
    { to: '/ministry/schools', label: 'Schools', icon: School },
    { to: '/more', label: 'Help', icon: CircleHelp },
  ],
};

/** Primary schools (grades 1 to 6): parents, teachers and the admin only. */
export const PRIMARY_NAV: Partial<Record<Role, NavItem[]>> = {
  // Primary parents get the same Home and the same dock (their Progress is the primary progress screen).
  parent: [
    { to: '/today', label: 'Home', icon: House },
    { to: '/bus', label: 'Map', icon: MapIcon },
    { to: '/progress', label: 'Progress', icon: Circle },
    { to: '/notes', label: 'Notes', icon: MessageSquareText },
  ],
  teacher: [
    { to: '/today', label: 'Today', icon: House },
    { to: '/register', label: 'Register', icon: ClipboardCheck },
    { to: '/progress', label: 'Progress', icon: ChartColumn },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/more', label: 'More', icon: LayoutGrid },
  ],
  school_admin: [
    { to: '/today', label: 'Today', icon: House },
    { to: '/overview', label: 'Overview', icon: ChartColumn },
    { to: '/people', label: 'People', icon: Users },
    { to: '/alerts', label: 'Alerts', icon: TriangleAlert },
    { to: '/more', label: 'More', icon: LayoutGrid },
  ],
};

/** The tabs for a role at this kind of school. */
export function navFor(role: Role, kind: 'primary' | 'secondary' | null): NavItem[] {
  return (kind === 'primary' && PRIMARY_NAV[role]) || NAV[role];
}

/** The Academics pages each role may open (rows at the top of More / Me). */
export const ACADEMICS: Record<'student' | 'parent' | 'teacher' | 'school_admin', string[]> = {
  student: ['/sba', '/study', '/merits'],
  parent: ['/sba', '/study', '/merits'],
  teacher: ['/sba', '/sba/:id', '/study', '/merits', '/early-warning'],
  school_admin: ['/merits', '/early-warning'],
};

/** Step 4b: the School life pages each role may open (a card in More / Me). */
export const SCHOOL_LIFE: Record<'student' | 'parent' | 'teacher' | 'school_admin', string[]> = {
  // Stage 2, Checkpoint 3 (1 January 2027): Uniform and booklist, Revision checklist, and the student's ID card.
  student: ['/calendar', '/report', '/id-card', '/revision', '/supplies'],
  // Friday 1 January 2027 (owner): parents see their child's ID card (no code) and can report it lost.
  parent: ['/calendar', '/summary', '/slips', '/meetings', '/report', '/id-card', '/revision', '/supplies'],
  teacher: ['/calendar', '/slips', '/meetings', '/progress', '/report', '/search'],
  school_admin: ['/calendar', '/slips', '/report', '/search', '/supplies'],
};

/** Every route a role may open (tabs plus pages reached from them). */
export function allowedPaths(role: Role): string[] {
  const common = ['/today', '/more', '/me', '/settings', '/settings/devices', '/settings/security', '/help', '/about', '/privacy', '/notifications', '/broadcast'];
  // Pages a role reaches from inside another page, not from a tab.
  const extra: Partial<Record<Role, string[]>> = {
    // Checkpoint 4: staff open the Live Map of their own school's buses from More.
    // 28 December 2026: Bus settings and Buses (trackers and routes) for the school admin, and
    // (Checkpoint 6) one student's parent link slip. 30 December 2026: the school's exact gate pin.
    school_admin: ['/settings/helm-customise', '/school-setup', '/check-id', '/school-info', '/school-knowledge', '/helm-ai', '/bus', '/board-pack', '/bus-settings', '/buses', '/register', '/notices', '/messages', '/fees', '/school-settings', '/school-settings/gate-pin', '/overview', '/people/invite', '/people/add-student', '/people/import', '/people/link-slip', ...ACADEMICS.school_admin],
    teacher: ['/settings/helm-customise', '/check-id', '/school-info', '/bus', '/notices', '/timetable', '/welfare', '/fees', '/progress', ...ACADEMICS.teacher],
    // 28 December 2026: My Children and Add child (the QR scanner) are for parents only.
    parent: ['/settings/helm-customise', '/school-info', '/attendance', '/messages', '/notices', '/timetable', '/marks', '/fees', '/welfare', '/progress', '/children', '/children/add', ...ACADEMICS.parent],
    student: ['/settings/helm-customise', '/school-info', '/marks', '/bus', ...ACADEMICS.student],
  };
  const life = role in SCHOOL_LIFE ? SCHOOL_LIFE[role as keyof typeof SCHOOL_LIFE] : [];
  return [...new Set([...common, ...NAV[role].map((n) => n.to), ...(extra[role] ?? []), ...life])];
}

/** Is this path the tab itself or a page under it? */
export function isActive(tab: string, pathname: string): boolean {
  return pathname === tab || pathname.startsWith(`${tab}/`);
}
