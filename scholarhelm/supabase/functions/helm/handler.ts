// Helm AI - the Edge Function's work, testable on its own (tests/helm.test.ts runs it against fakes).
// index.ts wires it to the real database API with the person's own token.
//
// Contract (docs/API.md, "Helm AI"):
//   POST { question, school_id, role, student_id?, tutor? } with the person's own token
//   200 { answer, key?, sources[], draft?, quiz?, steps?, refused?, remaining, limit, mode }
//   400 invalid_input            no or bad body
//   401 not_signed_in            no token, or the database did not accept it
//   403 not_allowed              not that role at that school
//   403 helm_off { reason }      school_off | role_off | under_13 | coming_soon | role_not_supported
//   429 rate_limited { detail }  today's questions are used up
//
// Safety, in code:
//   - Every read goes through deps.rpc / deps.rest with the person's token. There is no service key
//     here at all, so the database's row rules decide what Helm AI can see.
//   - Nothing is written except the person's own question log row (helm_begin / helm_finish).
//     Drafts are returned for the person to save or send with the app's own buttons.
//   - Demo answers are built only from the rows read; a provider's answer is used only when every
//     percentage in it is in those rows, otherwise the demo answer is given instead.
import { bearer, preflight, readJson, reply, type RpcResult } from '../_shared/http.ts';
import { askProvider, type ProviderConfig } from './provider.ts';
import { schoolNameOf, systemPrompt, termStatusOf, todayLine, type HelmContext, type SchoolDay } from './identity.ts';
import {
  adminAnswer, intentOf, numbersGrounded, OFF_TOPIC_ALL, parentAnswer, percentsGrounded, safetyCheck, studentAnswer, teacherAnswer,
  type AdminFacts, type Answer, type ChildRow, type Day, type Homework, type Intent, type Lesson, type ParentFacts,
  type Progress, type Role, type StudentFacts, type TeacherFacts,
} from './rules.ts';
import { topicFor, topicNamed } from './topics.ts';
import { DONT_HAVE, extractAnswer, normalise, officeDraft, relevant, SCHOOL_WORDS, searchWords, sourceOf, type Chunk } from './knowledge.ts';

export interface HelmDeps {
  /** A database function, called with the person's own token (never a service key). */
  rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => Promise<RpcResult<T>>;
  /** A read-only table read through the database API, with the person's own token. */
  rest: <T>(path: string, token: string) => Promise<T | null>;
  provider: ProviderConfig;
  fetchFn?: typeof fetch;
  today?: () => string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES: Role[] = ['parent', 'student', 'teacher', 'school_admin'];
const jamaicaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Jamaica' }).format(new Date());

export function makeHandler(deps: HelmDeps) {
  const today = deps.today ?? jamaicaToday;
  return async (req: Request): Promise<Response> => {
    const early = preflight(req);
    if (early) return early;
    const token = bearer(req);
    if (!token) return reply(req, 401, { error: 'not_signed_in' });
    const body = await readJson(req, 4096);
    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    const school = typeof body?.school_id === 'string' ? body.school_id : '';
    const role = body?.role as Role;
    const studentId = typeof body?.student_id === 'string' && UUID.test(body.student_id) ? body.student_id : null;
    const tutor = body?.tutor === true;
    if (!question || question.length > 500 || !UUID.test(school) || !ROLES.includes(role)) return reply(req, 400, { error: 'invalid_input' });

    // 1. The rules and the daily limit, in the database, as the person.
    const begin = await deps.rpc<{ question_id: string; remaining: number; limit: number }>('helm_begin', { p_school: school, p_role: role, p_question: question }, token);
    if (!begin.ok || !begin.data) {
      const code = begin.code ?? 'error';
      if (begin.status === 401 || code === 'not_signed_in' || /JWT/i.test(code)) return reply(req, 401, { error: 'not_signed_in' });
      if (code === 'not_allowed') return reply(req, 403, { error: 'not_allowed' });
      if (code === 'feature_off') return reply(req, 403, { error: 'helm_off', reason: begin.detail || 'off' });
      if (code === 'rate_limited') return reply(req, 429, { error: 'rate_limited', detail: begin.detail ?? '' });
      if (code === 'invalid_input') return reply(req, 400, { error: 'invalid_input' });
      return reply(req, 500, { error: 'error' });
    }
    const { question_id, remaining, limit } = begin.data;

    let answer: Answer;
    let mode: 'demo' | 'provider' = 'demo';
    try {
      const got = await answerFor(deps, token, role, school, question, studentId, tutor, today());
      answer = got.answer;
      mode = got.mode;
    } catch {
      answer = { answer: 'Sorry, I could not read your information just now. Please try again.', sources: [], refused: 'error' };
    }
    await deps.rpc('helm_finish', { p_question: question_id, p_answered: !answer.refused, p_refused: answer.refused ?? null }, token).catch(() => undefined);
    return reply(req, 200, { ...answer, remaining, limit, mode });
  };
}

async function data<T>(p: Promise<RpcResult<T>>): Promise<T | null> {
  const r = await p.catch(() => null);
  return r && r.ok ? r.data : null;
}

interface HomeStudent { student?: { id: string; first_name: string } | null; lessons?: Lesson[]; homework?: Homework[] }
interface ClassFacts { term?: { name: string } | null; students?: TeacherFacts['students'] }

/** What one answer was built from, for the trace (Part 7) and the router (Part 6). */
export interface Outcome { answer: Answer; mode: 'demo' | 'provider'; docs: string[] }

// Part 2: questions that are about the school's own documents, whatever else they match.
const KNOWLEDGE_FIRST = /\b(fees?|auxiliary|uniform|booklist|book list|reopen\w*|term dates?|when (does|do|is) (the )?term|holidays?|mid-?term|half-?term|exam (dates?|timetable|info\w*)|pep\b|csec|cape\b|sba deadlines?|rules?|polic(y|ies)|handbook|phones?|jewel\w*|hair|late book|registration|gates? open|what time does school|school (start|starts|end|ends|finish|finishes|hours)|safeguarding|helpline)\b/i;

async function answerFor(deps: HelmDeps, token: string, role: Role, school: string, question: string, studentId: string | null,
                         tutor: boolean, day: string): Promise<Outcome> {
  const intent: Intent = intentOf(role, question, tutor);
  // Part 1: who is asking, at which school, and what today is there (school day, holiday, weekend or
  // between terms). Both read with the person's own token, together.
  const [ctx, schoolDay] = await Promise.all([
    data(deps.rpc<{ profile?: { first_name?: string } | null }>('my_context', {}, token)),
    data(deps.rpc<SchoolDay>('school_day', { p_school: school, p_date: day }, token)),
  ]);
  const me = ctx?.profile?.first_name ?? '';
  const context: HelmContext = { role, first_name: me, school_name: schoolNameOf(ctx, school), children: [], classes: [], today: day, term: termStatusOf(schoolDay) };
  const noSchoolToday = context.term.status !== 'school_day' && context.term.status !== 'unknown';
  const out = (answer: Answer, docs: string[] = []): Outcome => ({ answer, mode: 'demo', docs });

  // Who this person may ask about: a parent's own children here, a student themselves, a teacher's
  // own pupils. Read first, so the safety check runs before anything else is read.
  let kids: ChildRow[] = [];
  let homeStudent: HomeStudent | null = null;
  let classFacts: ClassFacts | null = null;
  let names: string[] = [me];
  if (role === 'parent') {
    const home = await data(deps.rpc<{ children?: ChildRow[] }>('home_family', {}, token));
    // Only the children at the school being asked about (a parent can have children at more than one school).
    const all = (home?.children ?? []).filter((k) => UUID.test(k.id));
    const here = all.length
      ? new Set(((await deps.rest<{ id: string }[]>(`students?select=id&school_id=eq.${school}&id=in.(${all.map((k) => k.id).join(',')})`, token)) ?? []).map((r) => r.id))
      : new Set<string>();
    kids = all.filter((k) => here.has(k.id));
    context.children = kids.map((k) => ({ first_name: k.first_name, class: k.class }));
    names = [me, ...kids.map((k) => `${k.first_name} ${k.last_name}`)];
  } else if (role === 'student') {
    homeStudent = await data(deps.rpc<HomeStudent>('home_student', {}, token));
    names = [me, homeStudent?.student?.first_name ?? ''];
  } else if (role === 'teacher') {
    classFacts = await data(deps.rpc<ClassFacts>('helm_class_facts', { p_school: school }, token));
    context.classes = [...new Set((classFacts?.students ?? []).map((s) => s.class))].sort();
    names = [me, ...(classFacts?.students ?? []).map((s) => s.name)];
  } else {
    names = [];
  }
  const stop = safetyCheck(role, question, names);
  if (stop) return out({ answer: stop.answer, sources: [], refused: stop.refused });

  // Part 2: the school's own documents, when the question is about them (or matches nothing else).
  const wantsDocs = intent === 'unknown' || KNOWLEDGE_FIRST.test(normalise(question));
  let chunks: Chunk[] = [];
  if (wantsDocs) {
    const words = searchWords(question);
    if (words.length) chunks = (await data(deps.rpc<Chunk[]>('helm_search', { p_school: school, p_query: words.join(' '), p_limit: 4 }, token))) ?? [];
    if (relevant(chunks[0])) {
      const best = chunks[0]!;
      const answer: Answer = { answer: extractAnswer(best, words), sources: [sourceOf(best)] };
      return await viaProvider(deps, context, question, tutor, intent, { documents: chunks.filter((c) => c.matched > 0).slice(0, 3).map(docFact) },
        answer, chunks.slice(0, 3).map((c) => sourceOf(c).label));
    }
    chunks = [];
    if (intent === 'unknown') {
      // Nothing in the documents: never guess. A school question gets "ask the school office" and a draft
      // to the office; anything else is politely refused.
      if (SCHOOL_WORDS.test(normalise(question))) {
        return out({ answer: `${DONT_HAVE} Here is a draft you can send to them. Nothing is sent until you tap Send.`, sources: [], refused: 'not_found',
          draft: officeDraft(question, me) });
      }
      return out({ answer: OFF_TOPIC_ALL, sources: [], refused: 'off_topic' });
    }
  }

  let facts: unknown = null;
  let demo: Answer;
  if (role === 'parent') {
    const q = question.toLowerCase();
    const child = kids.find((k) => new RegExp(`\\b${k.first_name.toLowerCase()}\\b`).test(q)) ?? kids.find((k) => k.id === studentId) ?? kids[0] ?? null;
    const f: ParentFacts = { first_name: me, child, children: kids };
    if (child) {
      const need = (xs: Intent[]) => xs.includes(intent);
      if (need(['summary', 'grades', 'attendance', 'explain', 'draft_message', 'unknown'])) f.progress = await data(deps.rpc<Progress>('family_progress', { p_student: child.id }, token));
      if (need(['timetable', 'bus', 'unknown'])) f.day = await data(deps.rpc<Day>('family_day', { p_student: child.id, p_date: day }, token));
      if (need(['timetable']) && f.day && f.day.school_day === false && f.day.next_school_day) {
        f.day = { ...(await data(deps.rpc<Day>('family_day', { p_student: child.id, p_date: f.day.next_school_day }, token)) ?? {}), school_day: false, reason_name: f.day.reason_name, next_school_day: f.day.next_school_day };
      }
      if (need(['bus'])) f.zone = await data(deps.rpc<{ zone: unknown; tracking_on: boolean }>('my_bus_settings', {}, token));
      if (need(['homework', 'unknown'])) f.homework = await parentHomework(deps, token, child, day);
    }
    const topic = topicFor(question) ?? topicNamed(weakest(f.progress));
    demo = parentAnswer(intent, f, question, intent === 'explain' ? topic : null);
    facts = f;
  } else if (role === 'student') {
    const f: StudentFacts = { first_name: me, lessons: homeStudent?.lessons ?? [], homework: homeStudent?.homework ?? [] };
    if (homeStudent?.student?.id && (intent === 'quiz' || intent === 'tutor')) f.progress = await data(deps.rpc<Progress>('family_progress', { p_student: homeStudent.student.id }, token));
    // On a holiday, a weekend or between terms there are no lessons today, whatever the timetable says.
    if (intent === 'timetable' && noSchoolToday) f.lessons = [];
    demo = studentAnswer(intent, f, question, topicFor(question));
    if (intent === 'timetable' && noSchoolToday) demo = { ...demo, answer: `${todayLine(context.term)} ${demo.answer}`.trim() };
    facts = f;
  } else if (role === 'teacher') {
    const f: TeacherFacts = { first_name: me, term: classFacts?.term ?? null, students: classFacts?.students ?? [] };
    const cut = await cutoffs(deps, token, school);
    demo = teacherAnswer(intent, f, question, topicFor(question), cut.grade);
    facts = f;
  } else {
    const f: AdminFacts = {};
    if (intent === 'attendance_today') f.today = await data(deps.rpc<AdminFacts['today']>('home_admin', { p_school: school }, token));
    if (intent === 'early_warning') f.warning = await data(deps.rpc<AdminFacts['warning']>('early_warning', { p_school: school }, token));
    if (intent === 'bus') f.buses = await data(deps.rpc<AdminFacts['buses']>('admin_school_bus_list', { p_school: school }, token));
    if (intent === 'trends') f.trend = await data(deps.rpc<AdminFacts['trend']>('helm_school_trend', { p_school: school }, token));
    f.cutoffs = { attendance: (await cutoffs(deps, token, school)).attendance };
    demo = adminAnswer(intent, f);
    facts = f;
  }
  if (demo.refused === 'off_topic') demo = { ...demo, answer: OFF_TOPIC_ALL };
  return await viaProvider(deps, context, question, tutor, intent, facts, demo, []);
}

const docFact = (c: Chunk) => ({ source: sourceOf(c).label, heading: c.heading, text: c.content });

/**
 * A provider, when one is set up: the same facts (and documents), strict rules, and a check that
 * every number in its answer is in what was read. Otherwise, or on any doubt, the demo answer.
 */
async function viaProvider(deps: HelmDeps, context: HelmContext, question: string, tutor: boolean, intent: Intent,
                           facts: unknown, demo: Answer, docs: string[]): Promise<Outcome> {
  if (deps.provider.name === 'demo' || (demo.refused && demo.refused !== 'off_topic')) return { answer: demo, mode: 'demo', docs };
  const got = await askProvider(deps.provider, systemPrompt(context, { tutor: tutor || intent === 'tutor' }), question, { context, facts }, deps.fetchFn);
  if (!got) return { answer: demo, mode: 'demo', docs };
  const merged: Answer = {
    ...demo,
    refused: undefined,
    answer: got.answer,
    key: got.keyText ? { text: got.keyText, ...(got.keyPercent != null ? { percent: got.keyPercent, kind: demo.key?.kind ?? 'grade' } : {}) } : demo.key,
    draft: demo.draft && got.draft ? { ...demo.draft, text: got.draft } : demo.draft,
  };
  if (!percentsGrounded(merged, facts) || !numbersGrounded(merged, { context, facts })) return { answer: demo, mode: 'demo', docs };
  return { answer: merged, mode: 'provider', docs };
}

function weakest(p: Progress | null | undefined): string | null {
  const t = (p?.subjects ?? []).flatMap((s) => s.topics ?? []).sort((a, b) => a.average - b.average);
  return t[0]?.topic ?? null;
}

async function cutoffs(deps: HelmDeps, token: string, school: string) {
  const rows = await deps.rest<{ grade_good_from: number; grade_watch_from: number; attendance_good_from: number; attendance_watch_from: number }[]>(
    `grade_colour_cutoffs?select=grade_good_from,grade_watch_from,attendance_good_from,attendance_watch_from&school_id=eq.${school}&limit=1`, token);
  const r = rows?.[0];
  return r
    ? { grade: { good: Number(r.grade_good_from), watch: Number(r.grade_watch_from) }, attendance: { good: Number(r.attendance_good_from), watch: Number(r.attendance_watch_from) } }
    : { grade: { good: 75, watch: 55 }, attendance: { good: 75, watch: 55 } };
}

/** The homework the parent's own child has due, read through the row rules (only their child's classes). */
async function parentHomework(deps: HelmDeps, token: string, child: ChildRow, day: string): Promise<Homework[]> {
  const rows = await deps.rest<{ id: string; title: string; due_on: string; class_subjects: { classes: { name: string } | null; subjects: { name: string } | null } | null }[]>(
    `homework?select=id,title,due_on,class_subjects(classes(name),subjects(name))&deleted_at=is.null&due_on=gte.${day}&order=due_on&limit=30`, token);
  // Only the ticks for the homework found (at most 30), not every tick the child ever made (N+1 pass, 29 December 2026).
  const ids = (rows ?? []).map((h) => h.id);
  const done = ids.length
    ? await deps.rest<{ homework_id: string }[]>(`homework_completions?select=homework_id&student_id=eq.${child.id}&homework_id=in.(${ids.join(',')})`, token)
    : [];
  const finished = new Set((done ?? []).map((d) => d.homework_id));
  return (rows ?? [])
    .filter((h) => !child.class || !h.class_subjects?.classes?.name || h.class_subjects.classes.name === child.class)
    .map((h) => ({ title: h.title, due_on: h.due_on, subject: h.class_subjects?.subjects?.name ?? null, done: finished.has(h.id) }));
}

