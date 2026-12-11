/**
 * Stage 0 demo dataset: fixed, invented, the same on every load (D5).
 *
 * Every person, bus and class here belongs to an invented school ("Demo High
 * School", "Demo Primary School"). No real school, person or phone number
 * appears. In Stage 1 these rows move into Supabase (seeded migrations) and the
 * app reads them through Row Level Security; the shapes below already follow
 * that schema so the screens will not change.
 *
 * Ids are fixed strings for Stage 0. Stage 1 replaces them with database-made
 * UUIDs (A1).
 */

export const DEMO_TODAY = '2026-12-10'; // Thursday 10 December 2026

export type SchoolType = 'primary' | 'prep' | 'infant' | 'all-age' | 'primary-junior-high' | 'high';

export interface School {
  id: string;
  name: string;
  shortName: string;
  parish: string;
  type: SchoolType;
  gradeFrom: number;
  gradeTo: number;
}

export const schools: School[] = [
  { id: 'school-demo-high', name: 'Demo High School', shortName: 'Demo High', parish: 'St. Andrew', type: 'high', gradeFrom: 7, gradeTo: 13 },
  { id: 'school-demo-primary', name: 'Demo Primary School', shortName: 'Demo Primary', parish: 'St. Andrew', type: 'primary', gradeFrom: 1, gradeTo: 6 },
  // A school in another parish, so the tests can prove a parent never sees another parish's buses.
  { id: 'school-demo-west', name: 'Demo Westmoreland High', shortName: 'Demo Westmoreland', parish: 'Westmoreland', type: 'high', gradeFrom: 7, gradeTo: 13 },
];

export type Mark = 'P' | 'L' | 'A';

export interface Form {
  id: string;
  schoolId: string;
  name: string; // "10B"
  grade: number;
  size: number;
  /** Absences on Monday to Thursday of this week (late counts as present, D3). */
  absentByDay: [number, number, number, number];
  registerTaken: boolean;
}

/** Demo High's 14 forms. 10B's Thursday figure comes from its real register rows below. */
export const forms: Form[] = [
  { id: 'form-7a', schoolId: 'school-demo-high', name: '7A', grade: 7, size: 31, absentByDay: [3, 1, 3, 2], registerTaken: true },
  { id: 'form-7b', schoolId: 'school-demo-high', name: '7B', grade: 7, size: 30, absentByDay: [2, 2, 2, 1], registerTaken: true },
  { id: 'form-8a', schoolId: 'school-demo-high', name: '8A', grade: 8, size: 31, absentByDay: [2, 1, 3, 2], registerTaken: true },
  { id: 'form-8b', schoolId: 'school-demo-high', name: '8B', grade: 8, size: 30, absentByDay: [3, 2, 2, 3], registerTaken: true },
  { id: 'form-9a', schoolId: 'school-demo-high', name: '9A', grade: 9, size: 30, absentByDay: [2, 2, 3, 2], registerTaken: true },
  { id: 'form-9b', schoolId: 'school-demo-high', name: '9B', grade: 9, size: 31, absentByDay: [2, 1, 2, 1], registerTaken: true },
  { id: 'form-10a', schoolId: 'school-demo-high', name: '10A', grade: 10, size: 29, absentByDay: [2, 2, 3, 2], registerTaken: true },
  { id: 'form-10b', schoolId: 'school-demo-high', name: '10B', grade: 10, size: 28, absentByDay: [2, 1, 2, 1], registerTaken: true },
  { id: 'form-11a', schoolId: 'school-demo-high', name: '11A', grade: 11, size: 30, absentByDay: [2, 2, 3, 2], registerTaken: true },
  { id: 'form-11b', schoolId: 'school-demo-high', name: '11B', grade: 11, size: 29, absentByDay: [3, 2, 3, 3], registerTaken: true },
  { id: 'form-12a', schoolId: 'school-demo-high', name: '12A', grade: 12, size: 27, absentByDay: [2, 1, 2, 1], registerTaken: true },
  { id: 'form-12b', schoolId: 'school-demo-high', name: '12B', grade: 12, size: 28, absentByDay: [2, 2, 2, 2], registerTaken: true },
  { id: 'form-13a', schoolId: 'school-demo-high', name: '13A', grade: 13, size: 29, absentByDay: [2, 2, 2, 2], registerTaken: true },
  { id: 'form-13b', schoolId: 'school-demo-high', name: '13B', grade: 13, size: 29, absentByDay: [1, 1, 1, 1], registerTaken: true },
];

export interface Student {
  id: string;
  schoolId: string;
  formId: string | null;
  className: string; // "Form 10B" or "4 Blue"
  grade: number;
  firstName: string;
  lastName: string;
}

const tenB: Array<[string, string]> = [
  ['Ackeem', 'Bailey'],
  ['Kemar', 'Campbell'],
  ['Brianna', 'Clarke'],
  ['Chevaughn', 'Dixon'],
  ['Danielle', 'Edwards'],
  ['Jaheim', 'Ferguson'],
  ['Kimone', 'Grant'],
  ['Leon', 'Henry'],
  ['Monique', 'James'],
  ['Tajay', 'Lewis'],
  ['Shanice', 'McKenzie'],
  ['Romario', 'Nelson'],
  ['Tianna', 'Palmer'],
  ['Rushane', 'Powell'],
  ['Alicia', 'Robinson'],
  ['Dwayne', 'Samuels'],
  ['Gabrielle', 'Scott'],
  ['Javier', 'Simpson'],
  ['Nordia', 'Smith'],
  ['Odane', 'Spencer'],
  ['Petrina', 'Stewart'],
  ['Shamar', 'Taylor'],
  ['Kadian', 'Thomas'],
  ['Jovan', 'Walker'],
  ['Stacy-Ann', 'Watson'],
  ['Tevin', 'White'],
  ['Renee', 'Williams'],
  ['Dejaun', 'Wright'],
];

export const students: Student[] = [
  ...tenB.map(([firstName, lastName]) => ({
    id: `stu-10b-${firstName.toLowerCase()}-${lastName.toLowerCase()}`,
    schoolId: 'school-demo-high',
    formId: 'form-10b',
    className: 'Form 10B',
    grade: 10,
    firstName,
    lastName,
  })),
  { id: 'stu-aaliyah-campbell', schoolId: 'school-demo-primary', formId: null, className: '4 Blue', grade: 4, firstName: 'Aaliyah', lastName: 'Campbell' },
  { id: 'stu-west-tashana-morrison', schoolId: 'school-demo-west', formId: null, className: 'Form 9C', grade: 9, firstName: 'Tashana', lastName: 'Morrison' },
];

export const KEMAR = 'stu-10b-kemar-campbell';
export const AALIYAH = 'stu-aaliyah-campbell';
export const TASHANA = 'stu-west-tashana-morrison';

/** Thursday morning register for Form 10B, as the form teacher opened it. */
export const register10B: Record<string, Mark> = Object.fromEntries(
  students
    .filter((s) => s.formId === 'form-10b')
    .map((s) => [s.id, s.firstName === 'Chevaughn' ? 'L' : s.firstName === 'Jaheim' ? 'A' : 'P'] as const),
);

export interface Guardian {
  id: string;
  firstName: string;
  lastName: string;
  childIds: string[];
}

export const guardians: Guardian[] = [{ id: 'gdn-andrea-campbell', firstName: 'Andrea', lastName: 'Campbell', childIds: [KEMAR, AALIYAH] }];

/** Gate scans today (Jamaica time). */
export const arrivals: Record<string, { time: string; busId: string | null }> = {
  [KEMAR]: { time: '07:42', busId: 'bus-12' },
  [AALIYAH]: { time: '07:55', busId: null },
};

/** Kemar's register this term: 50 school days so far. Late counts as present (D3). */
export const kemarTerm: Mark[] = [
  ...Array<Mark>(20).fill('P'),
  'A',
  ...Array<Mark>(12).fill('P'),
  'L',
  ...Array<Mark>(9).fill('P'),
  'A',
  ...Array<Mark>(6).fill('P'),
];

export interface Subject {
  id: string;
  name: string;
  teacher: string;
  /** Marks out of 100 for the five assessment rounds this term; released to families. */
  marks: [number, number, number, number, number];
}

/** Rounds: September test, October test, Mid-term, November test, December test. Round index 2 is mid-term. */
export const ROUNDS = ['September test', 'October test', 'Mid-term', 'November test', 'December test'] as const;
export const MID_TERM_ROUND = 2;

export const kemarSubjects: Subject[] = [
  { id: 'subj-maths', name: 'Mathematics', teacher: 'Mr. Reid', marks: [68, 69, 70, 72, 74] },
  { id: 'subj-english', name: 'English A', teacher: 'Mrs. Thompson', marks: [76, 77, 79, 80, 81] },
  { id: 'subj-spanish', name: 'Spanish', teacher: 'Ms. Morgan', marks: [64, 66, 66, 65, 64] },
  { id: 'subj-biology', name: 'Biology', teacher: 'Mr. Bennett', marks: [79, 80, 82, 83, 85] },
  { id: 'subj-chemistry', name: 'Chemistry', teacher: 'Mrs. Hall', marks: [73, 74, 76, 77, 79] },
  { id: 'subj-it', name: 'Information Technology', teacher: 'Mr. Lindo', marks: [77, 78, 80, 81, 82] },
  { id: 'subj-geography', name: 'Geography', teacher: 'Ms. Gordon', marks: [70, 70, 72, 74, 76] },
  { id: 'subj-pob', name: 'Principles of Business', teacher: 'Mrs. Facey', marks: [76, 77, 80, 81, 83] },
  { id: 'subj-pe', name: 'Physical Education', teacher: 'Mr. Barrett', marks: [65, 66, 70, 71, 78] },
];

export type HomeworkStatus = 'Not handed in' | 'Handed in' | 'Late' | 'Marked';

export const kemarHomework = [{ id: 'hw-5b', title: 'Exercise 5B', subject: 'Mathematics', due: '2026-12-14', status: 'Not handed in' as HomeworkStatus }];

/** Timetable for Form 10B on Thursdays (Jamaica time). */
export const thursday10B = [
  { period: 1, start: '08:00', end: '08:50', subject: 'English A' },
  { period: 2, start: '08:50', end: '09:40', subject: 'Biology' },
  { period: 3, start: '09:55', end: '10:45', subject: 'Spanish' },
  { period: 4, start: '10:45', end: '11:35', subject: 'Mathematics' },
  { period: 5, start: '12:20', end: '13:10', subject: 'Geography' },
  { period: 6, start: '13:10', end: '14:00', subject: 'Information Technology' },
];

export interface Stop {
  id: string;
  name: string;
  parish: string;
  /** Morning run timetable. */
  time: string;
  /** Position on the Stage 0 demo map drawing (not real coordinates). */
  x: number;
  y: number;
}

export interface Bus {
  id: string;
  label: string; // "Bus 12"
  schoolId: string;
  routeName: string;
  morningStops: Stop[];
  homeLeaves: string;
  /** This morning: when it reached school (for "on time" on the admin screen). */
  arrivedSchoolAt: string | null;
  /** Bends in the road between stops (drawing only; real geometry comes from the map in Stage 2). */
  via?: Array<{ x: number; y: number; after: string }>;
}

export const buses: Bus[] = [
  {
    id: 'bus-12',
    label: 'Bus 12',
    schoolId: 'school-demo-high',
    routeName: 'Route 1',
    morningStops: [
      { id: 'stop-oakridge', name: 'Oakridge Drive', parish: 'St. Andrew', time: '07:02', x: 60, y: 312 },
      { id: 'stop-palm', name: 'Palm Avenue', parish: 'St. Andrew', time: '07:14', x: 170, y: 238 },
      { id: 'stop-school', name: 'Demo High School', parish: 'St. Andrew', time: '07:35', x: 288, y: 121 },
    ],
    homeLeaves: '15:15',
    arrivedSchoolAt: '07:38',
    via: [{ x: 252, y: 195, after: 'stop-palm' }],
  },
  {
    id: 'bus-5',
    label: 'Bus 5',
    schoolId: 'school-demo-high',
    routeName: 'Route 3',
    morningStops: [{ id: 'stop-r3-school', name: 'Demo High School', parish: 'St. Andrew', time: '07:30', x: 0, y: 0 }],
    homeLeaves: '15:20',
    arrivedSchoolAt: '07:31',
  },
  {
    // Demo Westmoreland High's bus. Every stop is in Westmoreland.
    id: 'bus-3',
    label: 'Bus 3',
    schoolId: 'school-demo-west',
    routeName: 'Route 1',
    morningStops: [
      { id: 'stop-w-hillside', name: 'Hillside Road', parish: 'Westmoreland', time: '06:58', x: 70, y: 300 },
      { id: 'stop-w-river', name: 'River Lane', parish: 'Westmoreland', time: '07:09', x: 180, y: 230 },
      { id: 'stop-w-school', name: 'Demo Westmoreland High', parish: 'Westmoreland', time: '07:28', x: 290, y: 125 },
    ],
    homeLeaves: '15:05',
    arrivedSchoolAt: '07:27',
  },
];

/** Which stop each child uses. */
export const studentStops: Record<string, { busId: string; stopId: string }> = {
  [KEMAR]: { busId: 'bus-12', stopId: 'stop-palm' },
  [TASHANA]: { busId: 'bus-3', stopId: 'stop-w-river' },
};

export interface BusLive {
  at: string;
  /** Index of the last stop the bus has passed. */
  passedIndex: number;
  /** The driver app's estimate for the next stop. */
  etaNextStop: string;
  x: number;
  y: number;
}

/** Each bus's live position this morning. Bus 12 at 7:08 am is the moment shown on mockup 04. */
export const busLive: Record<string, BusLive> = {
  'bus-12': { at: '07:08', passedIndex: 0, etaNextStop: '07:14', x: 128, y: 262 },
  'bus-3': { at: '07:02', passedIndex: 0, etaNextStop: '07:09', x: 112, y: 272 },
};

/** Routes still being set up. Route 2 has no bus until it passes every rule (R8). */
export const routeChecks = [{ routeName: 'Route 2', schoolParish: 'St. Andrew', stopParishes: ['St. Andrew', 'St. Andrew', 'St. Catherine', 'St. Andrew'], crossParishApproved: false }];

export const staffAwayToday = [
  { name: 'Ms. Morgan', lessons: [{ period: 4, form: '10A', subject: 'Spanish', coveredBy: null as string | null }] },
  { name: 'Mr. Barrett', lessons: [{ period: 2, form: '9B', subject: 'Physical Education', coveredBy: 'Mr. Lindo' as string | null }] },
];

export const guardianVerifications = [{ guardian: 'Kerry-Ann Brown', student: 'Kemar Campbell' }];

/** Forms waiting for a parent's signature. */
export const formsToSign = [{ id: 'form-field-trip', childId: KEMAR, title: 'field trip form', signBy: '2026-12-11' }];

export const events = [
  { id: 'ev-trip', date: '2026-12-15', title: 'Form 10 field trip', childIds: [KEMAR] },
  { id: 'ev-concert', date: '2026-12-17', title: 'Christmas concert', childIds: [AALIYAH] },
  { id: 'ev-term-end', date: '2026-12-18', title: 'Last day of term (demo dates)', childIds: [KEMAR, AALIYAH] },
];

/** The classes a teacher can switch between on the register (mockup 05 pill). */
export const teacherClasses = [
  { id: 'form-10b', label: '10B', sub: 'Form class · Morning and afternoon register' },
  { id: 'form-10a', label: '10A', sub: 'Mathematics · Period 2' },
  { id: 'form-11b', label: '11B', sub: 'Mathematics · Period 5' },
];

/** The fixed demo clock for each mockup screen (Jamaica time on Thursday 10 December 2026). */
export const demoClock = {
  parentToday: '10:50',
  childDetail: '10:50',
  bus: '07:08',
  register: '08:05',
  adminToday: '10:50',
} as const;
