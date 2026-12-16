// The quiet colour of each part of the app (V16, owner, 16 December 2026:
// "add some colors ... make sure its neutral and not over the place").
// One muted hue per area, the same everywhere: the small icon chips and the
// small uppercase labels of that area take it. Status colours (present,
// due soon, overdue) stay separate and only mean status.
export type Area = 'marks' | 'attendance' | 'learning' | 'messages' | 'calendar';

const ROOTS: Record<string, Area> = {
  // Academics and marks: sun ochre.
  marks: 'marks', progress: 'marks', classes: 'marks', sba: 'marks', report: 'marks', merits: 'marks',
  // Attendance: hill green.
  attendance: 'attendance', register: 'attendance', 'early-warning': 'attendance',
  // Homework and learning: sea teal.
  homework: 'learning', timetable: 'learning', study: 'learning',
  // Messages and notices: clay.
  messages: 'messages', notices: 'messages', alerts: 'messages', broadcast: 'messages', notifications: 'messages',
  // Calendar and events: sand.
  calendar: 'calendar', slips: 'calendar', meetings: 'calendar',
};

/** The area a path belongs to, or nothing for screens that stay neutral (Today, settings, people, fees, bus). */
export function areaOf(path: string | undefined | null): Area | undefined {
  if (!path) return undefined;
  const parts = path.split(/[?#]/)[0]!.split('/').filter(Boolean);
  if (parts[0] === 'ministry' && parts[1] === 'attendance') return 'attendance';
  return parts[0] ? ROOTS[parts[0]] : undefined;
}
