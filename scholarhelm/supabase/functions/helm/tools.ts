// Helm AI - Stage 3, Part 3: the tools (owner's all-in-one prompt, Friday 1 January 2027).
//
// Each tool is a small, named job with: a description, its inputs, the roles that may use it, and a
// risk ('read' answers at once; 'low' and 'high' change something, so they are only ever proposed,
// shown on a glass confirm card, and run after the person taps Confirm). Every tool:
//   - reads with the person's own sign-in (deps.rpc / deps.rest with their token; no service key),
//   - checks the child, class or school is theirs before proposing, and again before running,
//   - runs the app's own existing function for the job (submit_absence_note, book_meeting, give_merit,
//     post_notice ...), so that function's rules, rate limit and audit log apply exactly as if the person
//     had used the screen.
// In demo mode `match` picks the tool from the question with plain rules. Stage 5 (the super agent)
// keeps this registry and the same propose -> confirm -> receipt flow, and lets the model choose a
// tool by its name, description and inputs instead; `match` then stays as the offline fallback.
import { todayLine } from './identity.ts';
import { calendarAdd, prepareTomorrow, watch, weekPlan } from './agent.ts';
import type { RpcResult } from '../_shared/http.ts';
import type { ActionCard, Answer, CardField, ChildRow, Homework, Progress, Receipt, Role, Source } from './rules.ts';
import type { HelmContext } from './identity.ts';

export type Risk = 'read' | 'low' | 'high';

export interface ToolDeps {
  rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => Promise<RpcResult<T>>;
  rest: <T>(path: string, token: string) => Promise<T | null>;
}
export interface Pupil { student_id: string; name: string; class: string }
export interface ToolEnv {
  deps: ToolDeps;
  token: string;
  school: string;
  role: Role;
  context: HelmContext;
  /** Parents: their own children at this school (already filtered by the database's row rules). */
  kids: ChildRow[];
  /** Parents: the child picked on Home, if any. */
  selected: string | null;
  /** Students: their own record and homework. */
  me?: { id: string; first_name: string } | null;
  homework?: Homework[];
  day: string;
  now: Date;
  /** Part 8: what this person asked Helm AI to remember (their own notes only). */
  memory?: string[];
}
/** A proposal: what the confirm card will show, and exactly what will be done (stored server-side). */
export interface Proposal { title: string; lines: string[]; payload: Record<string, unknown>; confirm?: string; fields?: CardField[]; note?: string; link?: Source }
export type Prepared = { propose: Proposal } | { answer: Answer };
export type Done = { ok: true; receipt: Receipt; link?: Source } | { ok: false; error: string };

export interface Tool {
  name: string;
  description: string;
  /** The inputs the tool takes (for the docs, the evals and, in Stage 5, the model's tool list). */
  inputs: Record<string, string>;
  roles: Role[];
  risk: Risk;
  /** Demo router: does this question ask for this tool? Returns the inputs found, or null. */
  match: (question: string, env: ToolEnv) => Record<string, unknown> | null;
  /** Read tools answer here; write tools propose. Ownership is checked here. */
  prepare: (args: Record<string, unknown>, env: ToolEnv) => Promise<Prepared>;
  /** Write tools only: run after Confirm, with what was stored at propose (and the card's fields). */
  execute?: (payload: Record<string, unknown>, fields: Record<string, string | boolean>, env: ToolEnv) => Promise<Done>;
}

// ---------------------------------------------------------------------------------------------
// Dates and times, in Jamaica (UTC-5 all year: Jamaica does not change the clocks).
// ---------------------------------------------------------------------------------------------
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** Every day named in the text, in order ("today", "tomorrow", "Friday", "8 January", "8/1"). */
export function daysIn(text: string, today: string): string[] {
  const out: { at: number; day: string }[] = [];
  const t = text.toLowerCase();
  for (const m of t.matchAll(/\b(today|tonight|this morning|this afternoon)\b/g)) out.push({ at: m.index!, day: today });
  for (const m of t.matchAll(/\b(tomorrow|tmrw|tmr|tomorra)\b/g)) out.push({ at: m.index!, day: addDays(today, 1) });
  for (const m of t.matchAll(/\byesterday\b/g)) out.push({ at: m.index!, day: addDays(today, -1) });
  // Short forms only where they cannot be an ordinary word ("sat" and "sun" must be spelt out).
  for (const m of t.matchAll(/\b(sunday|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thu|friday|fri|saturday)\b/g)) {
    const w = WEEKDAYS.findIndex((d) => d.startsWith(m[1]!.slice(0, 3)));
    let n = (w - weekdayOf(today) + 7) % 7;
    if (n === 0) n = 7; // "Friday" said on a Friday means next Friday ("today" is said as today)
    out.push({ at: m.index!, day: addDays(today, n) });
  }
  for (const m of t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/g)) {
    const month = MONTHS.findIndex((x) => x.startsWith(m[2]!.slice(0, 3)));
    let year = Number(today.slice(0, 4));
    const iso = (y: number) => `${y}-${String(month + 1).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`;
    if (iso(year) < addDays(today, -1)) year++;
    if (!Number.isNaN(Date.parse(iso(year)))) out.push({ at: m.index!, day: iso(year) });
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.day);
}
/** "at 5 pm", "5:30pm", "at 7" (morning) -> "17:00". Null when no time is said. */
export function timeIn(text: string): string | null {
  const m = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/i.exec(text) ?? /\bat\s+(\d{1,2})(?::(\d{2}))?\b/i.exec(text);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const ap = (m[3] ?? '').toLowerCase();
  if (ap.startsWith('p') && h < 12) h += 12;
  if (ap.startsWith('a') && h === 12) h = 0;
  // Stage 4: "at 3" with no am or pm means the afternoon (nobody means 3 in the morning at school).
  if (!ap && h >= 1 && h <= 6) h += 12;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
export const jamaicaTime = (day: string, hhmm: string) => `${day}T${hhmm}:00-05:00`;
export function longDay(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date(`${iso.slice(0, 10)}T12:00:00Z`));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`;
}
/** "8:02 am", Jamaica time. */
export function clock(at: Date | string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit', hour12: true })
    .format(typeof at === 'string' ? new Date(at) : at).replace(/\s?AM$/i, ' am').replace(/\s?PM$/i, ' pm');
}
const jmd = (n: number) => `J$${Math.round(n).toLocaleString('en-US')}`;
const has = (re: RegExp) => (q: string) => re.test(q);

async function read<T>(p: Promise<RpcResult<T>>): Promise<T | null> {
  const r = await p.catch(() => null);
  return r && r.ok ? r.data : null;
}
/** A read-only database function, with the person's own token; null when it fails. */
export const readRpc = <T>(env: ToolEnv, fn: string, args: Record<string, unknown>) => read(env.deps.rpc<T>(fn, args, env.token));
function failed(r: RpcResult<unknown>): string {
  return r.detail && r.detail.length > 3 ? r.detail : r.code === 'not_allowed' ? 'That is not allowed for your account.' : 'It could not be done just now. Please try again.';
}

// ---------------------------------------------------------------------------------------------
// Who: a parent's own child, a teacher's own pupil. Anyone else gets a locked card (Part 4).
// ---------------------------------------------------------------------------------------------
export const NOT_YOUR_CHILD: Answer = { answer: 'Not your child. I can only help with your own children.', sources: [], refused: 'other_student', locked: 'child' };
export const NOT_YOUR_CLASS: Answer = { answer: 'Not your class. I can only help with pupils in your own classes.', sources: [], refused: 'other_class', locked: 'class' };
export const NOT_YOUR_SCHOOL: Answer = { answer: 'Not your school. I can only help with your own school.', sources: [], refused: 'other_school', locked: 'school' };

/** The child a parent means: named in the question, else the one picked on Home, else the only one. */
export function childFor(q: string, env: ToolEnv): ChildRow | 'which' | null {
  const lower = q.toLowerCase();
  const named = env.kids.filter((k) => new RegExp(`\\b${k.first_name.toLowerCase()}\\b`).test(lower));
  if (named.length === 1) return named[0]!;
  if (named.length > 1) return 'which';
  if (env.selected) { const k = env.kids.find((x) => x.id === env.selected); if (k) return k; }
  if (env.kids.length === 1) return env.kids[0]!;
  return env.kids.length ? 'which' : null;
}
export const whichChild = (env: ToolEnv): Answer => ({ answer: `Which child is this for? Say their name: ${env.kids.map((k) => k.first_name).join(' or ')}.`, sources: [], agent: true });
export const noChild: Answer = { answer: 'There is no child linked to your account at this school yet.', sources: [], agent: true };

async function pupils(env: ToolEnv): Promise<Pupil[]> {
  return (await read(env.deps.rpc<Pupil[]>('my_pupils', {}, env.token))) ?? [];
}
function pupilNamed(q: string, list: Pupil[]): Pupil[] {
  const lower = q.toLowerCase();
  const full = list.filter((p) => lower.includes(p.name.toLowerCase()));
  if (full.length) return full;
  return list.filter((p) => new RegExp(`\\b${p.name.split(' ')[0]!.toLowerCase()}\\b`).test(lower));
}

/** The words after "because", "as", "saying" or a colon: the person's own reason or message. */
function saidPart(q: string, words: RegExp): string {
  const m = words.exec(q);
  return m ? q.slice(m.index + m[0].length).trim().replace(/^[,:;\s-]+/, '').replace(/[.\s]+$/, '') : '';
}
const sentence = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.') : s);

// ---------------------------------------------------------------------------------------------
// The tools.
// ---------------------------------------------------------------------------------------------
const absenceNote: Tool = {
  name: 'absence_note',
  description: 'Send an absence or sick note for the parent\'s own child to the school (the form teacher sees it).',
  inputs: { child: 'first name of the parent\'s own child', from: 'first day away', to: 'last day away', reason: 'why, in the parent\'s words' },
  roles: ['parent'], risk: 'low',
  match: (q) => (/\b(absence|absent|sick|ill|off sick|not coming|won'?t be (in|at school)|stay(ing)? home|doctor)\b/i.test(q)
    && /\b(note|send|tell|let .* know|report|write|excuse)\b/i.test(q) ? {} : null),
  async prepare(_a, env) {
    const q = String(_a.question ?? '');
    const child = childFor(q, env);
    if (child === 'which') return { answer: whichChild(env) };
    if (!child) return { answer: noChild };
    const days = daysIn(q, env.day);
    const from = days[0] ?? env.day;
    const to = days[days.length - 1] ?? from;
    const who = ['he', 'she', 'they', child.first_name.toLowerCase().replace(/[^a-z'-]/g, '')].join('|');
    // "Kemar is sick today, tell his teacher": the reason is only the first clause, without the day words.
    const own = (new RegExp(`\\b(${who})\\s+(has|have|is|are|was|were|got)\\b.*$`, 'i').exec(q)?.[0] ?? '')
      .split(/\s*(?:[,;]|\b(?:and|then|so|please)\b)\s*/i)[0]!.replace(/\s*\b(today|tomorrow|this morning)\b/gi, '').trim();
    const reason = saidPart(q, /\b(because|since|reason:?)\b/i) || own.replace(/[.\s]+$/, '') || (/\b(sick|ill|fever|flu|cold|unwell|vomit)/i.test(q) ? 'Unwell' : '');
    const contacts = (await read(env.deps.rpc<{ name: string; detail: string }[]>('message_contacts', { p_student_id: child.id }, env.token))) ?? [];
    const form = contacts.find((c) => /form teacher/i.test(c.detail));
    return { propose: {
      title: `Absence note for ${child.first_name}`,
      lines: [from === to ? longDay(from) : `${longDay(from)} to ${longDay(to)}`, form ? `To: ${form.name} (form teacher)` : 'To: the school'],
      payload: { student_id: child.id, child: child.first_name, from, to, teacher: form?.name ?? null },
      fields: [{ name: 'reason', label: 'Reason', kind: 'text', value: sentence(reason), required: true }],
      confirm: 'Send note',
      note: 'To add a photo of a doctor\'s note, use Attendance instead.',
      link: { label: 'Attendance', route: '/attendance' },
    } };
  },
  async execute(p, f, env) {
    if (!env.kids.some((k) => k.id === p.student_id)) return { ok: false, error: NOT_YOUR_CHILD.answer };
    const reason = String(f.reason ?? '').trim();
    if (reason.length < 3) return { ok: false, error: 'Add a few words about why.' };
    const r = await env.deps.rpc<string>('submit_absence_note', { p_student_id: p.student_id, p_from: p.from, p_to: p.to, p_reason: reason.slice(0, 1000), p_photo_path: null }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    return { ok: true, receipt: { text: `Absence note sent to ${p.teacher ? `${p.teacher} (form teacher)` : 'the school'}`, at: clock(env.now), link: { label: 'Attendance', route: '/attendance' } } };
  },
};

interface Slip { slip_id: string; student_id: string; child: string; child_full: string; title: string; event_on: string; reply_by: string; can_answer: boolean; answer: boolean | null }
const permissionSlip: Tool = {
  name: 'permission_slip',
  description: 'Answer (sign) a permission slip for the parent\'s own child: yes or no, with the parent\'s typed full name.',
  inputs: { child: 'first name', slip: 'words from the trip or activity title', answer: 'yes or no' },
  roles: ['parent'], risk: 'high',
  match: (q) => (/\b(permission|slip|consent form|trip form)\b/i.test(q) && /\b(sign|answer|agree|allow|yes|no|say|give)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const child = childFor(q, env);
    if (child === 'which') return { answer: whichChild(env) };
    if (!child) return { answer: noChild };
    const slips = ((await read(env.deps.rpc<Slip[]>('family_permission_slips', {}, env.token))) ?? []).filter((s) => s.student_id === child.id && s.can_answer);
    if (!slips.length) return { answer: { answer: `There is no permission slip waiting for ${child.first_name}.`, sources: [{ label: 'Permission slips', route: '/forms' }], agent: true } };
    const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const slip = slips.find((s) => words.some((w) => s.title.toLowerCase().includes(w))) ?? slips[0]!;
    const yes = !/\b(no|not|don'?t|do not|decline|refuse)\b/i.test(q);
    return { propose: {
      title: `Permission slip: ${slip.title}`,
      lines: [`${child.first_name} · ${longDay(slip.event_on)}`, `Your answer: ${yes ? 'Yes, they may go' : 'No, they may not go'}`, `Answer by ${longDay(slip.reply_by)}`],
      payload: { slip_id: slip.slip_id, student_id: child.id, yes, title: slip.title, child: child.first_name },
      fields: [
        { name: 'signed_name', label: 'Type your full name to sign', kind: 'name', required: true },
        { name: 'declared', label: `I am the parent or guardian of ${slip.child_full}.`, kind: 'check', required: true },
      ],
      confirm: yes ? 'Sign and send' : 'Send answer',
    } };
  },
  async execute(p, f, env) {
    if (!env.kids.some((k) => k.id === p.student_id)) return { ok: false, error: NOT_YOUR_CHILD.answer };
    const r = await env.deps.rpc('answer_permission_slip', { p_slip: p.slip_id, p_student: p.student_id, p_yes: p.yes === true,
      p_signed_name: String(f.signed_name ?? '').trim(), p_signature: null, p_declared: f.declared === true, p_note: null }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    return { ok: true, receipt: { text: `Permission slip ${p.yes ? 'signed' : 'answered'} for ${p.child}: ${p.title}`, at: clock(env.now), link: { label: 'Permission slips', route: '/forms' } } };
  },
};

interface Slot { slot_id: string; student_id: string; child: string; teacher: string; starts_at: string; minutes: number; place: string | null }
const bookMeeting: Tool = {
  name: 'book_meeting',
  description: 'Book one of the free parent-teacher meeting slots for the parent\'s own child.',
  inputs: { child: 'first name', day: 'a day, optional', time: 'a time, optional' },
  roles: ['parent'], risk: 'low',
  match: (q) => (/\b(book|make|get|set up|arrange)\b.*\b(meeting|appointment|slot)\b|\bmeet (the|with) (teacher|form teacher)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const child = childFor(q, env);
    if (child === 'which') return { answer: whichChild(env) };
    if (!child) return { answer: noChild };
    const free = ((await read(env.deps.rpc<{ free?: Slot[] }>('family_meetings', {}, env.token)))?.free ?? []).filter((s) => s.student_id === child.id);
    if (!free.length) return { answer: { answer: `There are no free meeting slots for ${child.first_name}'s teachers right now.`, sources: [{ label: 'Meetings', route: '/meetings' }], agent: true } };
    const day = daysIn(q, env.day)[0];
    const time = timeIn(q);
    const jmDay = (s: Slot) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Jamaica' }).format(new Date(s.starts_at));
    const slot = free.find((s) => (!day || jmDay(s) === day) && (!time || clock(s.starts_at) === clock(jamaicaTime(jmDay(s), time)))) ?? free.find((s) => !day || jmDay(s) === day) ?? free[0]!;
    return { propose: {
      title: `Meeting with ${slot.teacher}`,
      lines: [`${longDay(jmDay(slot))}, ${clock(slot.starts_at)} (${slot.minutes} minutes)`, `About ${child.first_name}${slot.place ? ` · ${slot.place}` : ''}`],
      payload: { slot_id: slot.slot_id, student_id: child.id, teacher: slot.teacher, starts_at: slot.starts_at },
      confirm: 'Book meeting',
    } };
  },
  async execute(p, _f, env) {
    if (!env.kids.some((k) => k.id === p.student_id)) return { ok: false, error: NOT_YOUR_CHILD.answer };
    const r = await env.deps.rpc('book_meeting', { p_slot: p.slot_id, p_student: p.student_id, p_note: null }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Jamaica' }).format(new Date(String(p.starts_at)));
    return { ok: true, receipt: { text: `Meeting booked with ${p.teacher}, ${longDay(day)} at ${clock(String(p.starts_at))}`, at: clock(env.now), link: { label: 'Meetings', route: '/meetings' },
      // Part 8: a smart reminder, offered after Confirm (it is its own card, so nothing is set without a tap).
      followUp: `Remind me about the meeting with ${p.teacher} on ${longDay(day)} at 7:00 am` } };
  },
};

const busAlerts: Tool = {
  name: 'bus_zone',
  description: 'Switch My Bus Zone alerts on or off, or change the alert distance (radius) of the zone already set on the Map.',
  inputs: { on: 'true to switch on, false to switch off', radius_m: 'alert distance in metres (100 to 3000), optional' },
  roles: ['parent'], risk: 'low',
  match: (q) => (/\b(bus)\b/i.test(q) && /\b(zone|alert|alerts|notif\w*|radius|tracking)\b/i.test(q) && /\b(on|off|stop|start|turn|switch|set|change|radius|metres?|meters?|km)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const now = await read(env.deps.rpc<{ zone: { lat: number; lng: number; radius_m: number; bus_id: string | null } | null; tracking_on: boolean }>('my_bus_settings', {}, env.token));
    const m = /(\d+(?:\.\d+)?)\s*(km|kilomet\w*|m\b|metres?|meters?)/i.exec(q);
    const radius = m ? Math.round(Number(m[1]) * (/^k/i.test(m[2]!) ? 1000 : 1)) : null;
    if (radius !== null) {
      if (!now?.zone) return { answer: { answer: 'You have not set a My Bus Zone yet. Set it on the Map first, then I can change its distance.', sources: [{ label: 'Map', route: '/map' }], agent: true } };
      if (radius < 100 || radius > 3000) return { answer: { answer: 'The alert distance can be from 100 metres to 3 kilometres.', sources: [], agent: true } };
      return { propose: { title: 'Change My Bus Zone distance', lines: [`Alert me when the bus is within ${radius.toLocaleString('en-US')} metres of home`, `Now: ${now.zone.radius_m.toLocaleString('en-US')} metres`],
        payload: { radius_m: radius, lat: now.zone.lat, lng: now.zone.lng, bus_id: now.zone.bus_id }, confirm: 'Change distance' } };
    }
    const on = !/\b(off|stop|turn off|switch off|disable|no more)\b/i.test(q);
    return { propose: { title: on ? 'Switch on bus alerts' : 'Switch off bus alerts', lines: [on ? 'You will be told when the bus is near home.' : 'You will not be told when the bus is near home. You can switch it back on at any time.'],
      payload: { on }, confirm: on ? 'Switch on' : 'Switch off' } };
  },
  async execute(p, _f, env) {
    const r = typeof p.radius_m === 'number'
      ? await env.deps.rpc('set_my_bus_zone', { p_lat: p.lat, p_lng: p.lng, p_radius_m: p.radius_m, p_bus_id: p.bus_id ?? null }, env.token)
      : await env.deps.rpc('set_bus_tracking', { p_on: p.on === true }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    const text = typeof p.radius_m === 'number' ? `My Bus Zone distance set to ${Number(p.radius_m).toLocaleString('en-US')} metres` : p.on ? 'Bus alerts switched on' : 'Bus alerts switched off';
    return { ok: true, receipt: { text, at: clock(env.now), link: { label: 'Bus settings', route: '/settings#bus' } } };
  },
};

const reminder: Tool = {
  name: 'reminder',
  description: 'Set a reminder for the person (a parent, student, teacher or admin), or add something to a student\'s planner or study reminders.',
  inputs: { what: 'what to be reminded about', day: 'when (today, tomorrow, a weekday or a date)', time: 'a time, optional (7:00 am if not said)', kind: 'reminder, planner or study' },
  roles: ['parent', 'student', 'teacher', 'school_admin'], risk: 'low',
  match: (q, env) => (/\bremind (me|us)\b|\bset (a |an )?(study )?reminder\b|\breminder (to|for)\b/i.test(q)
    || (env.role === 'student' && /\b(add|put)\b.*\b(planner|plan)\b/i.test(q)) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const planner = env.role === 'student' && /\bplanner\b/i.test(q);
    const study = /\b(study|revis\w*|revision)\b/i.test(q);
    let what = saidPart(q, /\bremind (me|us)( to| about| that)?\b|\breminder (to|for|about)\b|\bset (a |an )?(study )?reminder( to| for)?\b/i) || q;
    let day = daysIn(q, env.day)[0] ?? null;
    if (planner) {
      // "Add my maths homework to my planner": the homework's own title and due date.
      const stem = (w: string) => w.replace(/s$/, '');
      const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 3 && !['homework', 'planner', 'please', 'into', 'with'].includes(w)).map(stem);
      const open = (env.homework ?? []).filter((h) => !h.done);
      const hw = open.find((h) => words.some((w) => `${h.subject} ${h.title}`.toLowerCase().includes(w))) ?? open[0];
      if (hw) { what = `${hw.subject}: ${hw.title}`; day = day ?? String(hw.due_on ?? '').slice(0, 10) ?? null; }
      else what = saidPart(q, /\b(add|put)\b/i).replace(/\b(to|in|into) my planner\b/i, '').trim() || what;
    }
    what = what.replace(/\b(on|by|this|next)?\s*(today|tomorrow|tmrw|(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?)\b/gi, '')
      .replace(/\bat\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi, '').replace(/\s{2,}/g, ' ').trim().replace(/[.,;\s]+$/, '');
    // No day said: today if a time was said and it is still ahead today ("at 3", asked at 1 pm), else tomorrow.
    const said = timeIn(q);
    if (!day) day = said && new Date(jamaicaTime(env.day, said)).getTime() > env.now.getTime() ? env.day : addDays(env.day, 1);
    const time = said ?? '07:00';
    const kind = planner ? 'planner' : study ? 'study' : 'reminder';
    return { propose: {
      title: planner ? 'Add to your planner' : study ? 'Set a study reminder' : 'Set a reminder',
      lines: [sentence(what), `${longDay(day)}, ${clock(jamaicaTime(day, time))}`],
      payload: { kind, title: sentence(what).slice(0, 160), due: jamaicaTime(day, time) },
      confirm: planner ? 'Add to planner' : 'Set reminder',
    } };
  },
  async execute(p, _f, env) {
    const r = await env.deps.rpc('helm_reminder_add', { p_school: env.school, p_kind: p.kind, p_title: p.title, p_due: p.due }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    const day = String(p.due).slice(0, 10);
    const what = p.kind === 'planner' ? 'Added to your planner' : 'Reminder set';
    return { ok: true, receipt: { text: `${what} for ${longDay(day)} at ${clock(String(p.due))}`, at: clock(env.now), link: { label: 'Reminders', route: '/settings#helm' } } };
  },
};

const MERIT_REASONS: [RegExp, string, string][] = [
  [/\bhelp\w*/i, 'helping_others', 'Helping others'], [/\beffort|tried|trying|hard work/i, 'big_effort', 'Big effort'],
  [/\bconduct|behaviou?r|polite|manners/i, 'good_conduct', 'Good conduct'], [/\blead\w*/i, 'leadership', 'Leadership'],
  [/\bimprov\w*/i, 'most_improved', 'Most improved'], [/./, 'excellent_work', 'Excellent work'],
];
const merit: Tool = {
  name: 'merit',
  description: 'Give a merit (Spotlight) to a pupil in the teacher\'s own classes, with one of the school\'s merit reasons.',
  inputs: { pupil: 'the pupil\'s name', points: '1 to 5', reason: 'excellent work, big effort, helping others, good conduct, leadership or most improved' },
  roles: ['teacher'], risk: 'low',
  match: (q) => (/\b(merit|spotlight|house points?|points? to)\b/i.test(q) && /\b(give|award|add)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const list = await pupils(env);
    const found = pupilNamed(q, list);
    if (!found.length) return { answer: NOT_YOUR_CLASS };
    if (found.length > 1) return { answer: { answer: `Which pupil? ${found.map((p) => `${p.name} (${p.class})`).join(', ')}.`, sources: [], agent: true } };
    const p = found[0]!;
    const points = Math.min(5, Math.max(1, Number(/(\d)\s*(merit|point)/i.exec(q)?.[1] ?? 1)));
    const [, reason, label] = MERIT_REASONS.find(([re]) => re.test(q))!;
    return { propose: { title: `Merit for ${p.name}`, lines: [`${p.class} · ${points} point${points === 1 ? '' : 's'}`, `Reason: ${label}`],
      payload: { student_id: p.student_id, name: p.name, points, reason, label }, confirm: 'Give merit' } };
  },
  async execute(p, _f, env) {
    if (!(await pupils(env)).some((x) => x.student_id === p.student_id)) return { ok: false, error: NOT_YOUR_CLASS.answer };
    const r = await env.deps.rpc('give_merit', { p_student_id: p.student_id, p_points: p.points, p_reason: p.reason }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    return { ok: true, receipt: { text: `Merit given to ${p.name} (${p.label})`, at: clock(env.now) } };
  },
};

interface TeacherHome { lessons?: { class: string; class_id: string }[]; form_classes?: { id: string; name: string }[] }
async function myClasses(env: ToolEnv): Promise<{ id: string; name: string }[]> {
  const h = await read(env.deps.rpc<TeacherHome>('home_teacher', { p_school: env.school }, env.token));
  const all = [...(h?.form_classes ?? []).map((c) => ({ id: c.id, name: c.name })), ...(h?.lessons ?? []).map((l) => ({ id: l.class_id, name: l.class }))];
  return [...new Map(all.map((c) => [c.id, c])).values()];
}
function classNamed(q: string, classes: { id: string; name: string }[]) {
  return classes.find((c) => new RegExp(`\\b${c.name.replace(/[^A-Za-z0-9]/g, '')}\\b`, 'i').test(q));
}
const CLASS_IN_Q = /\b(?:class|form)\s+(\d{1,2}[A-Za-z]{0,3})\b|\b(\d{1,2}[A-Z]{1,3})\b/;

function notice(name: string, roles: Role[], audience: 'class' | 'everyone'): Tool {
  return {
    name,
    description: audience === 'class' ? 'Post an announcement to one of the teacher\'s own classes (its parents and students), now or at a set time.'
      : 'Post a school notice to everyone at the admin\'s own school, now or at a set time.',
    inputs: { class: audience === 'class' ? 'the class name, e.g. 7A' : 'not used', text: 'what the notice says', when: 'now, or a day and time' },
    roles, risk: 'high',
    match: (q) => (audience === 'class'
      ? /\b(announce\w*|announcement|notice|tell (the )?class|post)\b/i.test(q) && /\b(class|form|\d{1,2}[A-Z])\b/.test(q)
      : /\b(school notice|notice to (all|everyone|parents|the school)|announce\w* to (all|everyone|the school)|post (a )?notice)\b/i.test(q)) ? {} : null,
    async prepare(a, env) {
      const q = String(a.question ?? '');
      let classId: string | null = null;
      let className = '';
      if (audience === 'class') {
        const classes = await myClasses(env);
        const c = classNamed(q, classes);
        if (!c) {
          const asked = CLASS_IN_Q.exec(q);
          if (asked) return { answer: NOT_YOUR_CLASS };
          return { answer: { answer: `Which class? ${classes.map((x) => x.name).join(', ')}.`, sources: [], agent: true } };
        }
        classId = c.id; className = c.name;
      }
      const body = sentence(saidPart(q, /:|\bthat\b|\bsaying\b/i));
      if (body.length < 3) return { answer: { answer: 'What should the notice say? Start with a colon, for example: "Announce to 7A: bring your atlas tomorrow."', sources: [], agent: true } };
      const days = daysIn(q.split(/:|\bthat\b|\bsaying\b/i)[0]!, env.day);
      const time = timeIn(q.split(/:|\bthat\b|\bsaying\b/i)[0]!);
      const later = /\b(schedule|at|on|tomorrow|next)\b/i.test(q.split(/:|\bthat\b|\bsaying\b/i)[0]!) && (days.length || time);
      const publishAt = later ? jamaicaTime(days[0] ?? env.day, time ?? '07:00') : null;
      const title = audience === 'class' ? `Notice for ${className}` : 'School notice';
      return { propose: {
        title: audience === 'class' ? `Class announcement: ${className}` : 'School notice to everyone',
        lines: [body, publishAt ? `Goes out ${longDay(publishAt)} at ${clock(publishAt)}` : 'Goes out now', audience === 'class' ? `To: ${className} parents and students` : 'To: everyone at the school'],
        payload: { class_id: classId, class: className, title, body, publish_at: publishAt },
        confirm: publishAt ? 'Schedule notice' : 'Post now',
      } };
    },
    async execute(p, _f, env) {
      if (audience === 'class' && !(await myClasses(env)).some((c) => c.id === p.class_id)) return { ok: false, error: NOT_YOUR_CLASS.answer };
      const r = await env.deps.rpc('post_notice', { p_school: env.school, p_title: p.title, p_body: p.body, p_audience: audience,
        p_class_id: p.class_id ?? null, p_expires_at: null, p_publish_at: p.publish_at ?? null, p_urgent: false }, env.token);
      if (!r.ok) return { ok: false, error: failed(r) };
      const to = audience === 'class' ? p.class : 'everyone';
      const text = p.publish_at ? `Notice to ${to} scheduled for ${longDay(String(p.publish_at))} at ${clock(String(p.publish_at))}` : `Notice posted to ${to}`;
      return { ok: true, receipt: { text, at: clock(env.now), link: { label: 'Notices', route: '/notices' } } };
    },
  };
}

const STATUS_WORDS: [RegExp, 'absent' | 'late' | 'excused'][] = [[/\blate\b/i, 'late'], [/\bexcused\b/i, 'excused'], [/\b(absent|away|off|out|missing|not here)\b/i, 'absent']];
const register: Tool = {
  name: 'register',
  description: 'Take or fix today\'s register for one of the teacher\'s own classes: everyone present except the pupils named absent, late or excused.',
  inputs: { class: 'the class name (the form class if not said)', absent: 'pupils absent', late: 'pupils late', excused: 'pupils excused' },
  roles: ['teacher'], risk: 'high',
  match: (q) => (/\bregister\b/i.test(q) && /\b(take|do|mark|fix|correct|change|submit|fill)\b/i.test(q)) || /\bmark (everyone|all|the class) present\b/i.test(q) ? {} : null,
  async prepare(a, env) {
    const q = String(a.question ?? '');
    if (env.context.term.status !== 'school_day' && env.context.term.status !== 'unknown') {
      return { answer: { answer: `There is no register to take today. ${todayWords(env)}`.trim(), sources: [{ label: 'Register', route: '/register' }], agent: true } };
    }
    const classes = await myClasses(env);
    const h = await read(env.deps.rpc<TeacherHome>('home_teacher', { p_school: env.school }, env.token));
    const c = classNamed(q, classes) ?? (h?.form_classes?.[0] ? { id: h.form_classes[0].id, name: h.form_classes[0].name } : null);
    if (!c) return { answer: CLASS_IN_Q.test(q) ? NOT_YOUR_CLASS : { answer: 'Which class is the register for?', sources: [], agent: true } };
    const roll = (await pupils(env)).filter((p) => p.class === c.name);
    const others = pupilNamed(q, (await pupils(env)).filter((p) => p.class !== c.name));
    if (others.length && !pupilNamed(q, roll).length) return { answer: { answer: `${others[0]!.name} is not in ${c.name}.`, sources: [], agent: true } };
    const exceptions: { student_id: string; name: string; status: string }[] = [];
    for (const part of q.split(/[,;]|\band\b/i)) {
      const who = pupilNamed(part, roll);
      if (!who.length) continue;
      const status = STATUS_WORDS.find(([re]) => re.test(part))?.[1] ?? (/\babsent\b/i.test(q) ? 'absent' : null);
      if (status) for (const w of who) exceptions.push({ student_id: w.student_id, name: w.name, status });
    }
    const by = (s: string) => exceptions.filter((e) => e.status === s).map((e) => e.name);
    const lines = [`${c.name} · ${longDay(env.day)}`, `Present: ${roll.length - exceptions.length} of ${roll.length}`];
    for (const s of ['absent', 'late', 'excused']) if (by(s).length) lines.push(`${s[0]!.toUpperCase()}${s.slice(1)}: ${by(s).join(', ')}`);
    return { propose: { title: `Register for ${c.name}`, lines, payload: { class_id: c.id, class: c.name, day: env.day, exceptions: exceptions.map(({ student_id, status }) => ({ student_id, status })) },
      confirm: 'Submit register', note: 'Check every name before you submit. You can still change it on the Register screen.', link: { label: 'Register', route: '/register' } } };
  },
  async execute(p, _f, env) {
    if (!(await myClasses(env)).some((c) => c.id === p.class_id)) return { ok: false, error: NOT_YOUR_CLASS.answer };
    const r = await env.deps.rpc('submit_register', { p_class_id: p.class_id, p_date: p.day, p_exceptions: p.exceptions, p_session: 'day',
      p_expected_version: null, p_client_event_id: crypto.randomUUID() }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    return { ok: true, receipt: { text: `Register submitted for ${p.class}`, at: clock(env.now), link: { label: 'Register', route: '/register' } } };
  },
};
function todayWords(env: ToolEnv): string {
  const t = env.context.term;
  const when = t.next_school_day ? ` School is next open on ${longDay(t.next_school_day)}.` : '';
  return t.status === 'holiday' ? `Today is a holiday${t.name ? ` (${t.name})` : ''}.${when}` : t.status === 'weekend' ? `It is the weekend.${when}` : `It is between terms.${when}`;
}

// ---- Read tools (answer at once; the label still reads "Agent" because a tool ran) ----
interface FeeStatement { statement: { balance: number; charged: number; paid: number; student: { name: string }; payments: { amount_jmd: number; received_on: string; receipt_number?: string | null; voided: boolean }[] } }
const feeBalance: Tool = {
  name: 'fee_balance',
  description: 'The parent\'s own child\'s fee balance, and the last receipt.',
  inputs: { child: 'first name' },
  roles: ['parent'], risk: 'read',
  match: (q) => (/\b(balance|owe|owing|outstanding|how much (do|have) (i|we) (paid|pay|owe)|receipt|fees? (paid|left|due for))\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const child = childFor(q, env);
    if (child === 'which') return { answer: whichChild(env) };
    if (!child) return { answer: noChild };
    const rows = (await read(env.deps.rpc<FeeStatement[]>('family_fee_statements', { p_students: [child.id] }, env.token))) ?? [];
    const s = rows[0]?.statement;
    if (!s) return { answer: { answer: `I could not find a fee statement for ${child.first_name}.`, sources: [{ label: 'Fees', route: '/fees' }], agent: true } };
    const last = s.payments.filter((p) => !p.voided).sort((x, y) => y.received_on.localeCompare(x.received_on))[0];
    const receipt = last ? ` Last payment: ${jmd(last.amount_jmd)} on ${longDay(last.received_on)}${last.receipt_number ? `, receipt ${last.receipt_number}` : ''}.` : ' No payments yet.';
    return { answer: { answer: `${child.first_name}'s balance is ${jmd(s.balance)} (charged ${jmd(s.charged)}, paid ${jmd(s.paid)}).${receipt}`,
      key: { text: jmd(s.balance), band: s.balance > 0 ? 'watch' : 'good' }, sources: [{ label: 'Fees', route: '/fees' }], agent: true, tool: 'fee_balance',
      card: { kind: 'fee', child: child.first_name, balance: s.balance, charged: s.charged, paid: s.paid },
      ...(s.balance > 0 ? { followUp: `Remind me to pay ${child.first_name}'s fees on Friday` } : {}) } };
  },
};

interface Watch { line: number; term?: { name: string } | null; students: { name: string; class: string; percent: number; band: string }[] }
const pathWatchlist: Tool = {
  name: 'path_watchlist',
  description: 'The PATH attendance watchlist for the admin\'s own school: students below the 85% line this term.',
  inputs: { class: 'a class name, optional' },
  roles: ['school_admin'], risk: 'read',
  match: (q) => (/\bpath\b|\b85\s?%|\bwatch ?list\b/i.test(q) ? {} : null),
  async prepare(_a, env) {
    const w = await read(env.deps.rpc<Watch>('path_watchlist', { p_school: env.school }, env.token));
    if (!w) return { answer: { answer: 'I could not read the PATH watchlist just now.', sources: [], agent: true } };
    const below = w.students.filter((s) => s.percent < w.line);
    const list = below.slice(0, 8).map((s) => `${s.name} (${s.class}, ${s.percent}%)`).join('; ');
    return { answer: { answer: below.length ? `${below.length} student${below.length === 1 ? ' is' : 's are'} below the ${w.line}% PATH line${w.term ? ` this ${w.term.name}` : ''}: ${list}${below.length > 8 ? '; and more on the list' : ''}.`
      : `No students are below the ${w.line}% PATH line${w.term ? ` this ${w.term.name}` : ''}.`,
      key: { text: `${below.length} below ${w.line}%`, band: below.length ? 'support' : 'good' }, sources: [{ label: 'PATH watchlist', route: '/overview' }], agent: true, tool: 'path_watchlist' } };
  },
};

interface Facts { students?: { name: string; class: string; subjects: { subject: string; average: number | null }[]; absent_days: number }[] }
const followUp: Tool = {
  name: 'follow_up',
  description: 'A follow-up list for the teacher\'s own classes: pupils absent 3 or more days, or below 55% in a subject.',
  inputs: {},
  roles: ['teacher'], risk: 'read',
  match: (q) => (/\bfollow[- ]?up\b|\bwho (do|should) i (check|follow)/i.test(q) ? {} : null),
  async prepare(_a, env) {
    const f = await read(env.deps.rpc<Facts>('helm_class_facts', { p_school: env.school }, env.token));
    const rows = (f?.students ?? []).flatMap((s) => {
      const why: string[] = [];
      if (s.absent_days >= 3) why.push(`absent ${s.absent_days} days`);
      for (const sub of s.subjects) if (typeof sub.average === 'number' && sub.average < 55) why.push(`${sub.subject} ${sub.average}%`);
      return why.length ? [`${s.name} (${s.class}): ${why.join(', ')}`] : [];
    });
    return { answer: { answer: rows.length ? `${rows.length} pupil${rows.length === 1 ? '' : 's'} to follow up:` : 'Nobody to follow up: no pupil in your classes is absent 3 or more days or below 55%.',
      steps: rows.length ? rows : undefined, key: { text: `${rows.length} to follow up`, band: rows.length ? 'support' : 'good' }, sources: [{ label: 'Grades', route: '/classes' }], agent: true, tool: 'follow_up' } };
  },
};

const lessonPlan: Tool = {
  name: 'lesson_plan',
  description: 'A lesson plan outline, or a marking rubric, for the teacher to fill in (a draft; nothing is saved).',
  inputs: { topic: 'the topic', class: 'the class, optional', kind: 'lesson plan or rubric' },
  roles: ['teacher'], risk: 'read',
  match: (q) => (/\b(lesson plan|plan a lesson|rubric|marking scheme)\b/i.test(q) ? {} : null),
  async prepare(a) {
    const q = String(a.question ?? '');
    const topic = (saidPart(q, /\b(on|about|for)\b/i) || 'your topic').replace(/\b(for|with) (class )?\d{1,2}[A-Z]\b.*$/i, '').trim();
    const rubric = /\brubric|marking scheme\b/i.test(q);
    const text = rubric
      ? `Marking rubric: ${topic}\n\nCriterion 1: [what you are looking for]\n  Excellent (4): ...\n  Good (3): ...\n  Working towards (2): ...\n  Not yet (1): ...\nCriterion 2: ...\nCriterion 3: ...\n\nTotal: out of 12`
      : `Lesson plan outline: ${topic}\n\nAim: By the end of the lesson, students can ...\nStarter (5 minutes): a quick question to find out what they already know.\nTeach (15 minutes): explain the idea with one worked example.\nPractice (20 minutes): students try examples in pairs, then on their own.\nCheck (5 minutes): an exit question to see who has it.\nHomework: ...\nResources: ...`;
    return { answer: { answer: `Here is an outline to fill in. Nothing is saved; copy it into your own plan.`, draft: { kind: 'note', text, target: null }, sources: [], agent: true, tool: 'lesson_plan' } };
  },
};

interface AdminToday { attendance?: { present?: number; marked?: number; students?: number } | null }
const principalReport: Tool = {
  name: 'principal_report',
  description: 'A draft weekly report for the principal, from the admin\'s own school figures (attendance, early warning, PATH).',
  inputs: {},
  roles: ['school_admin'], risk: 'read',
  match: (q) => (/\b(principal'?s? report|weekly report|report for the principal|week'?s report)\b/i.test(q) ? {} : null),
  async prepare(_a, env) {
    // Stage 4, Part D ("Prepare the weekly report"): the notices of the last seven days too.
    const [trend, warning, path, notices] = await Promise.all([
      read(env.deps.rpc<{ weeks?: { week: string; percent: number | null }[] }>('helm_school_trend', { p_school: env.school }, env.token)),
      read(env.deps.rpc<{ students?: unknown[] }>('early_warning', { p_school: env.school }, env.token)),
      read(env.deps.rpc<Watch>('path_watchlist', { p_school: env.school }, env.token)),
      env.deps.rest<{ title: string; publish_at: string }[]>(`notices?select=title,publish_at&school_id=eq.${env.school}&deleted_at=is.null&publish_at=gte.${addDays(env.day, -7)}&order=publish_at.desc&limit=8`, env.token),
    ]);
    const weeks = (trend?.weeks ?? []).filter((w) => typeof w.percent === 'number');
    const last = weeks[weeks.length - 1];
    const lines = [
      `Weekly report for the principal (draft)`,
      '',
      last ? `Attendance: ${last.percent}% in the week of ${longDay(last.week)}.` : 'Attendance: [no registers recorded this week]',
      `Early warning: ${(warning?.students ?? []).length} student${(warning?.students ?? []).length === 1 ? '' : 's'} on the list.`,
      path ? `PATH: ${path.students.filter((s) => s.percent < path.line).length} below the ${path.line}% line.` : 'PATH: [not available]',
      (notices ?? []).length ? `Notices this week: ${(notices ?? []).map((n) => n.title).join('; ')}.` : 'Notices this week: none.',
      '',
      'Highlights: [add]',
      'Concerns: [add]',
      'Next week: [add]',
    ];
    return { answer: { answer: 'Here is a draft from this week\'s figures. Check it and add your own notes; nothing is sent.', draft: { kind: 'note', text: lines.join('\n'), target: null },
      sources: [{ label: 'Overview', route: '/overview' }], agent: true, tool: 'principal_report' } };
  },
};

const revisionPlan: Tool = {
  name: 'revision_plan',
  description: 'A revision plan for PEP, CSEC or CAPE from the student\'s own weakest subjects (the student does the work; Helm AI plans).',
  inputs: { exam: 'PEP, CSEC or CAPE', weeks: 'how many weeks, optional (4 if not said)' },
  roles: ['student', 'parent'], risk: 'read',
  match: (q) => (/\b(revision plan|study plan|revise for|plan (my )?revision|make a study plan)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    // Stage 3, Part 8: a parent can ask for a plan for their own child too (the Progress screen's chip).
    if (env.role === 'parent') {
      const child = childFor(q, env);
      if (child === 'which') return { answer: whichChild(env) };
      if (!child) return { answer: noChild };
      env = { ...env, me: { id: child.id, first_name: child.first_name } };
    }
    const whose = env.role === 'parent' ? `${env.me?.first_name}'s` : 'your';
    const exam = /\bcape\b/i.test(q) ? 'CAPE' : /\bpep\b/i.test(q) ? 'PEP' : /\bcsec\b/i.test(q) ? 'CSEC' : 'your exams';
    const weeks = Math.min(12, Math.max(1, Number(/(\d{1,2})\s*weeks?/i.exec(q)?.[1] ?? 4)));
    const prog = env.me?.id ? await read(env.deps.rpc<Progress>('family_progress', { p_student: env.me.id }, env.token)) : null;
    const subjects = (prog?.subjects ?? []).filter((s) => typeof s.average === 'number').sort((x, y) => (x.average as number) - (y.average as number));
    const focus = subjects.slice(0, 3).map((s) => s.subject);
    const steps = Array.from({ length: weeks }, (_, i) => {
      const sub = focus.length ? focus[i % focus.length] : 'your weakest subject';
      return `Week ${i + 1}: ${sub}. Three 30-minute sessions: go over your notes, do past questions, then check your answers with your teacher.`;
    });
    return { answer: { answer: `Here is a ${weeks}-week plan for ${exam}${focus.length ? `, starting with ${whose} lowest subjects: ${focus.join(', ')}` : ''}.${env.role === 'student' ? ' You can ask me to add each session to your planner.' : ''}`,
      steps, sources: focus.length ? [{ label: 'Grades', route: '/marks' }] : [], agent: true, tool: 'revision_plan' } };
  },
};

/** Every tool, in the order the demo router tries them. */

// ---------------------------------------------------------------------------------------------
// Stage 3, Part 8: the morning brief, and "What Helm AI remembers".
// ---------------------------------------------------------------------------------------------
interface Mark { student_id: string; status: string; attendance_registers: { register_date: string } | null }
const morningBrief: Tool = {
  name: 'morning_brief',
  description: 'Today at a glance for the person: school day or not, and then for a parent each child\'s register mark, homework due soon and fee balance; for a teacher registers and follow-ups; for an admin attendance today.',
  inputs: {},
  roles: ['parent', 'student', 'teacher', 'school_admin'], risk: 'read',
  match: (q) => (/\b(morning brief|my brief|brief me|today at a glance|what'?s on today)\b/i.test(q) ? {} : null),
  async prepare(_a, env) {
    const lines: string[] = [`Today: ${longDay(env.day)}. ${todayLine(env.context.term)}`];
    const soon = [env.day, addDays(env.day, 1), addDays(env.day, 2)];
    if (env.role === 'parent' && env.kids.length) {
      const ids = env.kids.map((k) => k.id);
      // One read each for every child together (no request per child).
      const [marks, homework, fees] = await Promise.all([
        env.deps.rest<Mark[]>(`attendance_marks?select=student_id,status,attendance_registers!inner(register_date)&attendance_registers.register_date=eq.${env.day}&student_id=in.(${ids.join(',')})`, env.token),
        env.deps.rest<{ title: string; due_on: string; class_subjects: { classes: { name: string } | null; subjects: { name: string } | null } | null }[]>(
          `homework?select=title,due_on,class_subjects(classes(name),subjects(name))&deleted_at=is.null&due_on=gte.${soon[0]}&due_on=lte.${soon[2]}&order=due_on&limit=30`, env.token),
        read(env.deps.rpc<FeeStatement[]>('family_fee_statements', { p_students: ids }, env.token)),
      ]);
      for (const k of env.kids) {
        const bits: string[] = [];
        const m = (marks ?? []).find((x) => x.student_id === k.id);
        if (m) bits.push(`marked ${m.status} in today's register`);
        const hw = (homework ?? []).filter((h) => !k.class || h.class_subjects?.classes?.name === k.class);
        if (hw.length) bits.push(`${hw.length} homework due by ${longDay(soon[2]!)} (first: ${hw[0]!.class_subjects?.subjects?.name ?? 'homework'}, ${hw[0]!.title}, ${longDay(hw[0]!.due_on)})`);
        const fee = (fees ?? []).find((f) => f.statement?.student?.name?.startsWith(k.first_name))?.statement;
        if (fee) bits.push(fee.balance > 0 ? `fee balance ${jmd(fee.balance)}` : 'fees paid up');
        lines.push(`${k.first_name}: ${bits.length ? bits.join('; ') : 'nothing new'}.`);
      }
    } else if (env.role === 'student') {
      const due = (env.homework ?? []).filter((h) => !h.done && soon.includes(String(h.due_on).slice(0, 10)));
      lines.push(due.length ? `Homework due soon: ${due.slice(0, 4).map((h) => `${h.subject}: ${h.title} (${longDay(String(h.due_on).slice(0, 10))})`).join('; ')}.` : 'No homework due in the next two days.');
    } else if (env.role === 'teacher') {
      const f = await followUp.prepare({}, env);
      if ('answer' in f) lines.push(f.answer.answer.replace(/:$/, '.'));
      if (env.context.term.status === 'school_day') lines.push('Remember to take your registers.');
    } else if (env.role === 'school_admin') {
      const h = await read(env.deps.rpc<{ attendance?: { present: number; marked: number } | null }>('home_admin', { p_school: env.school }, env.token));
      if (h?.attendance && h.attendance.marked) lines.push(`Attendance so far today: ${h.attendance.present} of ${h.attendance.marked} marked present.`);
      else lines.push('No registers taken yet today.');
    }
    return { answer: { answer: lines.join('\n'), sources: [], agent: true, tool: 'morning_brief' } };
  },
};

const remember: Tool = {
  name: 'remember',
  description: 'Remember a short note for this person only (for example "I prefer short answers"). Shown and deletable in Settings > Helm AI.',
  inputs: { note: 'what to remember, up to 200 characters' },
  roles: ['parent', 'student', 'teacher', 'school_admin'], risk: 'low',
  match: (q) => (/^\s*(please\s+)?remember\b(?! when)/i.test(q) ? {} : null),
  async prepare(a) {
    const note = sentence(String(a.question ?? '').replace(/^\s*(please\s+)?remember( that| this:?)?\s*/i, '').trim()).slice(0, 200);
    if (note.length < 3) return { answer: { answer: 'What should I remember? For example: "Remember that I prefer short answers."', sources: [], agent: true } };
    return { propose: { title: 'Remember this', lines: [note, 'Only for you. You can delete it in Settings > Helm AI at any time.'], payload: { note }, confirm: 'Remember', link: { label: 'What Helm AI remembers', route: '/settings#helm' } } };
  },
  async execute(p, _f, env) {
    const r = await env.deps.rpc('helm_memory_add', { p_school: env.school, p_role: env.role, p_note: p.note }, env.token);
    if (!r.ok) return { ok: false, error: failed(r) };
    return { ok: true, receipt: { text: 'Remembered. You can see or delete it in Settings > Helm AI', at: clock(env.now), link: { label: 'What Helm AI remembers', route: '/settings#helm' } } };
  },
};

const memoryList: Tool = {
  name: 'memory_list',
  description: 'What Helm AI remembers for this person.',
  inputs: {},
  roles: ['parent', 'student', 'teacher', 'school_admin'], risk: 'read',
  match: (q) => (/\bwhat (do|did) you remember\b|\bwhat have you remembered\b|\bwhat does helm( ai)? remember\b/i.test(q) ? {} : null),
  async prepare(_a, env) {
    const notes = env.memory ?? [];
    return { answer: { answer: notes.length ? 'I remember:' : 'I do not remember anything for you yet.', steps: notes.length ? notes : undefined,
      sources: [{ label: 'What Helm AI remembers', route: '/settings#helm' }], agent: true, tool: 'memory_list' } };
  },
};

// Part 8: "Explain simply": what Good, Watch and Support mean, from the school's own cut-offs.
const explainBand: Tool = {
  name: 'explain_band',
  description: 'What Good, Watch and Support mean on marks and attendance, in plain words, from the school\'s own cut-offs.',
  inputs: { band: 'good, watch or support' },
  roles: ['parent', 'student', 'teacher', 'school_admin'], risk: 'read',
  match: (q) => (/\bwhat (does|do|is) ['"]?(good|watch|support)['"]? mean\b|\bmeaning of ['"]?(good|watch|support)\b|\bexplain ['"]?(good|watch|support)['"]?$/i.test(q.trim().replace(/\?$/, '')) ? {} : null),
  async prepare(a, env) {
    const band = (/\b(good|watch|support)\b/i.exec(String(a.question ?? ''))?.[1] ?? 'watch').toLowerCase();
    const rows = await env.deps.rest<{ grade_good_from: number; grade_watch_from: number; attendance_good_from: number; attendance_watch_from: number }[]>(
      `grade_colour_cutoffs?select=grade_good_from,grade_watch_from,attendance_good_from,attendance_watch_from&school_id=eq.${env.school}&limit=1`, env.token);
    const c = rows?.[0];
    if (!c) return { answer: { answer: 'Good means doing well, Watch means keep an eye on it, and Support means help is needed now. Your school sets the exact percentages on the Grades screen.', sources: [], agent: true, tool: 'explain_band' } };
    const text = band === 'good'
      ? `Good means doing well: marks of ${c.grade_good_from}% or more, and attendance of ${c.attendance_good_from}% or more at this school.`
      : band === 'support'
        ? `Support means help is needed now: marks below ${c.grade_watch_from}%, or attendance below ${c.attendance_watch_from}% at this school. Talk to the form teacher about a plan.`
        : `Watch means keep an eye on it: marks from ${c.grade_watch_from}% up to ${c.grade_good_from}%, or attendance from ${c.attendance_watch_from}% up to ${c.attendance_good_from}% at this school. It is not a fail; a little extra practice or help usually brings it back to Good.`;
    return { answer: { answer: text, key: { text: band.charAt(0).toUpperCase() + band.slice(1), band: band as 'good' | 'watch' | 'support' }, sources: [], agent: true, tool: 'explain_band' } };
  },
};

// Part 8: "Why is Maths on Watch?" in plain words, from the child's own marks and the school's cut-offs.
export const SUBJECT_WORDS: [RegExp, string][] = [[/\bmaths?\b|\bmathematics\b/i, 'math'], [/\benglish\b/i, 'english'], [/\bscience\b/i, 'science'], [/\bspanish\b/i, 'spanish'],
  [/\bsocial studies\b/i, 'social'], [/\bhistory\b/i, 'history'], [/\bgeography\b/i, 'geography'], [/\bit\b|\binformation technology\b/i, 'information']];
const explainSubject: Tool = {
  name: 'explain_subject',
  description: 'Why a subject is on Good, Watch or Support for the person\'s own child (or the student themselves), in plain words.',
  inputs: { subject: 'the subject', child: 'first name, parents only' },
  roles: ['parent', 'student'], risk: 'read',
  match: (q) => (/\bwhy (is|are) .{2,40}? (on|in) ['"]?(good|watch|support)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    let pupil = env.me ?? null;
    if (env.role === 'parent') {
      const child = childFor(q, env);
      if (child === 'which') return { answer: whichChild(env) };
      if (!child) return { answer: noChild };
      pupil = { id: child.id, first_name: child.first_name };
    }
    if (!pupil) return { answer: noChild };
    const word = SUBJECT_WORDS.find(([re]) => re.test(q))?.[1];
    const prog = await read(env.deps.rpc<Progress>('family_progress', { p_student: pupil.id }, env.token));
    const sub = (prog?.subjects ?? []).find((s) => word && s.subject.toLowerCase().includes(word));
    const who = env.role === 'parent' ? `${pupil.first_name}'s` : 'Your';
    if (!sub || typeof sub.average !== 'number') return { answer: { answer: `I could not find marks for that subject this term. The Progress screen shows every subject.`, sources: [{ label: 'Progress', route: '/progress' }], agent: true, tool: 'explain_subject' } };
    const g = prog?.cutoffs?.grade ?? { good: 75, watch: 55 };
    const band = sub.average >= g.good ? 'good' : sub.average >= g.watch ? 'watch' : 'support';
    const weak = (sub.topics ?? []).slice().sort((x, y) => x.average - y.average)[0];
    const why = band === 'good' ? `it is ${g.good}% or more, so it is Good`
      : band === 'watch' ? `it is between ${g.watch}% and ${g.good}%, which this school calls Watch: keep an eye on it`
        : `it is below ${g.watch}%, which this school calls Support: help is needed now`;
    const topic = weak ? ` The topic pulling it down most is ${weak.topic} (${weak.average}%).` : '';
    const next = band === 'good' ? '' : ` A little practice on ${weak ? weak.topic : 'it'} each week, and asking the teacher about it, usually brings it back up.`;
    return { answer: { answer: `${who === 'Your' ? 'Your' : who} ${sub.subject} average${prog?.term?.name ? ` this ${prog.term.name}` : ''} is ${sub.average}%: ${why}.${topic}${next}`,
      key: { text: `${sub.average}%`, percent: sub.average, kind: 'grade' }, sources: [{ label: `${sub.subject}, ${prog?.term?.name ?? 'this term'}`, route: '/progress' }], agent: true, tool: 'explain_subject' } };
  },
};

export const TOOLS: Tool[] = [
  // Stage 4: a watch first ("let me know if Kemar is marked absent" is not an absence note).
  watch,
  morningBrief, remember, memoryList, explainBand, explainSubject,
  reminder, absenceNote, permissionSlip, bookMeeting, busAlerts, feeBalance,
  register, merit, notice('class_announcement', ['teacher'], 'class'), followUp, lessonPlan,
  notice('school_notice', ['school_admin'], 'everyone'), pathWatchlist, principalReport,
  revisionPlan,
  // Stage 4, Part D.
  calendarAdd, weekPlan, prepareTomorrow,
];
export const toolNamed = (name: string) => TOOLS.find((t) => t.name === name) ?? null;

/** The demo router: the first tool for this role whose rules match the question. */
export function pickTool(question: string, env: ToolEnv): Tool | null {
  return TOOLS.find((t) => t.roles.includes(env.role) && t.match(question, env) !== null) ?? null;
}

/** The confirm card from a stored proposal. */
export function cardFor(id: string, tool: Tool, p: Proposal): ActionCard {
  return { id, tool: tool.name, risk: tool.risk === 'high' ? 'high' : 'low', title: p.title, lines: p.lines, confirm: p.confirm ?? 'Confirm',
    ...(p.fields ? { fields: p.fields } : {}), ...(p.note ? { note: p.note } : {}), ...(p.link ? { link: p.link } : {}) };
}
