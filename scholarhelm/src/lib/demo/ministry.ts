/**
 * Ministry viewer demo figures (Part 6.1): totals only.
 *
 * Every figure is a count for a whole invented school. There are no names,
 * IDs, phone numbers or free text here, which is what the Ministry database
 * views will return in Stage 5. Demo High School's figures are taken from its
 * own demo rows (views.ts), so the Ministry total and the school's own Today
 * screen always agree. The other two invented schools are given as totals.
 *
 * All figures are DEMO FIGURES and every screen that shows them says so.
 */
import { adminToday } from '../views';
import { guess } from '../../design/tokens';
import { percent, plural } from '../format';

export type SchoolType = 'High' | 'Primary';

export interface SchoolTotals {
  name: string;
  parish: string;
  type: SchoolType;
  children: number;
  /** Children present on Monday to Thursday this week (late counts as present). */
  presentByDay: [number, number, number, number];
  registers: number;
  registersOnTime: number;
  /** Children whose attendance this term is below guess.chronicBelowPercent. */
  chronicThisTerm: number;
  buses: number;
  busesOnTime: number;
  runsCompleted: number;
  /** Sum of minutes late over the completed runs. */
  minutesLate: number;
  delays: { traffic: number; breakdown: number; weather: number };
  routesFailingRule: number;
  transportIncidents: number;
  visitors: number;
  visitorsRefused: number;
  earlyPickups: number;
  drillsThisTerm: number;
}

function demoHigh(): SchoolTotals {
  const a = adminToday();
  return {
    name: 'Demo High School',
    parish: 'St. Andrew',
    type: 'High',
    children: a.attendance.total,
    presentByDay: a.attendance.week.map((d) => d.present) as SchoolTotals['presentByDay'],
    registers: 14,
    registersOnTime: 14,
    chronicThisTerm: 31,
    buses: a.buses.total,
    busesOnTime: a.buses.onTime,
    runsCompleted: 14,
    minutesLate: 24,
    delays: { traffic: 2, breakdown: 0, weather: 0 },
    // Route 2 has a stop outside St. Andrew and is not approved (the same row as the admin's "Needs you").
    routesFailingRule: 1,
    transportIncidents: 0,
    visitors: 23,
    visitorsRefused: 1,
    earlyPickups: 6,
    drillsThisTerm: 1,
  };
}

const otherSchools: SchoolTotals[] = [
  {
    name: 'Demo Primary School',
    parish: 'St. Andrew',
    type: 'Primary',
    children: 236,
    presentByDay: [220, 224, 221, 222],
    registers: 12,
    registersOnTime: 11,
    chronicThisTerm: 12,
    buses: 1,
    busesOnTime: 1,
    runsCompleted: 7,
    minutesLate: 6,
    delays: { traffic: 0, breakdown: 0, weather: 0 },
    routesFailingRule: 0,
    transportIncidents: 0,
    visitors: 9,
    visitorsRefused: 0,
    earlyPickups: 3,
    drillsThisTerm: 1,
  },
  {
    name: 'Demo Westmoreland High',
    parish: 'Westmoreland',
    type: 'High',
    children: 318,
    presentByDay: [294, 299, 292, 297],
    registers: 11,
    registersOnTime: 10,
    chronicThisTerm: 27,
    buses: 3,
    busesOnTime: 2,
    runsCompleted: 21,
    minutesLate: 63,
    delays: { traffic: 1, breakdown: 1, weather: 1 },
    routesFailingRule: 0,
    transportIncidents: 0,
    visitors: 14,
    visitorsRefused: 1,
    earlyPickups: 0,
    drillsThisTerm: 0,
  },
];

export function demoSchoolTotals(): SchoolTotals[] {
  return [demoHigh(), ...otherSchools];
}

/** Small-number suppression: a count of children under the threshold is never shown. */
export function childCount(n: number): string {
  return n < guess.suppressBelow ? `fewer than ${guess.suppressBelow}` : String(n);
}

/** A percentage of children, suppressed when the group itself is too small. */
export function childPercent(part: number, whole: number): string {
  return whole < guess.suppressBelow ? `fewer than ${guess.suppressBelow} children` : `${(Math.round((part / whole) * 1000) / 10).toFixed(1)}%`;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu'] as const;
const TODAY = 3;

function attendanceOf(list: SchoolTotals[], day = TODAY) {
  const present = sum(list.map((s) => s.presentByDay[day]!));
  const children = sum(list.map((s) => s.children));
  return { present, children, value: (present / children) * 100 };
}

export function ministryOverview() {
  const all = demoSchoolTotals();
  const today = attendanceOf(all);
  const parishes = [...new Set(all.map((s) => s.parish))].sort();
  const registers = sum(all.map((s) => s.registers));
  const registersOnTime = sum(all.map((s) => s.registersOnTime));
  const buses = sum(all.map((s) => s.buses));
  const busesOnTime = sum(all.map((s) => s.busesOnTime));
  const chronic = sum(all.map((s) => s.chronicThisTerm));
  return {
    line: `${plural(all.length, 'demo school')} · ${today.children} children · totals only`,
    attendance: {
      percent: percent(today.present, today.children),
      line: `${today.present} of ${today.children} present`,
      week: WEEK.map((label, i) => {
        const d = attendanceOf(all, i);
        return { label, value: d.value, today: i === TODAY, present: d.present, total: d.children };
      }),
    },
    chronic: {
      value: childPercent(chronic, today.children),
      caption: `below ${guess.chronicBelowPercent}% this term (GUESS threshold)`,
      count: chronic,
    },
    registers: { value: `${registersOnTime} of ${registers}`, caption: 'registers on time today' },
    buses: { value: `${busesOnTime} of ${buses}`, caption: 'buses on time this morning' },
    parishes: parishes.map((p) => {
      const inParish = all.filter((s) => s.parish === p);
      return {
        parish: p,
        schools: inParish.length,
        line: `${plural(inParish.length, 'school')} · ${childCount(sum(inParish.map((s) => s.children)))} children`,
      };
    }),
  };
}

export function ministryAttendance() {
  const all = demoSchoolTotals();
  const parishes = [...new Set(all.map((s) => s.parish))].sort();
  const types: SchoolType[] = ['High', 'Primary'];
  const row = (label: string, list: SchoolTotals[]) => {
    const a = attendanceOf(list);
    return { label, value: a.value, shown: childPercent(a.present, a.children), sub: `${a.present} of ${a.children} present` };
  };
  return {
    byParish: parishes.map((p) => row(p, all.filter((s) => s.parish === p))),
    byType: types.map((t) => row(`${t} schools`, all.filter((s) => s.type === t))),
    byWeek: WEEK.map((label, i) => ({ label, value: attendanceOf(all, i).value })),
    schools: all.map((s) => ({ ...row(s.name, [s]), parish: s.parish })),
  };
}

export function ministryTransport() {
  const all = demoSchoolTotals();
  const runs = sum(all.map((s) => s.runsCompleted));
  const late = sum(all.map((s) => s.minutesLate));
  const reasons = [
    { label: 'Traffic', count: sum(all.map((s) => s.delays.traffic)) },
    { label: 'Breakdown', count: sum(all.map((s) => s.delays.breakdown)) },
    { label: 'Weather', count: sum(all.map((s) => s.delays.weather)) },
  ];
  const failing = sum(all.map((s) => s.routesFailingRule));
  const incidents = sum(all.map((s) => s.transportIncidents));
  return {
    runs,
    averageLate: `${Math.round(late / runs)} min`,
    delays: reasons,
    delaysTotal: sum(reasons.map((r) => r.count)),
    failing,
    failingLine: failing === 1 ? '1 route has a stop outside its school’s parish' : `${failing} routes have a stop outside their school’s parish`,
    incidents,
    incidentsLine: incidents === 0 ? 'None reported this week' : plural(incidents, 'incident'),
  };
}

export function ministrySafety() {
  const all = demoSchoolTotals();
  const pickups = sum(all.map((s) => s.earlyPickups));
  return {
    visitors: sum(all.map((s) => s.visitors)),
    refused: sum(all.map((s) => s.visitorsRefused)),
    earlyPickups: childCount(pickups),
    earlyBySchool: all.map((s) => ({ name: s.name, value: childCount(s.earlyPickups) })),
    drills: sum(all.map((s) => s.drillsThisTerm)),
  };
}
