/**
 * The demo school as one connected system (the owner's platform overview,
 * 12 December 2026): what a teacher sets, a student sees; what a driver
 * records, a parent is told. Every row here is invented demo data or something
 * a demo account did on this device. SIMULATED: nothing is sent anywhere, and
 * reloading the app starts again. In Stage 1 these become database tables with
 * Row Level Security, so each person only ever receives their own rows.
 */
import { KEMAR, kemarSubjects, kemarTerm, students, type Mark } from './demo/data';
import { notices as baseNotices, staff as baseStaff, studentWork, week10B } from './demo/more';
import { formatDayMonth, jamaicaTime, plural } from './format';
import { addLog, getValue, pushItem, readList, setValue, updateItems, useList, useStore } from './store';
import { currentAccount } from './session';
import { guess } from '../design/tokens';

const day = (iso: string) => formatDayMonth(jamaicaTime(iso, '12:00'));
export const formLabel = (formId: string) => `Form ${formId.replace('form-', '').toUpperCase()}`;
let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

/* ------------------------------------------------------------------ */
/* Who hears about what                                                 */
/* ------------------------------------------------------------------ */

/** The demo accounts linked to each student (only Kemar's family has accounts). */
const FAMILY: Record<string, string[]> = { [KEMAR]: ['acct-student', 'acct-parent'] };
/** Staff names that belong to a demo account. */
const STAFF_ACCOUNT: Record<string, string> = { 'Mr. Reid': 'acct-teacher', 'Mrs. Chambers': 'acct-admin', 'Mr. Whyte': 'acct-driver' };

export function familyOf(studentId: string): string[] {
  return FAMILY[studentId] ?? [];
}

export function familyOfForm(formId: string): string[] {
  return students.filter((s) => s.formId === formId).flatMap((s) => familyOf(s.id));
}

export function accountOfStaff(name: string): string | null {
  return STAFF_ACCOUNT[name] ?? null;
}

/* ------------------------------------------------------------------ */
/* Notifications                                                        */
/* ------------------------------------------------------------------ */

export interface Notification {
  id: string;
  to: string;
  title: string;
  sub: string;
  href?: string;
  read: boolean;
  /** Absence, lateness, bus, work, notice, message, report, feedback. */
  kind: string;
}

/** Tells each account in `to` (except the person doing it). Parents and students get their own link where they differ. */
export function tell(to: string[], n: { title: string; sub: string; kind: string; href?: string | Record<string, string> }): void {
  const me = currentAccount()?.id;
  for (const id of new Set(to)) {
    if (id === me) continue;
    const href = typeof n.href === 'string' ? n.href : n.href?.[id];
    pushItem<Notification>('notifications', { id: nextId('n'), to: id, title: n.title, sub: n.sub, kind: n.kind, href, read: false });
  }
}

export interface Reminder {
  id: string;
  title: string;
  sub: string;
  href: string;
}

/** Deadline reminders: work due within the chosen number of days that is not handed in yet. */
export function dueSoon(accountId: string, today = '2026-12-10'): Reminder[] {
  const kids = Object.entries(FAMILY)
    .filter(([, ids]) => ids.includes(accountId))
    .map(([sid]) => sid);
  if (!kids.length) return [];
  const days = getValue<number>(`settings.reminders.${accountId}`, 3);
  if (days === 0) return [];
  const handed = readList<HandIn>('handins').map((h) => h.workId);
  const limit = jamaicaTime(today, '12:00').getTime() + days * 86_400_000;
  return allWork('form-10b')
    .filter((w) => !handed.includes(w.id) && jamaicaTime(w.due, '12:00').getTime() <= limit && w.due >= today)
    .map((w) => ({
      id: `due-${w.id}`,
      title: `Due ${day(w.due)}: ${w.title}`,
      sub: `${w.kind} · ${w.subject}${accountId === 'acct-parent' ? ' · Kemar' : ''}`,
      href: accountId === 'acct-parent' ? '#/t/child-work' : '#/s/student-work',
    }));
}

export function useNotifications(accountId: string): { list: Notification[]; reminders: Reminder[]; unread: number } {
  const list = useList<Notification>('notifications').filter((n) => n.to === accountId);
  useList('handins');
  useList('work');
  useStore((s) => s.values[`settings.reminders.${accountId}`]);
  const reminders = dueSoon(accountId);
  return { list, reminders, unread: list.filter((n) => !n.read).length };
}

export function markAllRead(accountId: string): void {
  updateItems<Notification>('notifications', (n) => n.to === accountId && !n.read, (n) => ({ ...n, read: true }));
}

/* ------------------------------------------------------------------ */
/* Homework, assignments and SBAs                                       */
/* ------------------------------------------------------------------ */

export type WorkKind = 'Homework' | 'Assignment' | 'SBA';

export interface WorkItem {
  id: string;
  formId: string;
  title: string;
  subject: string;
  kind: WorkKind;
  due: string;
  by: string;
  note?: string;
  file?: string;
}

const TEACHER_OF: Record<string, string> = Object.fromEntries(kemarSubjects.map((s) => [s.name, s.teacher]));

const BASE_WORK: WorkItem[] = studentWork.map((w) => ({ ...w, formId: 'form-10b', kind: w.kind as WorkKind, by: TEACHER_OF[w.subject] ?? 'Teacher' }));

function allWork(formId: string): WorkItem[] {
  return [...readList<WorkItem>('work'), ...BASE_WORK].filter((w) => w.formId === formId).sort((a, b) => a.due.localeCompare(b.due));
}

export function useWork(formId = 'form-10b'): WorkItem[] {
  useList('work');
  return allWork(formId);
}

export function setWork(w: Omit<WorkItem, 'id' | 'by'>): void {
  const by = currentAccount()?.name ?? 'Mr. Reid';
  const item = { ...w, id: nextId('work'), by };
  pushItem<WorkItem>('work', item);
  addLog({ kind: 'set-work', title: `${w.kind} set: ${w.title}`, sub: `${formLabel(w.formId)} · due ${day(w.due)}` });
  tell(familyOfForm(w.formId), {
    kind: 'work',
    title: `New ${w.kind === 'SBA' ? 'SBA deadline' : w.kind.toLowerCase()}: ${w.title}`,
    sub: `${w.subject} · due ${day(w.due)} · set by ${by}`,
    href: { 'acct-student': '#/s/student-work', 'acct-parent': '#/t/child-work' },
  });
}

export interface HandIn {
  workId: string;
  studentId: string;
  file: string;
}

export function useHandIns(studentId = KEMAR): HandIn[] {
  return useList<HandIn>('handins').filter((h) => h.studentId === studentId);
}

export function handIn(w: WorkItem, file: string, studentId = KEMAR): void {
  pushItem<HandIn>('handins', { workId: w.id, studentId, file });
  addLog({ kind: 'handin', title: `Handed in: ${w.title}`, sub: file });
  const teacher = accountOfStaff(w.by);
  tell([...(teacher ? [teacher] : []), 'acct-parent'], {
    kind: 'work',
    title: `Kemar handed in ${w.title}`,
    sub: `${w.subject} · due ${day(w.due)}`,
    href: { 'acct-teacher': `#/p/${studentId}`, 'acct-parent': '#/t/child-work' },
  });
}

/* ------------------------------------------------------------------ */
/* Notes and learning materials                                         */
/* ------------------------------------------------------------------ */

export interface Material {
  id: string;
  formId: string;
  subject: string;
  title: string;
  file: string;
  by: string;
  date: string;
}

const BASE_MATERIALS: Material[] = [
  { id: 'mat-algebra', formId: 'form-10b', subject: 'Mathematics', title: 'Algebra notes: solving equations', file: 'algebra-equations.pdf', by: 'Mr. Reid', date: '2026-12-07' },
  { id: 'mat-essay', formId: 'form-10b', subject: 'English A', title: 'Persuasive essay checklist', file: 'persuasive-checklist.pdf', by: 'Mrs. Thompson', date: '2026-12-04' },
  { id: 'mat-maps', formId: 'form-10b', subject: 'Geography', title: 'Map reading worksheet', file: 'map-reading.pdf', by: 'Ms. Gordon', date: '2026-12-02' },
];

export function useMaterials(formId = 'form-10b'): Material[] {
  return [...useList<Material>('materials'), ...BASE_MATERIALS].filter((m) => m.formId === formId);
}

export function addMaterial(m: Omit<Material, 'id' | 'by' | 'date'>): void {
  const by = currentAccount()?.name ?? 'Mr. Reid';
  pushItem<Material>('materials', { ...m, id: nextId('mat'), by, date: '2026-12-10' });
  addLog({ kind: 'materials', title: `Uploaded: ${m.title}`, sub: `${m.subject} · ${m.file}` });
  tell(familyOfForm(m.formId).filter((id) => id === 'acct-student'), { kind: 'work', title: `New notes: ${m.title}`, sub: `${m.subject} · from ${by}`, href: '#/t/notes' });
}

/* ------------------------------------------------------------------ */
/* Announcements and notices                                            */
/* ------------------------------------------------------------------ */

/** Who a notice is for: the whole school, parents, staff, or one form (its students and their parents). */
export type Audience = 'school' | 'parents' | 'staff' | `form:${string}`;

export interface NoticeItem {
  id: string;
  schoolId: string;
  audience: Audience;
  title: string;
  body: string;
  date: string;
  by: string;
  urgent?: boolean;
}

const BASE_NOTICES: NoticeItem[] = baseNotices.map((n) => ({ ...n, audience: 'school' as Audience, by: n.schoolId === 'school-demo-high' ? 'Mrs. Chambers' : 'Demo Primary office' }));

const AUDIENCE_ACCOUNTS: Record<string, string[]> = {
  school: ['acct-parent', 'acct-student', 'acct-teacher', 'acct-driver'],
  parents: ['acct-parent'],
  staff: ['acct-teacher', 'acct-driver'],
};

export function audienceAccounts(a: Audience): string[] {
  return a.startsWith('form:') ? familyOfForm(a.slice(5)) : (AUDIENCE_ACCOUNTS[a] ?? []);
}

export function audienceLabel(a: Audience): string {
  if (a === 'school') return 'Everyone';
  if (a === 'parents') return 'Parents';
  if (a === 'staff') return 'Staff';
  return formLabel(a.slice(5));
}

/** The notices an account can see, newest first. */
export function useNoticesFor(accountId: string, schoolIds: string[]): NoticeItem[] {
  return [...useList<NoticeItem>('notices'), ...BASE_NOTICES].filter((n) => schoolIds.includes(n.schoolId) && (accountId === 'acct-admin' || audienceAccounts(n.audience).includes(accountId)));
}

export function postNotice(n: Omit<NoticeItem, 'id' | 'by' | 'date' | 'schoolId'>): void {
  const by = currentAccount()?.name ?? 'Mrs. Chambers';
  pushItem<NoticeItem>('notices', { ...n, id: nextId('notice'), by, date: '2026-12-10', schoolId: 'school-demo-high' });
  addLog({ kind: 'notice', title: n.title, sub: `${n.urgent ? 'Urgent · ' : ''}For ${audienceLabel(n.audience).toLowerCase()} · Thursday 10 December` });
  tell(audienceAccounts(n.audience), {
    kind: 'notice',
    title: `${n.urgent ? 'Urgent: ' : ''}${n.title}`,
    sub: `From ${by}`,
    href: { 'acct-parent': '#/s/parent-messages', 'acct-teacher': '#/s/teacher-messages', 'acct-student': '#/t/notices' },
  });
}

/* ------------------------------------------------------------------ */
/* Exams                                                                */
/* ------------------------------------------------------------------ */

export interface ExamItem {
  id: string;
  formId: string;
  subject: string;
  title: string;
  date: string;
  time: string;
  room: string;
  by: string;
}

/** Invented school tests for Form 10B in January (demo dates). */
const BASE_EXAMS: ExamItem[] = [
  { id: 'ex-maths', formId: 'form-10b', subject: 'Mathematics', title: 'Mathematics test', date: '2027-01-12', time: '9:00 am', room: 'Room 14', by: 'Mr. Reid' },
  { id: 'ex-english', formId: 'form-10b', subject: 'English A', title: 'English A test', date: '2027-01-13', time: '9:00 am', room: 'Room 9', by: 'Mrs. Thompson' },
  { id: 'ex-bio', formId: 'form-10b', subject: 'Biology', title: 'Biology practical', date: '2027-01-14', time: '10:45 am', room: 'Science Lab 2', by: 'Mr. Bennett' },
];

export function useExams(formId = 'form-10b'): ExamItem[] {
  return [...useList<ExamItem>('exams'), ...BASE_EXAMS].filter((e) => e.formId === formId).sort((a, b) => a.date.localeCompare(b.date));
}

export function scheduleExam(e: Omit<ExamItem, 'id' | 'by'>): void {
  const by = currentAccount()?.name ?? 'Mr. Reid';
  pushItem<ExamItem>('exams', { ...e, id: nextId('exam'), by });
  addLog({ kind: 'exams', title: `Exam scheduled: ${e.title}`, sub: `${day(e.date)} · ${e.room}` });
  tell(familyOfForm(e.formId), { kind: 'work', title: `Exam: ${e.title}`, sub: `${day(e.date)} at ${e.time} · ${e.room}`, href: { 'acct-student': '#/t/exam-schedule', 'acct-parent': '#/t/child-work' } });
}

/* ------------------------------------------------------------------ */
/* Classrooms and timetables                                            */
/* ------------------------------------------------------------------ */

/** Where each subject is taught at Demo High (invented rooms). */
export const ROOMS: Record<string, string> = {
  Mathematics: 'Room 14',
  'English A': 'Room 9',
  Spanish: 'Room 11',
  Biology: 'Science Lab 2',
  Chemistry: 'Science Lab 1',
  Geography: 'Room 6',
  'Information Technology': 'Computer Lab',
  'Principles of Business': 'Room 3',
  'Physical Education': 'Playing field',
};

/* ------------------------------------------------------------------ */
/* Attendance                                                           */
/* ------------------------------------------------------------------ */

/** School days (Monday to Friday) ending on `end`, oldest first. Public holidays are not taken out in the demo. */
export function schoolDays(n: number, end = '2026-12-10'): string[] {
  const out: string[] = [];
  const d = new Date(`${end}T12:00:00Z`);
  while (out.length < n) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.unshift(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return out;
}

/** A student's register this term, day by day. Kemar's is the demo record; others follow a fixed invented pattern. */
export function attendanceHistory(studentId: string): Array<{ date: string; mark: Mark }> {
  const dates = schoolDays(kemarTerm.length);
  let marks: Mark[];
  if (studentId === KEMAR) marks = kemarTerm;
  else {
    let h = 0;
    for (const c of studentId) h = (h * 31 + c.charCodeAt(0)) % 997;
    marks = dates.map((_, i) => ((h + i * 7) % 61 === 0 ? 'A' : (h + i * 11) % 43 === 0 ? 'L' : 'P'));
  }
  const saved = readList<{ formId: string; marks: Record<string, Mark> }>('registers').find((r) => r.marks[studentId]);
  return dates.map((date, i) => ({ date, mark: i === dates.length - 1 && saved ? saved.marks[studentId]! : marks[i]! }));
}

export function attendanceSummary(studentId: string) {
  const h = attendanceHistory(studentId);
  const absent = h.filter((d) => d.mark === 'A');
  const late = h.filter((d) => d.mark === 'L');
  return { days: h.length, present: h.length - absent.length, absent, late, percent: Math.round(((h.length - absent.length) / h.length) * 100) };
}

/** A saved register: parents of any student marked late or absent are told (D-items: push and email only, never "texted"). */
export function saveRegister(formId: string, title: string, marks: Record<string, Mark>): void {
  pushItem('registers', { formId, marks });
  const late = Object.values(marks).filter((m) => m === 'L').length;
  const absent = Object.values(marks).filter((m) => m === 'A').length;
  addLog({ kind: 'register', title: `${title} register saved`, sub: `${plural(late, 'late')}, ${absent} absent` });
  for (const [sid, m] of Object.entries(marks)) {
    if (m === 'P') continue;
    const s = students.find((x) => x.id === sid);
    if (!s) continue;
    tell(familyOf(sid).filter((id) => id === 'acct-parent'), {
      kind: m === 'A' ? 'absence' : 'lateness',
      title: `${s.firstName} was marked ${m === 'A' ? 'absent' : 'late'} this morning`,
      sub: `Form ${s.className.replace('Form ', '')} register · Thursday 10 December · ${currentAccount()?.name ?? 'Form teacher'}`,
      href: '#/t/attendance-history',
    });
  }
}

/* ------------------------------------------------------------------ */
/* Teacher feedback and report cards                                    */
/* ------------------------------------------------------------------ */

export interface Feedback {
  id: string;
  studentId: string;
  subject: string;
  text: string;
  by: string;
  date: string;
}

const BASE_FEEDBACK: Feedback[] = [
  { id: 'fb-maths', studentId: KEMAR, subject: 'Mathematics', text: 'Steady progress this term. Keep practising algebra every evening.', by: 'Mr. Reid', date: '2026-12-08' },
  { id: 'fb-spanish', studentId: KEMAR, subject: 'Spanish', text: 'Needs to learn the week’s vocabulary before each test.', by: 'Ms. Morgan', date: '2026-12-03' },
];

export function useFeedback(studentId = KEMAR): Feedback[] {
  return [...useList<Feedback>('feedback'), ...BASE_FEEDBACK].filter((f) => f.studentId === studentId);
}

export function giveFeedback(studentId: string, subject: string, text: string): void {
  const by = currentAccount()?.name ?? 'Mr. Reid';
  pushItem<Feedback>('feedback', { id: nextId('fb'), studentId, subject, text, by, date: '2026-12-10' });
  const s = students.find((x) => x.id === studentId);
  addLog({ kind: 'feedback', title: `Feedback for ${s?.firstName ?? 'a student'}`, sub: subject });
  tell(familyOf(studentId), {
    kind: 'feedback',
    title: `${by} wrote about ${studentId === KEMAR ? 'Kemar’s' : 'your'} ${subject}`,
    sub: text.length > 70 ? `${text.slice(0, 70)}…` : text,
    href: { 'acct-parent': '#/t/report-cards', 'acct-student': '#/s/student-grades' },
  });
}

export const REPORTS_KEY = 'reports.christmas.released';

export function releaseReports(): void {
  setValue(REPORTS_KEY, true);
  addLog({ kind: 'reports', title: 'Christmas term report cards released', sub: 'Demo High, all forms' });
  tell(['acct-parent', 'acct-student'], { kind: 'report', title: 'Christmas term report card is ready', sub: 'Kemar Campbell · Form 10B · Demo High', href: { 'acct-parent': '#/t/report-cards', 'acct-student': '#/t/my-report' } });
}

/** Kemar's report card, worked out from the marks, the register and the teachers' comments. */
export function reportCard(feedback: Feedback[], studentId = KEMAR) {
  const att = attendanceSummary(studentId);
  const subjects = kemarSubjects.map((s) => {
    const term = Math.round(s.marks.reduce((n, m) => n + m, 0) / s.marks.length);
    const fb = feedback.find((f) => f.subject === s.name);
    return { name: s.name, teacher: s.teacher, december: s.marks.at(-1)!, term, attention: s.marks.at(-1)! < guess.needsAttentionBelow, comment: fb?.text ?? null };
  });
  const average = Math.round(subjects.reduce((n, s) => n + s.december, 0) / subjects.length);
  return { subjects, average, attendance: att, formTeacher: feedback.find((f) => f.subject === 'Form teacher')?.text ?? null };
}

/* ------------------------------------------------------------------ */
/* The bus: boarding, arrival, delays                                   */
/* ------------------------------------------------------------------ */

/** The driver's tick is a manual record, not a verified scan. A verified system (gate or card scan) is [Owner to fill in]. */
export function recordBoarding(childName: string, stop: string, time: string): void {
  addLog({ kind: 'run', title: `${childName} got on`, sub: `${stop} · ${time}` });
  if (childName === 'Kemar') tell(['acct-parent'], { kind: 'bus', title: 'Kemar got on Bus 12', sub: `${stop} at ${time} · recorded by the driver`, href: '#/s/parent-bus' });
}

export function recordArrival(onBoard: string[], time: string): void {
  if (onBoard.includes('Kemar')) tell(['acct-parent'], { kind: 'bus', title: 'Kemar arrived at school on Bus 12', sub: `Demo High School at ${time} · recorded by the driver`, href: '#/s/parent-bus' });
}

export function reportBusDelay(minutes: string, reason: string): void {
  tell(['acct-parent', 'acct-admin'], { kind: 'bus', title: `Bus 12 is running ${minutes} late`, sub: `${reason} · reported by Mr. Whyte`, href: { 'acct-parent': '#/s/parent-bus', 'acct-admin': '#/s/admin-transport' } });
}

/* ------------------------------------------------------------------ */
/* Requests from families that reach staff                              */
/* ------------------------------------------------------------------ */

export function tellStaff(name: string, title: string, sub: string, href?: string): void {
  const id = accountOfStaff(name);
  if (id) tell([id], { kind: 'message', title, sub, href });
}

/* ------------------------------------------------------------------ */
/* Timetables                                                           */
/* ------------------------------------------------------------------ */

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** A change the admin made to one period of a form's week. */
export interface LessonChange {
  formId: string;
  day: Weekday;
  /** 0-based period index. */
  index: number;
  subject: string;
}

/** Form 10B's week with any changes the admin saved (newest change wins). */
export function useTimetable(formId = 'form-10b'): Record<Weekday, string[]> {
  const changes = useList<LessonChange>('timetable').filter((c) => c.formId === formId);
  const week = Object.fromEntries(WEEKDAYS.map((d) => [d, [...(week10B[d] ?? [])]])) as Record<Weekday, string[]>;
  for (const c of [...changes].reverse()) week[c.day][c.index] = c.subject;
  return week;
}

/** The subject in one period right now (base week plus saved changes). */
function lessonAt(formId: string, d: Weekday, index: number): string | undefined {
  const saved = readList<LessonChange>('timetable').find((x) => x.formId === formId && x.day === d && x.index === index);
  return saved?.subject ?? week10B[d]?.[index];
}

export function changeLesson(c: LessonChange): void {
  const before = lessonAt(c.formId, c.day, c.index);
  pushItem<LessonChange>('timetable', c);
  addLog({ kind: 'timetable', title: `${formLabel(c.formId)} timetable changed`, sub: `${c.day}, period ${c.index + 1}: ${c.subject}` });
  // Mr. Reid teaches 10B Mathematics: he is told when a period gains or loses it.
  const reid = c.formId === 'form-10b' && (c.subject === 'Mathematics' || before === 'Mathematics');
  tell([...familyOfForm(c.formId), ...(reid ? ['acct-teacher'] : [])], {
    kind: 'notice',
    title: `${formLabel(c.formId)} timetable changed`,
    sub: `${c.day}, period ${c.index + 1} is now ${c.subject} in ${ROOMS[c.subject] ?? 'a room to be set'}`,
    href: { 'acct-student': '#/s/student-timetable', 'acct-parent': '#/t/child-timetable', 'acct-teacher': '#/s/teacher-classes' },
  });
}

/** Mr. Reid's teaching week: Mathematics for 10A, 10B and 11B, plus the 10B register at form time. Thursday matches today's lessons. */
export const REID_WEEK: Record<Weekday, Array<{ index: number; form: string }>> = {
  Monday: [{ index: 0, form: '10B' }, { index: 2, form: '10A' }, { index: 4, form: '11B' }],
  Tuesday: [{ index: 1, form: '10B' }, { index: 3, form: '11B' }, { index: 5, form: '10A' }],
  Wednesday: [{ index: 0, form: '11B' }, { index: 2, form: '10B' }, { index: 4, form: '10A' }],
  Thursday: [{ index: 1, form: '10A' }, { index: 3, form: '10B' }, { index: 4, form: '11B' }],
  Friday: [{ index: 1, form: '10B' }, { index: 2, form: '11B' }, { index: 5, form: '10A' }],
};

/* ------------------------------------------------------------------ */
/* Attendance across the school (admin reports)                         */
/* ------------------------------------------------------------------ */

/** Late arrivals this week (Monday to Thursday) by form. Invented demo counts; 10B's Thursday comes from its register. */
export const LATE_THIS_WEEK: Record<string, number> = {
  '7A': 4, '7B': 2, '8A': 3, '8B': 5, '9A': 2, '9B': 3, '10A': 4, '10B': 3, '11A': 2, '11B': 6, '12A': 1, '12B': 2, '13A': 1, '13B': 0,
};

/* ------------------------------------------------------------------ */
/* Terms and school years                                               */
/* ------------------------------------------------------------------ */

export interface Term {
  id: string;
  name: string;
  /** ISO dates, or null until the school sets them. */
  start: string | null;
  end: string | null;
}

/** The 2026 to 2027 school year at Demo High. Only the Christmas term has dates (demo dates). */
const BASE_TERMS: Term[] = [
  { id: 'term-christmas', name: 'Christmas term', start: schoolDays(kemarTerm.length)[0]!, end: '2026-12-18' },
  { id: 'term-easter', name: 'Easter term', start: null, end: null },
  { id: 'term-summer', name: 'Summer term', start: null, end: null },
];

export function useTerms(): Term[] {
  const saved = useList<Term>('terms');
  return BASE_TERMS.map((t) => saved.find((s) => s.id === t.id) ?? t);
}

export function setTermDates(id: string, start: string, end: string): void {
  const t = BASE_TERMS.find((x) => x.id === id)!;
  pushItem<Term>('terms', { ...t, start, end });
  addLog({ kind: 'terms', title: `${t.name} dates set`, sub: `${day(start)} to ${day(end)}` });
  tell(['acct-parent', 'acct-student', 'acct-teacher'], { kind: 'notice', title: `${t.name} dates are set`, sub: `${day(start)} to ${day(end)} · Demo High`, href: { 'acct-parent': '#/t/calendar', 'acct-student': '#/t/calendar', 'acct-teacher': '#/s/teacher-messages' } });
}

/* ------------------------------------------------------------------ */
/* People, roles and teaching assignments (admin)                       */
/* ------------------------------------------------------------------ */

export interface StaffMember {
  name: string;
  role: string;
  active: boolean;
}

/** Staff with the admin's changes: new staff added, roles changed, accounts switched off. */
export function useStaff(): StaffMember[] {
  const added = useList<StaffMember>('staff.added');
  const changes = useList<{ name: string; role?: string; active?: boolean }>('staff.changes');
  return [...baseStaff.map((s) => ({ ...s, active: true })), ...[...added].reverse()].map((s) => {
    for (const c of [...changes].reverse()) if (c.name === s.name) s = { ...s, ...(c.role !== undefined && { role: c.role }), ...(c.active !== undefined && { active: c.active }) };
    return s;
  });
}

export function changeStaff(name: string, change: { role?: string; active?: boolean }): void {
  pushItem('staff.changes', { name, ...change });
  addLog({ kind: 'people', title: change.active === false ? `Account switched off: ${name}` : change.active ? `Account switched back on: ${name}` : `Role changed: ${name}`, sub: change.role ?? (change.active ? 'Can sign in again' : 'Cannot sign in') });
  const id = accountOfStaff(name);
  if (id && change.role) tell([id], { kind: 'notice', title: 'Your role at Demo High changed', sub: `${change.role} · by ${currentAccount()?.name ?? 'the principal'}` });
}

export interface Assignment {
  teacher: string;
  form: string;
  subject: string;
}

/** Who teaches what. Mr. Reid's classes match his timetable; the other rows are invented. */
const BASE_ASSIGNMENTS: Assignment[] = [
  { teacher: 'Mr. Reid', form: '10A', subject: 'Mathematics' },
  { teacher: 'Mr. Reid', form: '10B', subject: 'Mathematics' },
  { teacher: 'Mr. Reid', form: '11B', subject: 'Mathematics' },
  ...kemarSubjects.filter((s) => s.teacher !== 'Mr. Reid').map((s) => ({ teacher: s.teacher, form: '10B', subject: s.name })),
];

export function useAssignments(): Assignment[] {
  return [...useList<Assignment>('assignments'), ...BASE_ASSIGNMENTS];
}

export function assignTeacher(a: Assignment): void {
  pushItem<Assignment>('assignments', a);
  addLog({ kind: 'assignments', title: `${a.teacher} assigned`, sub: `Form ${a.form} · ${a.subject}` });
  const id = accountOfStaff(a.teacher);
  if (id) tell([id], { kind: 'notice', title: `You now teach Form ${a.form} ${a.subject}`, sub: `Assigned by ${currentAccount()?.name ?? 'the principal'}`, href: '#/s/teacher-classes' });
}

/** Link codes the office made for families (SIMULATED: in the full app they are single-use and expire). */
export function makeLinkCode(studentName: string): string {
  const n = readList('linkcodes').length + 1;
  const code = `DEMO${String(4000 + n * 37).slice(-4)}`;
  pushItem('linkcodes', { studentName, code });
  addLog({ kind: 'access', title: `Link code made for ${studentName}`, sub: code });
  return code;
}

export function setFamilyAccess(guardian: string, studentName: string, on: boolean): void {
  setValue(`access.${guardian}`, on);
  addLog({ kind: 'access', title: `${on ? 'Access restored' : 'Access paused'}: ${guardian}`, sub: studentName });
  if (guardian === 'Andrea Campbell') tell(['acct-parent'], { kind: 'notice', title: on ? `Your access to ${studentName} is back on` : `The school paused your access to ${studentName}`, sub: 'Contact the school office if this is not expected' });
}

/** The bus is close to the child's stop. */
export function busApproaching(stop: string, eta: string): void {
  tell(['acct-parent'], { kind: 'bus', title: `Bus 12 is approaching ${stop}`, sub: `Expected about ${eta} · Kemar’s stop`, href: '#/s/parent-bus' });
}
