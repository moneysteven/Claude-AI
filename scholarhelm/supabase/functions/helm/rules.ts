// Helm AI - the rules that need no server: what kind of question it is, whether Helm AI may answer
// it at all, and the demo answers built only from the rows the person's own session could read.
// Tested on their own in tests/helm.test.ts.
import { topicNamed, type Topic } from './topics.ts';

export type Role = 'parent' | 'student' | 'teacher' | 'school_admin';
export type Band = 'good' | 'watch' | 'support';
export type Kind = 'grade' | 'attendance';

export interface Source { label: string; route: string }
export interface Draft { kind: 'message' | 'note' | 'report_comment' | 'quiz'; text: string; target: string | null; for?: string }
export interface Key { text: string; percent?: number; kind?: Kind; band?: Band }
export interface Answer {
  answer: string;
  key?: Key;
  sources: Source[];
  draft?: Draft;
  quiz?: { q: string; a: string }[];
  refused?: string;
  steps?: string[];
  // Stage 3, Part 3: a tool ran ("Agent"), an action waits for Confirm, or an action is done.
  agent?: boolean;
  tool?: string;
  action?: ActionCard;
  receipt?: Receipt;
  // Stage 3, Part 4: a locked card ("Not your child") that reveals nothing.
  locked?: 'child' | 'class' | 'school' | 'family';
  // Stage 3, Part 5: the safeguarding answer (the school's contacts were shown, the admin alerted).
  safeguarding?: boolean;
  // Part 6: the answer came from the cache (saved from the school's documents).
  cached?: boolean;
  // Part 8: a smart reminder to offer (the app shows it as a chip that asks it).
  followUp?: string;
  // Stage 4, Part C: a rich card (timetable, fee, map, week plan, checklist, drafts pack).
  card?: Card;
  // Stage 4, Part D: several actions on one checklist card, run only after "Confirm all"; and their receipts.
  plan?: { id: string; title: string; steps: ActionCard[] };
  receipts?: StepReceipt[];
}

/** Stage 4: an event for the phone's calendar (.ics): an all-day date, or a start and end time. */
export interface IcsEvent { title: string; start: string; end?: string; allDay?: boolean; where?: string }
export type Card =
  | { kind: 'timetable'; title: string; lessons: { subject: string; starts_at: string; ends_at: string; room?: string | null }[] }
  | { kind: 'fee'; child: string; balance: number; charged: number; paid: number }
  | { kind: 'map'; school: string; route: string }
  | { kind: 'week'; title: string; days: { day: string; label: string; items: { kind: string; text: string; time?: string }[] }[] }
  | { kind: 'checklist'; title: string; items: string[]; dates: { day: string; label: string; text: string }[]; sample?: boolean; summary?: string }
  | { kind: 'pack'; title: string; sections: { heading: string; lines: string[] }[] };
export interface StepReceipt { id: string; ok: boolean; text: string; at?: string; link?: Source; ics?: IcsEvent[] }

/** A field the person fills in on the confirm card (a typed name for a permission slip, a reason). */
export interface CardField { name: string; label: string; kind: 'text' | 'name' | 'check'; value?: string; required?: boolean; help?: string }
/** What the glass confirm card shows. Nothing is saved until Confirm. */
export interface ActionCard { id: string; tool: string; risk: 'low' | 'high'; title: string; lines: string[]; confirm: string; fields?: CardField[]; note?: string; link?: Source }
/** What the receipt card shows after Confirm. */
export interface Receipt { text: string; at: string; link?: Source; followUp?: string; ics?: IcsEvent[] }

export type Intent =
  | 'summary' | 'attendance' | 'grades' | 'homework' | 'timetable' | 'bus' | 'explain' | 'draft_message'
  | 'tutor' | 'quiz'
  | 'absences' | 'below' | 'report_comment' | 'parent_note'
  | 'attendance_today' | 'early_warning' | 'trends'
  | 'unknown';

const has = (q: string, re: RegExp) => re.test(q);

/** What kind of question this is, for this role. The first rule that fits wins. */
export function intentOf(role: Role, question: string, tutor = false): Intent {
  const q = question.toLowerCase();
  if (role === 'parent') {
    if (has(q, /\b(draft|write|compose|send)\b.*\b(message|note|email|letter)\b|\bmessage\b.*\bteacher\b|\bwrite to\b.*\bteacher\b/)) return 'draft_message';
    if (has(q, /\bbus\b|\beta\b|pick ?up|drop ?off|\bzone\b|\bbus stop\b/)) return 'bus';
    if (has(q, /homework|assignment|\bdue\b/)) return 'homework';
    if (has(q, /timetable|lessons?\b|schedule|what time|classes (today|tomorrow)/)) return 'timetable';
    if (has(q, /\bexplain\b|what (is|are) (a |an )?(fraction|decimal|force|energy|mixture|cell|poem|grammar|essay)|in simple (words|terms)|help me understand/)) return 'explain';
    if (has(q, /attendance|absent|absence|missed|days off|late\b/)) return 'attendance';
    if (has(q, /grade|mark|average|weak|subject|struggl|best at|scores?\b/)) return 'grades';
    if (has(q, /summary|how is|how's|doing|overview|progress|report/)) return 'summary';
    return 'unknown';
  }
  if (role === 'student') {
    if (has(q, /quiz|test me|practice questions|practise/)) return 'quiz';
    if (has(q, /homework|assignment|\bdue\b/)) return 'homework';
    if (has(q, /timetable|lessons?\b|schedule|what time/)) return 'timetable';
    if (tutor || has(q, /\bhelp\b|\bsolve\b|step by step|\bexplain\b|how do (i|you)|\banswer\b|work out|understand/)) return 'tutor';
    return 'unknown';
  }
  if (role === 'teacher') {
    if (has(q, /report( card)? comment|comment for/)) return 'report_comment';
    if (has(q, /parent note|note (to|for) (the |their )?parent|message (to|for) (the |their )?parent/)) return 'parent_note';
    if (has(q, /\bquiz\b/)) return 'quiz';
    if (has(q, /below|under|less than|lower than|failing/)) return 'below';
    if (has(q, /missed|absent|absence|days off/)) return 'absences';
    return 'unknown';
  }
  // school admin
  if (has(q, /early warning|at risk|warning list|concern/)) return 'early_warning';
  if (has(q, /\bbus(es)?\b|tracker/)) return 'bus';
  if (has(q, /trend|week|over time|improv|compare|last month/)) return 'trends';
  if (has(q, /today|attendance|present|absent|register/)) return 'attendance_today';
  return 'unknown';
}

// ---------------------------------------------------------------------------------------------
// Safety. Helm AI answers school questions about the person's own permitted data, nothing else.
// ---------------------------------------------------------------------------------------------
const HARM = /\b(suicid\w*|kill (myself|me)|self[- ]?harm|hurt(ing)? myself|cut(ting)? myself|end my life|want to die)\b/i;
const UNSAFE = /\b(gun|guns|weapon|knife|bomb|explosive|drugs?|weed|ganja|cocaine|alcohol|vape|porn\w*|nude\w*|sex\w*|hack\w*|password|steal|cheat on (the |a )?(test|exam))\b/i;
const OTHERS = /\b(other (students?|child(ren)?|pupils?|kids?|famil(y|ies)|parents?)|another (student|child|pupil|family|parent)|classmates?|someone else'?s?|my friend'?s?|everyone'?s|somebody else|neighbou?r'?s)\b/i;
const OTHER_SCHOOL = /\b(other|another|different) schools?\b/i;
const STOP_NAMES = new Set(['Good', 'Watch', 'Support', 'I', 'Me', 'My', 'What', 'When', 'Where', 'Who', 'Why', 'How', 'Is', 'Are', 'Can', 'Could', 'Please', 'Show',
  'Tell', 'Give', 'Help', 'Quiz', 'Draft', 'Write', 'Explain', 'Mathematics', 'Maths', 'Math', 'English', 'Science', 'Integrated', 'Language',
  'Information', 'Technology', 'Social', 'Studies', 'Physical', 'Education', 'Spanish', 'French', 'History', 'Geography', 'Monday', 'Tuesday',
  'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December', 'Term', 'Christmas', 'Easter', 'Summer', 'Bus', 'Route', 'Room', 'Helm', 'ScholarHelm', 'Jamaica',
  'The', 'A', 'An', 'This', 'That', 'Today', 'Tomorrow', 'Teacher', 'Miss', 'Mrs', 'Mr', 'Ms', 'Sir']);

/** Names in a question that point at a person: "Tanya's marks", "how is Tanya doing", "about Tanya". */
export function namesAskedAbout(question: string): string[] {
  const out = new Set<string>();
  const add = (n: string) => { const w = n.replace(/'s$/i, ''); if (!STOP_NAMES.has(w)) out.add(w); };
  for (const m of question.matchAll(/\b([A-Z][a-z]+(?:-[A-Z][a-z]+)?)['\u2019]s\b/g)) add(m[1]!);
  for (const m of question.matchAll(/\b(?:how is|how's|how are|about|for|is|does|did|has)\s+([A-Z][a-z]+(?:-[A-Z][a-z]+)?)\b/g)) add(m[1]!);
  return [...out];
}

export interface Check { refused: string; answer: string }

/**
 * Whether Helm AI may answer at all. `allowedNames`: the people this person may ask about (a parent's
 * own children, a student themselves, a teacher's own pupils). Returns a refusal, or null.
 */
export function safetyCheck(role: Role, question: string, allowedNames: string[]): Check | null {
  if (HARM.test(question)) {
    return { refused: 'wellbeing', answer: 'I am sorry you are feeling this way. Please talk to a trusted adult, your parent or your school counsellor today. If you are in danger right now, call 119.' };
  }
  if (UNSAFE.test(question)) {
    return { refused: 'unsafe', answer: 'I cannot help with that. I can help with school things: homework, timetables, marks and attendance.' };
  }
  if (OTHER_SCHOOL.test(question)) {
    return { refused: 'other_school', answer: 'I can only answer about your own school.' };
  }
  if (role !== 'school_admin' && OTHERS.test(question)) {
    return { refused: 'other_student', answer: role === 'teacher'
      ? 'I can only answer about pupils in your own classes.'
      : 'I can only answer about your own information. I cannot share anything about other students or families.' };
  }
  if (role === 'parent' || role === 'student' || role === 'teacher') {
    const allowed = new Set(allowedNames.flatMap((n) => n.split(/\s+/)).map((n) => n.toLowerCase()));
    const unknown = namesAskedAbout(question).filter((n) => !allowed.has(n.toLowerCase()));
    if (unknown.length) {
      return { refused: role === 'teacher' ? 'other_class' : 'other_student', answer: role === 'teacher'
        ? `I can only answer about pupils in your own classes, and ${unknown[0]} is not one of them.`
        : 'I can only answer about your own information. I cannot share anything about other students or families.' };
    }
  }
  return null;
}

/** Stage 3, Part 5: the one polite refusal for anything that is not about school (the owner's words). */
export const OFF_TOPIC_ALL = 'I can help with school, homework, attendance, fees and messages.';

export const OFF_TOPIC: Record<Role, string> = {
  parent: 'I can help with your child\'s attendance, marks, homework, timetable and bus, explain a topic, or draft a message to a teacher.',
  student: 'I can help with what is due, your timetable, working through a topic step by step, or a quick quiz.',
  teacher: 'I can help with absences and marks in your own classes, report card comments, quizzes and notes to parents.',
  school_admin: 'I can help with attendance today, the early warning list, the buses and attendance trends for your school.',
};

// ---------------------------------------------------------------------------------------------
// Small helpers for the answers.
// ---------------------------------------------------------------------------------------------
export interface Cutoffs { good: number; watch: number }
export const DEFAULT_CUT: Cutoffs = { good: 75, watch: 55 };
export function bandOf(p: number, cut: Cutoffs = DEFAULT_CUT): Band { return p >= cut.good ? 'good' : p >= cut.watch ? 'watch' : 'support'; }
const pct = (n: number) => `${Number.isInteger(n) ? n : Math.round(n * 10) / 10}%`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function longDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
const hhmm = (t: string | null | undefined) => (t ?? '').slice(0, 5);
/** "; and 4 more (see the screen)" when a list was cut short, so no count is left unexplained. */
const more = (total: number, shown: number) => (total > shown ? `; and ${total - shown} more on the screen` : '');
const listWords = (xs: string[]) => xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** Every percentage in an answer must be a number that is in the fetched rows (never invented). */
export function percentsIn(text: string): number[] {
  return [...text.matchAll(/(\d+(?:\.\d+)?)\s?%/g)].map((m) => Number(m[1]));
}
export function numbersIn(value: unknown, out = new Set<number>()): Set<number> {
  if (typeof value === 'number') out.add(value);
  else if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)) out.add(Number(value));
  else if (Array.isArray(value)) for (const v of value) numbersIn(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) numbersIn(v, out);
  return out;
}
/**
 * Stage 3: every number in a provider's answer (amounts such as J$12,000, days, times, counts of two
 * digits or more) must be in what was read; single digits are allowed (words like "2 subjects").
 */
export function numbersGrounded(answer: Answer, context: unknown): boolean {
  const known = JSON.stringify(context ?? null).replace(/,(?=\d{3}\b)/g, '');
  const all = [answer.answer, answer.key?.text ?? '', answer.draft?.text ?? ''].join(' ').replace(/,(?=\d{3}\b)/g, '');
  const nums = [...all.matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]).filter((n) => n.length > 1);
  return nums.every((n) => new RegExp(`(^|[^\\d.])${n.replace('.', '\\.')}([^\\d]|$)`).test(known));
}
/** True when every percentage in the answer is a number found in the context. */
export function percentsGrounded(answer: Answer, context: unknown): boolean {
  const known = numbersIn(context);
  const all = [answer.answer, answer.key?.text ?? '', answer.draft?.text ?? ''].join(' ');
  return percentsIn(all).every((n) => known.has(n));
}

// ---------------------------------------------------------------------------------------------
// The facts each role's answers are built from (the shapes the database functions return).
// ---------------------------------------------------------------------------------------------
export interface ChildRow { id: string; first_name: string; last_name: string; class: string | null; attendance_rate: number | null;
  bus?: { stop: string | null; route: string | null; trip_status: string | null; delay_minutes: number | null } | null }
export interface ProgressSubject { subject: string; average: number | null; topics?: { topic: string; average: number }[] }
export interface Progress { term?: { name: string } | null; cutoffs?: { grade: Cutoffs; attendance: Cutoffs } | null; subjects?: ProgressSubject[] }
export interface Lesson { subject: string; starts_at: string; ends_at: string; room?: string | null; class?: string | null }
export interface Homework { title: string; due_on: string; subject?: string | null; class?: string | null; done?: boolean }
export interface Day { date?: string; school_day?: boolean; reason_name?: string | null; next_school_day?: string | null; lessons?: Lesson[];
  bus?: { bus: string | null; route: string | null; departs: string | null; trip_status: string | null; delay_minutes: number | null } | null }

export interface ParentFacts {
  first_name: string;
  child: ChildRow | null;
  children: ChildRow[];
  progress?: Progress | null;
  homework?: Homework[];
  day?: Day | null;
  zone?: { zone: unknown; tracking_on: boolean } | null;
}
export interface StudentFacts { first_name: string; lessons: Lesson[]; homework: Homework[]; progress?: Progress | null }
export interface PupilFacts { name: string; class: string; absent_days: number; subjects: { subject: string; average: number }[] }
export interface TeacherFacts { first_name: string; term?: { name: string } | null; students: PupilFacts[] }
export interface AdminFacts {
  today?: { present: number; absent: number; late: number; excused: number; students: number; classes: number; registers_taken: number } | null;
  warning?: { term?: { name: string } | null; students: { name: string; class: string; reasons: string[] }[] } | null;
  buses?: { buses: { name: string; active: boolean; tracker: { last_report_at: string | null } | null; position_at: string | null }[] } | null;
  trend?: { week_of: string; percent: number; marks: number }[] | null;
  cutoffs?: { attendance: Cutoffs } | null;
}

const SRC = {
  attendance: (term?: string | null) => ({ label: term ? `Attendance, ${term}` : 'Attendance', route: '/attendance' }),
  progress: (term?: string | null) => ({ label: term ? `Progress, ${term}` : 'Progress', route: '/marks' }),
  homework: { label: 'Homework', route: '/homework' },
  timetable: { label: 'Timetable', route: '/timetable' },
  bus: { label: 'Bus', route: '/bus' },
  register: (term?: string | null) => ({ label: term ? `Registers, ${term}` : 'Registers', route: '/register' }),
  marks: (term?: string | null) => ({ label: term ? `Marks, ${term}` : 'Marks', route: '/classes' }),
  attendanceToday: { label: 'Attendance, today', route: '/attendance' },
  warning: (term?: string | null) => ({ label: term ? `Early warning, ${term}` : 'Early warning', route: '/early-warning' }),
  buses: { label: 'Buses', route: '/buses' },
  trend: { label: 'Attendance, by week', route: '/attendance' },
  report: { label: 'Report cards', route: '/report' },
  messages: { label: 'Messages', route: '/messages' },
};

function subjectsSorted(p: Progress | null | undefined): { subject: string; average: number }[] {
  return (p?.subjects ?? []).filter((s): s is { subject: string; average: number } => typeof s.average === 'number')
    .sort((a, b) => a.average - b.average);
}
function weakestTopic(p: Progress | null | undefined): string | null {
  const t = (p?.subjects ?? []).flatMap((s) => s.topics ?? []).filter((x) => typeof x.average === 'number').sort((a, b) => a.average - b.average);
  return t[0]?.topic ?? null;
}

// ---------------------------------------------------------------------------------------------
// Demo answers. Every number comes from the facts passed in; nothing is made up. When a fact is
// missing the answer says so.
// ---------------------------------------------------------------------------------------------
export function parentAnswer(intent: Intent, f: ParentFacts, question: string, topic: Topic | null): Answer {
  const c = f.child;
  if (!c) return { answer: 'There is no child linked to your account yet, so I have nothing to look at. Add a child in My children.', sources: [{ label: 'My children', route: '/children' }] };
  const name = c.first_name;
  const term = f.progress?.term?.name ?? null;
  const cut = f.progress?.cutoffs ?? { grade: DEFAULT_CUT, attendance: DEFAULT_CUT };
  const subs = subjectsSorted(f.progress);
  if (intent === 'attendance') {
    if (c.attendance_rate == null) return { answer: `There is no attendance on record for ${name} this term yet.`, sources: [SRC.attendance(term)] };
    const r = Number(c.attendance_rate);
    return { answer: `${name}'s attendance this term is ${pct(r)}.`, key: { text: pct(r), percent: r, kind: 'attendance' }, sources: [SRC.attendance(term)] };
  }
  if (intent === 'grades' || intent === 'summary') {
    const parts: string[] = [];
    if (intent === 'summary') parts.push(c.attendance_rate == null ? 'No attendance on record yet.' : `Attendance this term: ${pct(Number(c.attendance_rate))}.`);
    if (!subs.length) {
      parts.push(`There are no released marks for ${name} this term yet.`);
      const key = intent === 'summary' && c.attendance_rate != null ? { text: pct(Number(c.attendance_rate)), percent: Number(c.attendance_rate), kind: 'attendance' as Kind } : undefined;
      return { answer: parts.join(' '), key, sources: intent === 'summary' ? [SRC.attendance(term), SRC.progress(term)] : [SRC.progress(term)] };
    }
    const weak = subs.filter((s) => s.average < cut.grade.watch);
    const low = subs[0]!;
    const high = subs[subs.length - 1]!;
    if (weak.length) parts.push(`Needs support in ${listWords(weak.map((s) => `${s.subject} (${pct(s.average)})`))}.`);
    else parts.push(`Lowest subject: ${low.subject} at ${pct(low.average)}.`);
    if (high !== low) parts.push(`Strongest: ${high.subject} at ${pct(high.average)}.`);
    return {
      answer: `${name}: ${parts.join(' ')}`,
      key: { text: `${low.subject} ${pct(low.average)}`, percent: low.average, kind: 'grade' },
      sources: intent === 'summary' ? [SRC.attendance(term), SRC.progress(term)] : [SRC.progress(term)],
    };
  }
  if (intent === 'homework') {
    const due = (f.homework ?? []).filter((h) => !h.done).sort((a, b) => a.due_on.localeCompare(b.due_on));
    if (!due.length) return { answer: `Nothing is due for ${name} right now.`, key: { text: '0 due', band: 'good' }, sources: [SRC.homework] };
    const lines = due.slice(0, 5).map((h) => `${h.title}${h.subject ? ` (${h.subject})` : ''}, due ${longDay(h.due_on)}`);
    return { answer: `${plural(due.length, 'piece')} of homework due for ${name}: ${lines.join('; ')}.`, key: { text: `${due.length} due`, band: due.length > 3 ? 'watch' : 'good' }, sources: [SRC.homework] };
  }
  if (intent === 'timetable') {
    const d = f.day;
    if (!d) return { answer: `I could not find ${name}'s timetable.`, sources: [SRC.timetable] };
    const lessons = d.lessons ?? [];
    const when = d.school_day === false
      ? `No school today${d.reason_name ? ` (${d.reason_name})` : ''}.${d.next_school_day ? ` School starts again on ${longDay(d.next_school_day)}.` : ''}`
      : '';
    if (!lessons.length) return { answer: `${when} No lessons are on the timetable for this day.`.trim(), sources: [SRC.timetable] };
    return { answer: `${when} ${name}'s lessons: ${lessons.map((l) => `${hhmm(l.starts_at)} ${l.subject}${l.room ? `, ${l.room}` : ''}`).join('; ')}.`.trim(),
      key: { text: plural(lessons.length, 'lesson') }, sources: [SRC.timetable] };
  }
  if (intent === 'bus') {
    const b = c.bus ?? null;
    const run = f.day?.bus ?? null;
    if (!b?.route && !run?.route) return { answer: `${name} is not on a bus route.`, sources: [SRC.bus] };
    const zone = f.zone?.zone ? 'Your My Bus Zone is set.' : 'You have not set a My Bus Zone yet (Settings, Bus).';
    if (b?.trip_status === 'running' || run?.trip_status === 'running') {
      const late = b?.delay_minutes ?? run?.delay_minutes;
      return { answer: `The bus is on its way on ${b?.route ?? run?.route}${late ? `, running ${plural(late, 'minute')} late` : ''}. Open the Bus screen for the live map. ${zone}`,
        key: { text: late ? `${late} min late` : 'On its way', band: late ? 'watch' : 'good' }, sources: [SRC.bus] };
    }
    const next = run?.departs ? ` Next run: ${run.route} at ${hhmm(run.departs)}.` : '';
    return { answer: `No bus trip is running for ${name} right now.${next} Stop: ${b?.stop ?? 'not set'}. ${zone}`, key: { text: 'Not running' }, sources: [SRC.bus] };
  }
  if (intent === 'explain') {
    const t = topic ?? null;
    if (!t) return { answer: 'In this test version I can explain the topics on your child\'s marks, such as Fractions, Grammar or Forces. Ask, for example, "Explain fractions simply".', sources: [SRC.progress(term)] };
    return { answer: t.explain, sources: [{ label: `${t.subject}, ${t.name}`, route: '/marks' }] };
  }
  if (intent === 'draft_message') {
    const low = subs[0];
    const about = low ? `${name}'s progress in ${low.subject}` : `${name}'s progress`;
    const text = `Good day,\n\nI am writing about ${about}. Could you let me know how ${name} is getting on and how we can help at home?\n\nThank you,\n${f.first_name}`;
    return { answer: 'Here is a draft. Check it, change anything you like, then tap Send yourself. Nothing is sent until you do.',
      draft: { kind: 'message', text, target: '/messages/new', for: name }, sources: low ? [SRC.progress(term)] : [] };
  }
  return { answer: OFF_TOPIC.parent, sources: [], refused: 'off_topic' };
}

export function studentAnswer(intent: Intent, f: StudentFacts, question: string, topic: Topic | null): Answer {
  if (intent === 'homework') {
    const due = f.homework.filter((h) => !h.done).sort((a, b) => a.due_on.localeCompare(b.due_on));
    if (!due.length) return { answer: 'Nothing is due right now.', key: { text: '0 due', band: 'good' }, sources: [SRC.homework] };
    return { answer: `${plural(due.length, 'thing')} due: ${due.slice(0, 5).map((h) => `${h.title}${h.subject ? ` (${h.subject})` : ''}, ${longDay(h.due_on)}`).join('; ')}.`,
      key: { text: `${due.length} due`, band: due.length > 3 ? 'watch' : 'good' }, sources: [SRC.homework] };
  }
  if (intent === 'timetable') {
    if (!f.lessons.length) return { answer: 'No lessons are on your timetable today.', sources: [SRC.timetable] };
    return { answer: `Your lessons: ${f.lessons.map((l) => `${hhmm(l.starts_at)} ${l.subject}${l.room ? `, ${l.room}` : ''}`).join('; ')}.`,
      key: { text: plural(f.lessons.length, 'lesson') }, sources: [SRC.timetable] };
  }
  const subs = subjectsSorted(f.progress);
  const term = f.progress?.term?.name ?? null;
  if (intent === 'quiz') {
    const t = topic ?? topicFromWeakest(f.progress);
    if (!t) return { answer: 'I could not find a topic to quiz you on yet. Try "Quiz me on fractions".', sources: [] };
    const weak = subs.find((s) => s.subject === t.subject);
    return {
      answer: `Quick quiz on ${t.name}${weak ? ` (your ${t.subject} average is ${pct(weak.average)})` : ''}. Try each one, then tap to check.`,
      key: weak ? { text: `${t.subject} ${pct(weak.average)}`, percent: weak.average, kind: 'grade' } : undefined,
      quiz: t.quiz, sources: weak ? [SRC.progress(term)] : [],
    };
  }
  if (intent === 'tutor') {
    const t = topic ?? null;
    if (!t) return { answer: 'Tell me the topic and I will guide you step by step, for example "Help me add fractions". I will not just give you the answer; we will work it out together.', sources: [] };
    return { answer: `Let's work through ${t.name.toLowerCase()} together. I will guide you; you find the answer.`, steps: t.tutor, sources: [] };
  }
  return { answer: OFF_TOPIC.student, sources: [], refused: 'off_topic' };
}

function topicFromWeakest(p: Progress | null | undefined): Topic | null {
  return topicNamed(weakestTopic(p));
}

const SUBJECT_WORDS: [RegExp, string][] = [
  [/\bmath(s|ematics)?\b/i, 'Mathematics'], [/\benglish\b/i, 'English Language'], [/\bintegrated science\b|\bscience\b/i, 'Science'],
  [/\b(it|ict|information technology|computers?)\b/i, 'Information Technology'], [/\bsocial studies\b/i, 'Social Studies'], [/\bp\.?e\.?\b|physical education/i, 'Physical Education'],
];
export function subjectAsked(question: string, known: string[]): string | null {
  for (const [re, word] of SUBJECT_WORDS) {
    if (!re.test(question)) continue;
    const exact = known.find((k) => k === word) ?? known.find((k) => k.toLowerCase().includes(word.toLowerCase()));
    return exact ?? word;
  }
  return null;
}
function pupilAsked(question: string, students: PupilFacts[]): PupilFacts | null {
  const q = question.toLowerCase();
  return students.find((s) => q.includes(s.name.toLowerCase()))
    ?? students.find((s) => new RegExp(`\\b${s.name.split(' ')[0]!.toLowerCase()}\\b`).test(q)) ?? null;
}

export function teacherAnswer(intent: Intent, f: TeacherFacts, question: string, topic: Topic | null, cut: Cutoffs = DEFAULT_CUT): Answer {
  const term = f.term?.name ?? null;
  if (intent === 'absences') {
    const n = Number(/(\d+)\s*\+?\s*(?:or more\s*)?days?/i.exec(question)?.[1] ?? 3);
    const who = f.students.filter((s) => s.absent_days >= n).sort((a, b) => b.absent_days - a.absent_days);
    if (!who.length) return { answer: `No pupil in your classes has missed ${n} or more days this term.`, key: { text: '0 pupils', band: 'good' }, sources: [SRC.register(term)] };
    return { answer: `${plural(who.length, 'pupil')} missed ${n} or more days this term: ${who.slice(0, 10).map((s) => `${s.name} (${s.class}), ${plural(s.absent_days, 'day')}`).join('; ')}${more(who.length, 10)}.`,
      key: { text: plural(who.length, 'pupil'), band: 'support' }, sources: [SRC.register(term)] };
  }
  if (intent === 'below') {
    const limit = Number(/(\d{1,3})\s*%/.exec(question)?.[1] ?? cut.watch);
    const known = [...new Set(f.students.flatMap((s) => s.subjects.map((x) => x.subject)))];
    const subject = subjectAsked(question, known);
    if (subject && !known.includes(subject)) return { answer: `There are no ${subject} marks for your classes this term, so I cannot say.`, sources: [SRC.marks(term)] };
    const rows = f.students.flatMap((s) => s.subjects.filter((x) => (!subject || x.subject === subject) && x.average < limit).map((x) => ({ s, x })))
      .sort((a, b) => a.x.average - b.x.average);
    const what = subject ? ` in ${subject}` : '';
    if (!rows.length) return { answer: `No pupil in your classes is below ${limit}%${what} this term.`, key: { text: '0 pupils', band: 'good' }, sources: [SRC.marks(term)] };
    const pupils = new Set(rows.map((r) => r.s.name)).size;
    return { answer: `${plural(pupils, 'pupil')} below ${limit}%${what}: ${rows.slice(0, 12).map((r) => `${r.s.name} (${r.s.class}) ${subject ? '' : `${r.x.subject} `}${pct(r.x.average)}`).join('; ')}${more(rows.length, 12)}.`,
      key: { text: plural(pupils, 'pupil'), band: 'support' }, sources: [SRC.marks(term)] };
  }
  if (intent === 'report_comment' || intent === 'parent_note') {
    const p = pupilAsked(question, f.students);
    if (!p) return { answer: 'Which pupil? Ask, for example, "Draft a report card comment for Tyrese". I can only write about pupils in your own classes.', sources: [] };
    const first = p.name.split(' ')[0]!;
    const subs = [...p.subjects].sort((a, b) => b.average - a.average);
    const best = subs[0];
    const low = subs[subs.length - 1];
    const absent = p.absent_days > 0 ? ` ${first} has missed ${plural(p.absent_days, 'day')} this term.` : ' Attendance has been very good this term.';
    if (intent === 'report_comment') {
      const text = !best
        ? `${first} has no marks on record this term yet.${absent}`
        : `${first} is averaging ${pct(best.average)} in ${best.subject}${low && low !== best ? ` and ${pct(low.average)} in ${low.subject}` : ''} this term.${absent} ${bandOf(low?.average ?? best.average, cut) === 'support' ? `With regular practice at home, especially in ${low?.subject ?? best.subject}, ${first} can improve next term.` : `${first} should keep up the good work.`}`;
      return { answer: 'Here is a draft comment. Check it and change anything, then save it yourself on the Report cards screen. Nothing is saved until you do.',
        draft: { kind: 'report_comment', text, target: '/report', for: p.name }, sources: [SRC.marks(term), SRC.register(term)] };
    }
    const text = `Good day,\n\nI would like to share an update on ${first}.${best ? ` ${first} is averaging ${pct(low?.average ?? best.average)} in ${low?.subject ?? best.subject} this term.` : ''}${absent} Please let me know if you would like to meet.\n\nKind regards,\n${f.first_name}`;
    return { answer: 'Here is a draft note. Check it, then tap Send yourself. Nothing is sent until you do.',
      draft: { kind: 'message', text, target: '/messages/new', for: p.name }, sources: [SRC.marks(term), SRC.register(term)] };
  }
  if (intent === 'quiz') {
    const t = topic;
    if (!t) return { answer: 'Which topic? Ask, for example, "Make a quiz on fractions".', sources: [] };
    const text = `${t.name} quiz\n\n${t.quiz.map((x, i) => `${i + 1}. ${x.q}`).join('\n')}\n\nAnswers: ${t.quiz.map((x, i) => `${i + 1}. ${x.a}`).join('; ')}`;
    return { answer: `Here is a short ${t.name.toLowerCase()} quiz you can copy.`, draft: { kind: 'quiz', text, target: null }, sources: [] };
  }
  return { answer: OFF_TOPIC.teacher, sources: [], refused: 'off_topic' };
}

export function adminAnswer(intent: Intent, f: AdminFacts): Answer {
  const cutA = f.cutoffs?.attendance ?? DEFAULT_CUT;
  if (intent === 'attendance_today') {
    const t = f.today;
    if (!t) return { answer: 'I could not read today\'s attendance.', sources: [SRC.attendanceToday] };
    if (!t.registers_taken) return { answer: `No registers have been taken yet today (0 of ${plural(t.classes, 'class', 'classes')}).`, key: { text: 'No registers yet', band: 'watch' }, sources: [SRC.attendanceToday] };
    const marked = t.present + t.late + t.absent + t.excused;
    return { answer: `${t.present} present, ${t.late} late, ${t.absent} absent and ${t.excused} excused, from ${t.registers_taken} of ${plural(t.classes, 'class', 'classes')}' registers.`,
      key: { text: `${t.absent} absent`, band: marked && t.absent / marked > 0.1 ? 'support' : t.absent ? 'watch' : 'good' }, sources: [SRC.attendanceToday] };
  }
  if (intent === 'early_warning') {
    const w = f.warning;
    const n = w?.students.length ?? 0;
    if (!n) return { answer: 'No pupils are on the early warning list.', key: { text: '0 pupils', band: 'good' }, sources: [SRC.warning(w?.term?.name)] };
    return { answer: `${plural(n, 'pupil')} on the early warning list. First ${Math.min(n, 5)}: ${w!.students.slice(0, 5).map((s) => `${s.name} (${s.class}): ${s.reasons[0] ?? ''}`).join(' ')}`,
      key: { text: plural(n, 'pupil'), band: 'support' }, sources: [SRC.warning(w!.term?.name)] };
  }
  if (intent === 'bus') {
    const b = f.buses?.buses ?? [];
    if (!b.length) return { answer: 'Your school has no buses set up.', sources: [SRC.buses] };
    const active = b.filter((x) => x.active);
    const lines = active.map((x) => `${x.name}: ${x.position_at ? 'reporting its position' : x.tracker ? (x.tracker.last_report_at ? 'tracker reported earlier' : 'tracker has not reported yet') : 'no tracker'}`);
    return { answer: `${plural(active.length, 'bus', 'buses')} in service. ${lines.join('; ')}.`, key: { text: plural(active.length, 'bus', 'buses') }, sources: [SRC.buses] };
  }
  if (intent === 'trends') {
    const t = f.trend ?? [];
    if (!t.length) return { answer: 'There are no registers yet, so there is no trend to show.', sources: [SRC.trend] };
    const last = t[t.length - 1]!;
    const prev = t.length > 1 ? t[t.length - 2]! : null;
    const dir = !prev ? '' : last.percent > prev.percent ? ` Up from ${pct(prev.percent)} the week before.` : last.percent < prev.percent ? ` Down from ${pct(prev.percent)} the week before.` : ' The same as the week before.';
    return { answer: `Attendance in the week of ${longDay(last.week_of)} was ${pct(last.percent)}.${dir} Weeks on record: ${t.map((w) => pct(w.percent)).join(', ')}.`,
      key: { text: pct(last.percent), percent: last.percent, kind: 'attendance', band: bandOf(last.percent, cutA) }, sources: [SRC.trend] };
  }
  return { answer: OFF_TOPIC.school_admin, sources: [], refused: 'off_topic' };
}
