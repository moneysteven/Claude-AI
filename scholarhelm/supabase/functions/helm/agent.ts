// Helm AI - Stage 4, Part D (owner's prompts of Friday 1 January 2027): "do anything" abilities, all
// confirm-first, all on the signed-in person's own data through their own token.
//
//   watch            "Tell me when Maths marks are posted", "Let me know if Kemar is marked absent". Stored by
//                    helm_watch_add (own child or self, at most 10); the database sends the alert when it happens.
//   calendar_add     an event for the phone's calendar: after Confirm the app offers a .ics file.
//   week_plan        "Plan my week": homework, reminders and school events for the week, as one card.
//   prepare_tomorrow teachers: tomorrow's register list, lesson outlines, a quiz outline and parent notes, all drafts.
//   Multi-step plans "Kemar is sick today, tell his teacher and remind me to pick up his homework at 3": every
//                    step is proposed together on ONE checklist card; nothing runs before "Confirm all".
//   Reading a notice the words of a notice, booklist or timetable (sent once, never stored) turned into a
//                    checklist, dates and a short summary; the dates can go to the phone's calendar after Confirm.
//
// Nothing here writes except through a tool's execute step after Confirm, exactly like Stage 3.
import type { ToolEnv, Tool } from './tools.ts';
import { addDays, childFor, clock, daysIn, jamaicaTime, longDay, noChild, pickTool, readRpc, SUBJECT_WORDS, timeIn, whichChild } from './tools.ts';
import { withoutInstructions } from './guard.ts';
import type { Answer, Card, IcsEvent } from './rules.ts';

const SUBJECT_LABEL: Record<string, string> = { math: 'Maths', english: 'English', science: 'Science', spanish: 'Spanish', social: 'Social Studies',
  history: 'History', geography: 'Geography', information: 'Information Technology' };

// ---------------------------------------------------------------------------------------------
// Watches
// ---------------------------------------------------------------------------------------------
export const WATCH_LIMIT = 10;
export const watch: Tool = {
  name: 'watch',
  description: 'Watch for something and alert the person when it happens: new marks posted (optionally in one subject) or their own child marked absent. At most 10 watches each.',
  inputs: { child: 'first name (parents)', kind: 'marks posted or marked absent', subject: 'a subject, optional' },
  roles: ['parent', 'student'], risk: 'low',
  match: (q) => (/\b(tell|let|notify|alert|ping|message|text) me( know)? (when|if|as soon as)\b|\bwatch (for|out for)\b/i.test(q)
    && /\b(marks?|grades?|results?|absent|absence|miss(es|ed)? school)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    let student: { id: string; first_name: string } | null = null;
    if (env.role === 'parent') {
      const child = childFor(q, env);
      if (child === 'which') return { answer: whichChild(env) };
      if (!child) return { answer: noChild };
      student = { id: child.id, first_name: child.first_name };
    } else student = env.me ?? null;
    if (!student) return { answer: noChild };
    const mine = (await env.deps.rest<{ id: string }[]>('helm_watches?select=id', env.token)) ?? [];
    if (mine.length >= WATCH_LIMIT) {
      return { answer: { answer: `You already have ${WATCH_LIMIT} watches, the most you can keep. Delete one in Settings > Helm AI > Watches first.`,
        sources: [{ label: 'Watches', route: '/settings#helm-watches' }], agent: true, tool: 'watch' } };
    }
    const absent = /\b(absent|absence|miss(es|ed)? school)\b/i.test(q);
    const stem = absent ? undefined : SUBJECT_WORDS.find(([re]) => re.test(q))?.[1];
    const self = env.role === 'student';
    const label = absent ? (self ? 'If you are marked absent' : `If ${student.first_name} is marked absent`)
      : `${stem ? `${SUBJECT_LABEL[stem]} marks` : 'New marks'} posted${self ? '' : ` for ${student.first_name}`}`;
    return { propose: {
      title: 'Set a watch',
      lines: [label, 'You get an alert in the app when it happens (and on your phone, once the school switches phone alerts on).', 'See or delete it in Settings > Helm AI > Watches.'],
      payload: { student_id: student.id, kind: absent ? 'absent' : 'marks_posted', subject: stem ?? null, label },
      confirm: 'Set watch',
      link: { label: 'Watches', route: '/settings#helm-watches' },
    } };
  },
  async execute(p, _f, env) {
    if (env.role === 'parent' && !env.kids.some((k) => k.id === p.student_id)) return { ok: false, error: 'Not your child. I can only help with your own children.' };
    const r = await env.deps.rpc<{ id: string; label: string; existing: boolean }>('helm_watch_add',
      { p_school: env.school, p_role: env.role, p_student: p.student_id, p_kind: p.kind, p_subject: p.subject ?? null }, env.token);
    if (!r.ok || !r.data) return { ok: false, error: r.detail && r.detail.length > 3 ? r.detail : 'It could not be done just now. Please try again.' };
    return { ok: true, receipt: { text: `${r.data.existing ? 'Already watching' : 'Watching'}: ${r.data.label}`, at: clock(env.now), link: { label: 'Watches', route: '/settings#helm-watches' } } };
  },
};

// ---------------------------------------------------------------------------------------------
// Calendar file (.ics): made after Confirm; the phone's own calendar adds it when the person opens it.
// ---------------------------------------------------------------------------------------------
export const calendarAdd: Tool = {
  name: 'calendar_add',
  description: 'Make a calendar file (.ics) for the phone\'s own calendar: one event, or the dates read from a notice. Nothing is added until the person confirms and opens the file.',
  inputs: { what: 'the event', day: 'the day', time: 'a time, optional (all day if not said)' },
  roles: ['parent', 'student', 'teacher', 'school_admin'], risk: 'low',
  match: (q) => (/\b(add|put|save)\b.{0,80}\b(to|in|into|on) my (phone'?s? )?(calendar|diary)\b|\bcalendar (file|invite)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const day = daysIn(q, env.day)[0];
    if (!day) return { answer: { answer: 'Which day is it? For example: "Add the science fair on Friday 29 January to my calendar."', sources: [], agent: true, tool: 'calendar_add' } };
    const what = q.replace(/^\s*(please\s+)?(add|put|save)\s+/i, '').replace(/\b(to|in|into|on) my (phone'?s? )?(calendar|diary)\b.*$/i, '')
      .replace(/\b(on|this|next)?\s*(today|tomorrow|(mon|tues?|wed(nes)?|thu(rs)?|fri|satur|sun)day)\b/gi, '')
      .replace(/\b(on\s+)?\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/gi, '')
      .replace(/\bat\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi, '').replace(/\s{2,}/g, ' ').replace(/^(the|a|an)\s+/i, '').trim().replace(/[.,;\s]+$/, '');
    const title = (what ? what.charAt(0).toUpperCase() + what.slice(1) : 'School event').slice(0, 120);
    const time = timeIn(q);
    const ev: IcsEvent = time ? { title, start: jamaicaTime(day, time), end: jamaicaTime(day, addHour(time)) } : { title, start: day, allDay: true };
    return { propose: calendarProposal([ev]) };
  },
  async execute(p, _f, env) {
    const events = (Array.isArray(p.events) ? p.events : []).slice(0, 10) as IcsEvent[];
    if (!events.length) return { ok: false, error: 'There is nothing to add.' };
    const first = events[0]!;
    const text = events.length === 1 ? `Calendar file ready: ${first.title}, ${longDay(first.start)}` : `Calendar file ready: ${events.length} dates`;
    return { ok: true, receipt: { text, at: clock(env.now), ics: events } };
  },
};
const addHour = (hhmm: string) => `${String(Math.min(23, Number(hhmm.slice(0, 2)) + 1)).padStart(2, '0')}:${hhmm.slice(3)}`;
export function calendarProposal(events: IcsEvent[]) {
  return {
    title: events.length === 1 ? 'Add to your phone\'s calendar' : `Add ${events.length} dates to your phone's calendar`,
    lines: events.map((e) => `${e.title}: ${longDay(e.start)}${e.allDay ? '' : `, ${clock(e.start)}`}`),
    payload: { events },
    confirm: 'Make calendar file',
    note: 'After you confirm, tap the calendar file to add it. Nothing is added before that.',
  };
}

// ---------------------------------------------------------------------------------------------
// Plan my week
// ---------------------------------------------------------------------------------------------
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
/** The five school-week days from today (or from next Monday at the weekend). */
export function weekDays(today: string): string[] {
  let d = today;
  while (weekdayOf(d) === 0 || weekdayOf(d) === 6) d = addDays(d, 1);
  const out: string[] = [];
  while (out.length < 5) { if (weekdayOf(d) !== 0 && weekdayOf(d) !== 6) out.push(d); d = addDays(d, 1); }
  return out;
}
interface HwRow { title: string; due_on: string; class_subjects: { classes: { name: string } | null; subjects: { name: string } | null } | null }
interface CalRow { from: string; to: string; kind: string; title: string }
export const weekPlan: Tool = {
  name: 'week_plan',
  description: 'Plan my week: homework due, the person\'s own reminders and the school\'s events and holidays for the five school days ahead, as one card.',
  inputs: { child: 'first name (parents)' },
  roles: ['parent', 'student'], risk: 'read',
  match: (q) => (/\b(plan (my|our|the|this) week|my week|week ahead|what'?s on this week|this week'?s plan)\b/i.test(q) ? {} : null),
  async prepare(a, env) {
    const q = String(a.question ?? '');
    const days = weekDays(env.day);
    const from = days[0]!, to = days[days.length - 1]!;
    let klass: string | null = null;
    let who = 'your';
    if (env.role === 'parent') {
      const child = childFor(q, env);
      if (child === 'which') return { answer: whichChild(env) };
      if (!child) return { answer: noChild };
      klass = child.class; who = `${child.first_name}'s`;
    }
    const [hw, rem, cal] = await Promise.all([
      env.role === 'parent'
        ? env.deps.rest<HwRow[]>(`homework?select=title,due_on,class_subjects(classes(name),subjects(name))&deleted_at=is.null&due_on=gte.${from}&due_on=lte.${to}&order=due_on&limit=40`, env.token)
        : Promise.resolve((env.homework ?? []).filter((h) => !h.done).map((h) => ({ title: h.title, due_on: String(h.due_on ?? '').slice(0, 10), class_subjects: { classes: null, subjects: { name: h.subject ?? 'Homework' } } }))),
      env.deps.rest<{ title: string; due_at: string }[]>(`helm_reminders?select=title,due_at&deleted_at=is.null&done=is.false&due_at=gte.${from}T00:00:00-05:00&due_at=lte.${to}T23:59:59-05:00&order=due_at&limit=40`, env.token),
      readRpc<CalRow[]>(env, 'school_calendar', { p_school: env.school, p_from: from, p_to: to }),
    ]);
    const jmDay = (at: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Jamaica' }).format(new Date(at));
    const card: Card = { kind: 'week', title: `${who === 'your' ? 'Your' : who} week: ${longDay(from)} to ${longDay(to)}`, days: days.map((d) => ({
      day: d, label: longDay(d),
      items: [
        ...(cal ?? []).filter((e) => e.from <= d && e.to >= d).map((e) => ({ kind: e.kind === 'holiday' || e.kind === 'term' ? 'holiday' : 'event', text: e.title })),
        ...(hw ?? []).filter((h) => h.due_on === d && (!klass || !h.class_subjects?.classes?.name || h.class_subjects.classes.name === klass))
          .map((h) => ({ kind: 'homework', text: `Homework due: ${h.class_subjects?.subjects?.name ?? 'Homework'}, ${h.title}` })),
        ...(rem ?? []).filter((r) => jmDay(r.due_at) === d).map((r) => ({ kind: 'reminder', text: r.title, time: clock(r.due_at) })),
      ],
    })) };
    const count = card.days.reduce((n, d) => n + d.items.length, 0);
    return { answer: { answer: count ? `Here is ${who} week: ${count} thing${count === 1 ? '' : 's'} planned.` : `Nothing is planned for ${who} week yet.`,
      card, sources: [{ label: 'Calendar', route: '/calendar' }], agent: true, tool: 'week_plan' } };
  },
};

// ---------------------------------------------------------------------------------------------
// Teachers: Prepare tomorrow (drafts only)
// ---------------------------------------------------------------------------------------------
interface TeacherDay { date: string; lessons: { class: string; subject: string; starts_at: string; ends_at: string; room: string | null }[]; form_classes: { class: string; pupils: string[] }[] }
interface Facts { students?: { name: string; class: string; subjects: { subject: string; average: number | null }[]; absent_days: number }[] }
const hm = (t: string) => clock(`2027-01-01T${t.slice(0, 5)}:00-05:00`);
export const prepareTomorrow: Tool = {
  name: 'prepare_tomorrow',
  description: 'Teachers: drafts for the next school day from their own timetable and classes: the register list, lesson outlines, a quiz outline and parent notes to check. Nothing is saved or sent.',
  inputs: {},
  roles: ['teacher'], risk: 'read',
  match: (q) => (/\b(prepare|prep|get me ready|ready me)\b.{0,12}\b(for )?tomorrow\b|\btomorrow'?s (lessons|prep)\b/i.test(q) ? {} : null),
  async prepare(_a, env) {
    const next = env.context.term.status === 'school_day' || env.context.term.status === 'unknown' ? weekDays(addDays(env.day, 1))[0]! : (env.context.term.next_school_day ?? weekDays(addDays(env.day, 1))[0]!);
    const [day, facts] = await Promise.all([
      readRpc<TeacherDay>(env, 'helm_teacher_day', { p_school: env.school, p_date: next }),
      readRpc<Facts>(env, 'helm_class_facts', { p_school: env.school }),
    ]);
    const lessons = day?.lessons ?? [];
    const sections: { heading: string; lines: string[] }[] = [];
    for (const f of day?.form_classes ?? []) sections.push({ heading: `Register list: ${f.class}`, lines: f.pupils.length ? f.pupils : ['No pupils on the roll yet.'] });
    sections.push({ heading: 'Lessons', lines: lessons.length
      ? lessons.map((l) => `${hm(l.starts_at)} ${l.class} ${l.subject}${l.room ? `, ${l.room}` : ''}. Outline: starter (5 minutes), teach one worked example (15), practice in pairs (20), exit question (5). Topic: [add]`)
      : ['No lessons on your timetable for that day.'] });
    const first = lessons[0];
    sections.push({ heading: first ? `Quick quiz outline: ${first.class} ${first.subject}` : 'Quick quiz outline', lines: ['1. [A question on the topic you teach]', '2. [A question that uses a worked example]', '3. [A question that checks a common mistake]', 'Answers: [add]'] });
    const follow = (facts?.students ?? []).filter((s) => s.absent_days >= 3).slice(0, 5);
    sections.push({ heading: 'Parent notes to check (drafts)', lines: follow.length
      ? follow.map((s) => `Dear parent or guardian of ${s.name}, ${s.name.split(' ')[0]} has been absent ${s.absent_days} days this term. Could we talk about how we can help? [Your name]`)
      : ['No pupil in your classes has been absent 3 or more days, so no notes are needed.'] });
    return { answer: { answer: `Drafts for ${longDay(next)}. Check them and change anything; nothing is saved or sent.`,
      card: { kind: 'pack', title: `Prepare for ${longDay(next)}`, sections }, sources: [{ label: 'Register', route: '/register' }], agent: true, tool: 'prepare_tomorrow' } };
  },
};

// ---------------------------------------------------------------------------------------------
// Multi-step plans
// ---------------------------------------------------------------------------------------------
/** Splits a request into parts that each ask for a different write tool. Fewer than two: not a plan. */
export function planParts(question: string, env: ToolEnv): { tool: Tool; text: string }[] {
  const chunks = question.split(/\s*(?:,?\s*\band then\b|,?\s*\bthen\b|,?\s*\balso\b|,?\s*\band\b|;\s*|\.\s+)\s*/i).filter((c) => c.trim().length > 1);
  const parts: { tool: Tool | null; text: string }[] = [];
  for (const c of chunks) {
    const t = pickTool(c, env);
    const write = t && t.risk !== 'read' ? t : null;
    const last = parts[parts.length - 1];
    if (last && (!write || write.name === last.tool?.name)) last.text += ` and ${c}`;
    else if (!last && !write) parts.push({ tool: null, text: c });
    else if (last && !last.tool) { last.tool = write; last.text += `, ${c}`; }
    else parts.push({ tool: write, text: c });
  }
  const real = parts.filter((p): p is { tool: Tool; text: string } => !!p.tool);
  return real.length >= 2 && real.length <= 5 && new Set(real.map((p) => p.tool.name)).size === real.length ? real : [];
}

// ---------------------------------------------------------------------------------------------
// Reading a notice, booklist or timetable (the words only; nothing is stored)
// ---------------------------------------------------------------------------------------------
export interface Doc { name: string; text: string; sample?: boolean }
export function readDoc(doc: Doc, today: string): { card: Card; events: IcsEvent[] } {
  // A sentence that tries to instruct Helm AI is data, and is left out (Stage 3, Part 5).
  const lines = doc.text.split('\n').map((l) => withoutInstructions(l.trim()).trim()).filter(Boolean).slice(0, 80);
  const items = lines.filter((l) => /^([-*\u2022]|\d{1,2}[.)])\s+/.test(l)).map((l) => l.replace(/^([-*\u2022]|\d{1,2}[.)])\s+/, '').slice(0, 120)).slice(0, 20);
  const dates: { day: string; label: string; text: string }[] = [];
  for (const l of lines) {
    if (/^(sample notice|not a real)/i.test(l)) continue;
    // A written date ("Friday 29 January") wins over the weekday alone (which would mean the next Friday).
    const dated = daysIn(l.replace(/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/gi, ' '), today);
    const found = (dated.length ? dated : daysIn(l, today)).filter((d) => d >= today);
    for (const d of found.slice(0, 1)) if (!dates.some((x) => x.day === d)) dates.push({ day: d, label: longDay(d), text: l.replace(/\s*\(DEMO\)\s*/g, ' ').slice(0, 100) });
  }
  const prose = lines.filter((l) => !/^([-*\u2022]|\d{1,2}[.)])\s+/.test(l) && !/^(sample notice|not a real)/i.test(l) && !/:$/.test(l));
  const title = (prose[0] ?? doc.name).slice(0, 80);
  const summary = prose.slice(1, 3).join(' ').slice(0, 240);
  const events: IcsEvent[] = dates.slice(0, 6).map((d) => ({ title: `${title}: ${d.text}`.slice(0, 120), start: d.day, allDay: true }));
  return { card: { kind: 'checklist', title, items, dates: dates.slice(0, 6), ...(summary ? { summary } : {}), ...(doc.sample ? { sample: true } : {}) }, events };
}
export const docAnswer = (doc: Doc, n: number): Answer => ({
  answer: `${doc.sample ? 'From the sample notice (DEMO): ' : ''}${n ? `${n} thing${n === 1 ? '' : 's'} to do` : 'Here is what it says'}. It was read once and not kept.`,
  sources: [], agent: true, tool: 'read_notice',
});

// ---------------------------------------------------------------------------------------------
// Personality and answer length (Customise), for the demo answers.
// ---------------------------------------------------------------------------------------------
export type Personality = 'friendly' | 'direct' | 'coach';
export function styled(a: Answer, personality: Personality): Answer {
  if (a.refused || a.locked || a.action || a.safeguarding) return a;
  if (personality === 'coach') return { ...a, answer: `${a.answer} You are doing the right thing by keeping on top of this.` };
  // Straight to the point: no closing suggestion, no follow-up chip.
  if (personality === 'direct') { const { followUp: _f, ...rest } = a; return { ...rest, answer: a.answer.replace(/\s*You can ask me[^.]*\.$/, '') }; }
  return a;
}
