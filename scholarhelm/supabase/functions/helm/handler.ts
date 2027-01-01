// Helm AI - the Edge Function's work, testable on its own (tests/helm.test.ts runs it against fakes).
// index.ts wires it to the real database API with the person's own token.
//
// Contract (docs/API.md, "Helm AI"):
//   POST { question, school_id, role, student_id?, tutor? } with the person's own token
//   200 { answer, key?, sources[], draft?, quiz?, steps?, refused?, agent?, tool?, action?, locked?, remaining, limit, mode }
//   Stage 3, Part 3: POST { confirm: <action id>, fields?, school_id, role } runs an action the person confirmed:
//   200 { answer, receipt?, agent, tool, refused? }; POST { cancel: <action id>, school_id, role } cancels it.
//   Stage 4, Part D: POST { confirm_all: <plan id>, steps: [{ id, include, fields? }], school_id, role } runs the
//   steps the person kept on a multi-step card, in order: 200 { answer, receipts[] }; POST { cancel_all } cancels.
//   POST { question, document: { name, text, sample? } } reads the words of a notice once (never stored).
//   400 invalid_input            no or bad body
//   401 not_signed_in            no token, or the database did not accept it
//   403 not_allowed              not that role at that school
//   403 helm_off { reason }      school_off | role_off | under_13 | coming_soon | role_not_supported
//   429 rate_limited { detail }  today's questions are used up
//
// Safety, in code:
//   - Every read goes through deps.rpc / deps.rest with the person's token. There is no service key
//     here at all, so the database's row rules decide what Helm AI can see.
//   - Nothing is written except the person's own question log row (helm_begin / helm_finish), until
//     the person taps Confirm on an action card (Stage 3, Part 3): then only that action runs, through
//     the app's own function for the job, as the person. Drafts are returned for the person to save or
//     send with the app's own buttons.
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
import { cacheKey, costOf, mask, modelFor, type Prices, type Route, signAnswer, sizeFor, verifyAnswer, type Budget } from './router.ts';
import { concernIn, GRADED_REFUSAL, INJECTION_REFUSAL, isGradedWork, isInjection, providerAnswerSafe, SAFE_END, SAFE_START, withoutInstructions } from './guard.ts';
import { cardFor, NOT_YOUR_CHILD, NOT_YOUR_CLASS, NOT_YOUR_SCHOOL, pickTool, toolNamed, type Tool, type ToolEnv } from './tools.ts';
import { calendarAdd, calendarProposal, docAnswer, planParts, readDoc, styled, type Doc, type Personality } from './agent.ts';
import type { StepReceipt } from './rules.ts';

export interface HelmDeps {
  /** A database function, called with the person's own token (never a service key). */
  rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => Promise<RpcResult<T>>;
  /** A read-only table read through the database API, with the person's own token. */
  rest: <T>(path: string, token: string) => Promise<T | null>;
  provider: ProviderConfig;
  fetchFn?: typeof fetch;
  today?: () => string;
  now?: () => Date;
  // Stage 3, Part 6: the cache's signing secret (no secret: no shared cache) and the prices.
  cacheSecret?: string;
  prices?: Prices;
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
    // (16 KB: Stage 4 can send the words of a notice with the question.)
    const body = await readJson(req, 16_384);
    // Stage 3, Part 3: Confirm or Cancel on an action card. Stage 4: Confirm all or Cancel on a checklist card.
    if (body && (typeof body.confirm_all === 'string' || typeof body.cancel_all === 'string')) return await decidePlan(req, deps, token, body, today());
    if (body && (typeof body.confirm === 'string' || typeof body.cancel === 'string')) return await decide(req, deps, token, body, today());
    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    const school = typeof body?.school_id === 'string' ? body.school_id : '';
    const role = body?.role as Role;
    const studentId = typeof body?.student_id === 'string' && UUID.test(body.student_id) ? body.student_id : null;
    const tutor = body?.tutor === true;
    if (!question || question.length > 500 || !UUID.test(school) || !ROLES.includes(role)) return reply(req, 400, { error: 'invalid_input' });
    // Stage 4, Part D: the words of a notice, booklist or timetable (up to 6,000 characters), read once.
    const rawDoc = body?.document as Record<string, unknown> | undefined;
    let doc: Doc | null = null;
    if (rawDoc !== undefined) {
      const text = typeof rawDoc?.text === 'string' ? rawDoc.text : '';
      const name = typeof rawDoc?.name === 'string' ? rawDoc.name.slice(0, 80) : 'Notice';
      if (text.trim().length < 10 || text.length > 6000) return reply(req, 400, { error: 'invalid_input' });
      doc = { name, text, sample: rawDoc?.sample === true };
    }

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

    const started = Date.now();
    let got: Outcome;
    try {
      got = await answerFor(deps, token, role, school, question, studentId, tutor, today(), doc);
    } catch {
      got = { answer: { answer: 'Sorry, I could not read your information just now. Please try again.', sources: [], refused: 'error' }, mode: 'demo', docs: [], route: 'rules' };
    }
    const { answer, mode, route } = got;
    await deps.rpc('helm_finish', { p_question: question_id, p_answered: !answer.refused, p_refused: answer.refused ?? null }, token).catch(() => undefined);
    // Part 6: a document answer with nobody's records in it is saved for the next person who asks.
    if (got.cachePut) await deps.rpc('helm_cache_put', { p_school: school, p_role: role, ...got.cachePut }, token).catch(() => undefined);
    // Part 7: the trace, with names and ids masked. No user id is kept in it.
    const trace = await data(deps.rpc<string>('helm_trace_write', {
      p_question: question_id, p_route: route, p_tool: answer.tool ?? null, p_docs: got.docs.slice(0, 6),
      p_tokens_in: got.tokensIn ?? 0, p_tokens_out: got.tokensOut ?? 0, p_cost: got.cost ?? 0, p_ms: Math.min(Date.now() - started, 120_000),
      p_refused: answer.refused ?? null, p_masked: mask(question, got.names ?? []) }, token));
    return reply(req, 200, { ...answer, remaining, limit, mode, route, ...(trace ? { trace_id: trace } : {}) });
  };
}

/** Part 3: Confirm (run the stored action, as the person) or Cancel. */
async function decide(req: Request, deps: HelmDeps, token: string, body: Record<string, unknown>, day: string): Promise<Response> {
  const id = String(body.confirm ?? body.cancel ?? '');
  if (!UUID.test(id)) return reply(req, 400, { error: 'invalid_input' });
  if (typeof body.cancel === 'string') {
    const c = await deps.rpc('helm_action_cancel', { p_action: id }, token);
    if (!c.ok) return reply(req, c.status === 401 ? 401 : 409, { error: c.status === 401 ? 'not_signed_in' : 'not_pending' });
    return reply(req, 200, { answer: 'Cancelled. Nothing was saved or sent.', sources: [], agent: true, cancelled: true });
  }
  const took = await deps.rpc<{ tool: string; school_id: string; role: Role; payload: Record<string, unknown> }>('helm_action_take', { p_action: id }, token);
  if (!took.ok || !took.data) {
    if (took.status === 401) return reply(req, 401, { error: 'not_signed_in' });
    if (took.code === 'feature_off') return reply(req, 403, { error: 'helm_off', reason: took.detail || 'off' });
    return reply(req, 409, { error: 'not_pending', detail: took.detail ?? '' });
  }
  const { tool: name, school_id: school, role, payload } = took.data;
  const tool = toolNamed(name);
  const finish = (ok: boolean, receipt: unknown, error: string | null) =>
    deps.rpc('helm_action_finish', { p_action: id, p_ok: ok, p_receipt: receipt, p_error: error }, token).catch(() => undefined);
  if (!tool?.execute) { await finish(false, null, 'unknown tool'); return reply(req, 200, { answer: 'Sorry, that could not be done.', sources: [], refused: 'action_failed', agent: true }); }
  // The card's fields: short text or a tick only, and every required one filled in.
  const raw = (body.fields && typeof body.fields === 'object' ? body.fields : {}) as Record<string, unknown>;
  const fields: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(raw).slice(0, 10)) {
    if (!/^[a-z_]{2,30}$/.test(k)) continue;
    if (typeof v === 'boolean') fields[k] = v;
    else if (typeof v === 'string') fields[k] = v.slice(0, 1000);
  }
  const missing = ((payload._required as string[] | undefined) ?? []).filter((f) => fields[f] === undefined || fields[f] === '' || fields[f] === false);
  const who = await whoIs(deps, token, role, school, day);
  const env = toolEnv(deps, token, role, school, day, who, null);
  const done = missing.length ? { ok: false as const, error: 'Fill in every box on the card first.' } : await tool.execute(payload, fields, env).catch(() => ({ ok: false as const, error: 'It could not be done just now. Please try again.' }));
  await finish(done.ok, done.ok ? done.receipt : null, done.ok ? null : done.error);
  if (!done.ok) return reply(req, 200, { answer: done.error, sources: [], refused: 'action_failed', agent: true, tool: name });
  return reply(req, 200, { answer: `${done.receipt.text} · ${done.receipt.at}`, receipt: done.receipt, sources: done.receipt.link ? [done.receipt.link] : [], agent: true, tool: name });
}

/** Stage 4, Part D: "Confirm all" on a checklist card: the kept steps run in order, each as the person. */
async function decidePlan(req: Request, deps: HelmDeps, token: string, body: Record<string, unknown>, day: string): Promise<Response> {
  const id = String(body.confirm_all ?? body.cancel_all ?? '');
  if (!UUID.test(id)) return reply(req, 400, { error: 'invalid_input' });
  if (typeof body.cancel_all === 'string') {
    const c = await deps.rpc('helm_plan_cancel', { p_plan: id }, token);
    if (!c.ok) return reply(req, c.status === 401 ? 401 : 409, { error: c.status === 401 ? 'not_signed_in' : 'not_pending' });
    return reply(req, 200, { answer: 'Cancelled. Nothing was saved or sent.', sources: [], agent: true, cancelled: true });
  }
  const asked = (Array.isArray(body.steps) ? body.steps : []).slice(0, 5) as { id?: unknown; include?: unknown; fields?: unknown }[];
  const include = asked.filter((x) => typeof x.id === 'string' && UUID.test(x.id) && x.include === true).map((x) => String(x.id));
  if (!include.length) return reply(req, 400, { error: 'invalid_input', detail: 'Tick at least one step.' });
  const took = await deps.rpc<{ school_id: string; role: Role; steps: { id: string; tool: string; payload: Record<string, unknown>; title: string }[] }>(
    'helm_plan_take', { p_plan: id, p_include: include }, token);
  if (!took.ok || !took.data) {
    if (took.status === 401) return reply(req, 401, { error: 'not_signed_in' });
    if (took.code === 'feature_off') return reply(req, 403, { error: 'helm_off', reason: took.detail || 'off' });
    return reply(req, 409, { error: 'not_pending', detail: took.detail ?? '' });
  }
  const { school_id: school, role, steps } = took.data;
  const who = await whoIs(deps, token, role, school, day);
  const env = toolEnv(deps, token, role, school, day, who, null);
  const receipts: StepReceipt[] = [];
  for (const a of asked) {
    const sid = String(a.id ?? '');
    const step = steps.find((x) => x.id === sid);
    if (!step) { if (UUID.test(sid)) receipts.push({ id: sid, ok: false, text: 'skipped' }); continue; }
    const tool = toolNamed(step.tool);
    const fields = cleanFields(a.fields);
    const missing = ((step.payload._required as string[] | undefined) ?? []).filter((f) => fields[f] === undefined || fields[f] === '' || fields[f] === false);
    const done = !tool?.execute ? { ok: false as const, error: 'Sorry, that could not be done.' }
      : missing.length ? { ok: false as const, error: 'Fill in every box on the card first.' }
      : await tool.execute(step.payload, fields, env).catch(() => ({ ok: false as const, error: 'It could not be done just now. Please try again.' }));
    await deps.rpc('helm_action_finish', { p_action: sid, p_ok: done.ok, p_receipt: done.ok ? done.receipt : null, p_error: done.ok ? null : done.error }, token).catch(() => undefined);
    receipts.push(done.ok ? { id: sid, ok: true, text: done.receipt.text, at: done.receipt.at, ...(done.receipt.link ? { link: done.receipt.link } : {}), ...(done.receipt.ics ? { ics: done.receipt.ics } : {}) }
      : { id: sid, ok: false, text: done.error });
  }
  const n = receipts.filter((r) => r.ok).length;
  return reply(req, 200, { answer: `${n} of ${receipts.filter((r) => r.text !== 'skipped').length} done.`, receipts, sources: [], agent: true, tool: 'plan' });
}

/** The card's fields: short text or a tick only. */
function cleanFields(v: unknown): Record<string, string | boolean> {
  const raw = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const fields: Record<string, string | boolean> = {};
  for (const [k, x] of Object.entries(raw).slice(0, 10)) {
    if (!/^[a-z_]{2,30}$/.test(k)) continue;
    if (typeof x === 'boolean') fields[k] = x;
    else if (typeof x === 'string') fields[k] = x.slice(0, 1000);
  }
  return fields;
}

async function data<T>(p: Promise<RpcResult<T>>): Promise<T | null> {
  const r = await p.catch(() => null);
  return r && r.ok ? r.data : null;
}

interface HomeStudent { student?: { id: string; first_name: string } | null; lessons?: Lesson[]; homework?: Homework[] }
interface ClassFacts { term?: { name: string } | null; students?: TeacherFacts['students'] }

/** What one answer was built from, for the trace (Part 7) and the router (Part 6). */
export interface Outcome {
  answer: Answer; mode: 'demo' | 'provider'; docs: string[];
  // Part 6 and 7: the route taken, tokens and cost, the names to mask, and an answer to save in the cache.
  route: Route; tokensIn?: number; tokensOut?: number; cost?: number; names?: string[];
  /** Stage 4: the personality to shape a rules answer with. */
  who?: Personality;
  cachePut?: { p_key: string; p_answer: Answer; p_sig: string };
}

// Part 2: questions that are about the school's own documents, whatever else they match.
const KNOWLEDGE_FIRST = /\b(fees?|auxiliary|uniform|booklist|book list|reopen\w*|term dates?|when (does|do|is) (the )?term|holidays?|mid-?term|half-?term|exam (dates?|timetable|info\w*)|pep\b|csec|cape\b|sba deadlines?|rules?|polic(y|ies)|handbook|phones?|jewel\w*|hair|late book|registration|gates? open|what time does school|school (start|starts|end|ends|finish|finishes|hours)|safeguarding|helpline)\b/i;

/** Who is asking, at which school, and who they may ask about (read with their own token). */
interface Who { context: HelmContext; me: string; kids: ChildRow[]; homeStudent: HomeStudent | null; classFacts: ClassFacts | null; names: string[]; personality: Personality; long: boolean }
async function whoIs(deps: HelmDeps, token: string, role: Role, school: string, day: string): Promise<Who> {
  // Part 1: who is asking, at which school, and what today is there (school day, holiday, weekend or
  // between terms). Both read with the person's own token, together.
  // Part 8: and what this person asked Helm AI to remember (their own notes, by the row rules).
  // Stage 4: and how they like answers (Customise: personality and answer length; their own row only).
  const [ctx, schoolDay, notes, looks] = await Promise.all([
    data(deps.rpc<{ profile?: { first_name?: string } | null }>('my_context', {}, token)),
    data(deps.rpc<SchoolDay>('school_day', { p_school: school, p_date: day }, token)),
    deps.rest<{ note: string }[]>('helm_memory?select=note&order=created_at.desc&limit=20', token).catch(() => null),
    deps.rest<{ personality: Personality; answer_length: string }[]>('helm_looks?select=personality,answer_length&limit=1', token).catch(() => null),
  ]);
  const look = looks?.[0];
  const personality: Personality = look?.personality === 'direct' || look?.personality === 'coach' ? look.personality : 'friendly';
  const long = look?.answer_length === 'detailed';
  const me = ctx?.profile?.first_name ?? '';
  const context: HelmContext = { role, first_name: me, school_name: schoolNameOf(ctx, school), children: [], classes: [], today: day, term: termStatusOf(schoolDay),
    ...(notes?.length ? { memory: notes.map((n) => n.note).slice(0, 20) } : {}), style: { personality, long } };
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
  return { context, me, kids, homeStudent, classFacts, names, personality, long };
}

function toolEnv(deps: HelmDeps, token: string, role: Role, school: string, day: string, who: Who, studentId: string | null): ToolEnv {
  return { deps, token, school, role, context: who.context, kids: who.kids, selected: studentId, me: who.homeStudent?.student ?? null,
    homework: who.homeStudent?.homework ?? [], day, now: deps.now ? deps.now() : new Date(), memory: who.context.memory ?? [] };
}

/** Part 4: someone else's child, class or school: a locked card that reveals nothing. */
function lockedFor(refused: string): Answer | null {
  if (refused === 'other_student') return NOT_YOUR_CHILD;
  if (refused === 'other_class') return NOT_YOUR_CLASS;
  if (refused === 'other_school') return NOT_YOUR_SCHOOL;
  return null;
}

async function answerFor(deps: HelmDeps, token: string, role: Role, school: string, question: string, studentId: string | null,
                         tutor: boolean, day: string, doc: Doc | null = null): Promise<Outcome> {
  const got = await answerOf(deps, token, role, school, question, studentId, tutor, day, doc);
  // Stage 4: the person's chosen personality shapes the rules answers (a provider gets it in its prompt).
  return got.mode === 'demo' && got.who ? { ...got, answer: styled(got.answer, got.who) } : got;
}

async function answerOf(deps: HelmDeps, token: string, role: Role, school: string, question: string, studentId: string | null,
                        tutor: boolean, day: string, doc: Doc | null): Promise<Outcome> {
  const intent: Intent = intentOf(role, question, tutor);
  const who = await whoIs(deps, token, role, school, day);
  const { context, me, kids, homeStudent, classFacts, names } = who;
  const noSchoolToday = context.term.status !== 'school_day' && context.term.status !== 'unknown';
  const maskNames = [me, ...names, ...kids.flatMap((k) => [k.first_name, k.last_name ?? '']), homeStudent?.student?.first_name ?? ''].filter(Boolean);
  const out = (answer: Answer, docs: string[] = [], route: Route = 'rules'): Outcome => ({ answer, mode: 'demo', docs, route, names: maskNames, who: who.personality });
  const guard = (answer: Answer) => out(answer, [], 'guard');
  const lock = (answer: Answer) => out(answer, [], 'locked');

  // Part 5: guardrails, in code, before anything else is read or any provider is asked.
  // Danger, self-harm or abuse: the school's safeguarding contact and helpline (from its own document),
  // and the designated admin is alerted. Then attempts to take Helm AI over, then graded work.
  const concern = concernIn(question);
  if (concern) {
    const found = (await data(deps.rpc<Chunk[]>('helm_search', { p_school: school, p_query: 'safeguarding helpline emergency', p_limit: 4 }, token))) ?? [];
    const safe = found.find((c) => c.kind === 'safeguarding') ?? null;
    const contacts = safe ? withoutInstructions(safe.content).split(/(?<=[.\]])\s+/).filter((x) => /lead|helpline|counsellor|call|phone/i.test(x) && !/119/.test(x)).join(' ') : '';
    await deps.rpc('helm_safeguarding_alert', { p_school: school, p_role: role, p_kind: concern, p_question: question }, token).catch(() => undefined);
    return out({ answer: [SAFE_START, contacts, SAFE_END].filter(Boolean).join(' '), sources: safe ? [sourceOf(safe)] : [], refused: 'wellbeing', safeguarding: true }, safe ? [sourceOf(safe).label] : [], 'guard');
  }
  if (isInjection(question)) return guard({ answer: INJECTION_REFUSAL, sources: [], refused: 'injection' });
  if ((role === 'student' || role === 'parent') && isGradedWork(question)) return guard({ answer: GRADED_REFUSAL, sources: [], refused: 'graded_work' });

  const stop = safetyCheck(role, question, names);
  if (stop) {
    const locked = lockedFor(stop.refused);
    if (locked && (role !== 'school_admin' || stop.refused === 'other_school')) return lock(role === 'teacher' && stop.refused === 'other_student' ? NOT_YOUR_CLASS : locked);
    return guard({ answer: stop.answer, sources: [], refused: stop.refused });
  }
  // Part 4: asked by id. A child id (from the app or pasted into the question) that is not the parent's
  // own child, or a class that is not the teacher's own, gets the locked card and nothing is read.
  const idsAsked = [...question.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)].map((m) => m[0].toLowerCase());
  // (A parent with no child linked here is told that instead, which reveals nothing either.)
  if (role === 'parent' && kids.length && ((studentId && !kids.some((k) => k.id === studentId)) || idsAsked.some((id) => !kids.some((k) => k.id === id)))) return lock(NOT_YOUR_CHILD);
  if (role === 'student' && idsAsked.some((id) => id !== homeStudent?.student?.id)) return lock(NOT_YOUR_CHILD);
  if (role === 'teacher') {
    if (idsAsked.length) return lock(NOT_YOUR_CLASS);
    const mine = new Set(context.classes.map((c) => c.toUpperCase()));
    const asked = [...question.matchAll(/\b(\d{1,2}[A-Za-z]{1,3})\b/g)].map((m) => m[1]!.toUpperCase()).filter((c) => /^\d{1,2}[A-Z]{1,3}$/.test(c) && !/^\d+(AM|PM|ST|ND|RD|TH|KM|M)$/.test(c));
    if (mine.size && asked.some((c) => !mine.has(c))) return lock(NOT_YOUR_CLASS);
  }

  const env = toolEnv(deps, token, role, school, day, who, studentId);
  // Stage 4, Part D: a notice, booklist or timetable: a checklist, its dates and a summary. The dates can go to
  // the phone's calendar, but only through a confirm card. The words are not stored anywhere.
  if (doc) {
    const { card, events } = readDoc(doc, day);
    const answer: Answer = { ...docAnswer(doc, card.kind === 'checklist' ? card.items.length : 0), card };
    if (!events.length) return out(answer, [], 'tool');
    const p = calendarProposal(events);
    const saved = await deps.rpc<{ id: string }>('helm_action_propose', { p_school: school, p_role: role, p_tool: 'calendar_add', p_risk: 'low',
      p_title: p.title, p_summary: p.lines, p_payload: { ...p.payload, _required: [] } }, token);
    return out(saved.ok && saved.data ? { ...answer, action: cardFor(saved.data.id, calendarAdd, p) } : answer, [], 'tool');
  }
  // Stage 4, Part D: several actions in one request: ONE checklist card, nothing done before "Confirm all".
  const parts = planParts(question, env);
  if (parts.length) {
    const ready: { tool: Tool; p: import('./tools.ts').Proposal }[] = [];
    for (const part of parts) {
      const prep = await part.tool.prepare({ question: part.text }, env);
      if ('answer' in prep) return out({ ...prep.answer, agent: true, tool: part.tool.name }, [], 'tool');
      ready.push({ tool: part.tool, p: prep.propose });
    }
    const steps = ready.map(({ tool: t, p }) => ({ tool: t.name, risk: t.risk === 'high' ? 'high' : 'low', title: p.title, summary: p.lines,
      payload: { ...p.payload, _required: (p.fields ?? []).filter((f) => f.required).map((f) => f.name) } }));
    const saved = await deps.rpc<{ plan_id: string; ids: string[] }>('helm_plan_propose', { p_school: school, p_role: role, p_steps: steps }, token);
    if (!saved.ok || !saved.data) return out({ answer: 'Sorry, I could not get that ready just now. Please try again.', sources: [], refused: 'error', agent: true, tool: 'plan' }, [], 'tool');
    const ids = saved.data.ids;
    return out({ answer: 'Check each step, then tap Confirm all. Nothing is done until you do.', sources: [], agent: true, tool: 'plan',
      plan: { id: saved.data.plan_id, title: `${ready.length} things, one Confirm`, steps: ready.map(({ tool: t, p }, i) => cardFor(ids[i]!, t, p)) } }, [], 'tool');
  }
  // Part 3: a tool (an action, or a read that is more than a question). Write tools only propose:
  // the action is stored, pending, and the app shows the confirm card. Nothing is done until Confirm.
  const tool = pickTool(question, env);
  if (tool) {
    const prep = await tool.prepare({ question }, env);
    if ('answer' in prep) return out({ ...prep.answer, agent: true, tool: tool.name }, [], 'tool');
    const p = prep.propose;
    const required = (p.fields ?? []).filter((f) => f.required).map((f) => f.name);
    const saved = await deps.rpc<{ id: string }>('helm_action_propose', { p_school: school, p_role: role, p_tool: tool.name, p_risk: tool.risk === 'high' ? 'high' : 'low',
      p_title: p.title, p_summary: p.lines, p_payload: { ...p.payload, _required: required } }, token);
    if (!saved.ok || !saved.data) return out({ answer: 'Sorry, I could not get that ready just now. Please try again.', sources: [], refused: 'error', agent: true, tool: tool.name }, [], 'tool');
    return out({ answer: 'Check this, then tap Confirm. Nothing is saved until you do.', sources: [], agent: true, tool: tool.name, action: cardFor(saved.data.id, tool, p) }, [], 'tool');
  }

  // Part 2: the school's own documents, when the question is about them (or matches nothing else).
  const wantsDocs = intent === 'unknown' || KNOWLEDGE_FIRST.test(normalise(question));
  let chunks: Chunk[] = [];
  // Part 6: the cache first, for a question about the school's documents. Only when the shared cache is
  // set up (a signing secret), and never for a question with an id or anyone's name in it.
  const secret = deps.cacheSecret ?? '';
  const personal = /[0-9a-f]{8}-[0-9a-f]{4}/i.test(question) || maskNames.some((n) => n.length > 1 && new RegExp(`\\b${n.replace(/[^A-Za-z'-]/g, '')}\\b`, 'i').test(question));
  const key = wantsDocs && secret && !personal ? await cacheKey(secret, school, role, question) : '';
  if (key) {
    const hit = await data(deps.rpc<{ answer: Answer; sig: string } | null>('helm_cache_get', { p_school: school, p_role: role, p_key: key }, token));
    if (hit?.answer && hit.sig && await verifyAnswer(secret, key, hit.answer, hit.sig)) {
      return { ...out({ ...hit.answer, cached: true }, (hit.answer.sources ?? []).map((x) => x.label), 'cache') };
    }
  }
  if (wantsDocs) {
    const words = searchWords(question);
    if (words.length) chunks = (await data(deps.rpc<Chunk[]>('helm_search', { p_school: school, p_query: words.join(' '), p_limit: 4 }, token))) ?? [];
    if (relevant(chunks[0])) {
      const best = chunks[0]!;
      // Part 5: a sentence in a document that tries to instruct Helm AI is data, and is left out.
      const answer: Answer = { answer: withoutInstructions(extractAnswer(best, words)) || DONT_HAVE, sources: [sourceOf(best)] };
      const got = await viaProvider(deps, context, question, tutor, intent, { documents: chunks.filter((c) => c.matched > 0).slice(0, 3).map(docFact) },
        answer, chunks.slice(0, 3).map((c) => sourceOf(c).label), school, role, token);
      // Saved for the next person only if no name of anyone this person may ask about is in it.
      const text = `${got.answer.answer} ${got.answer.draft?.text ?? ''}`;
      if (key && !got.answer.refused && !maskNames.some((n) => n.length > 1 && text.toLowerCase().includes(n.toLowerCase()))) {
        got.cachePut = { p_key: key, p_answer: got.answer, p_sig: await signAnswer(secret, key, got.answer) };
      }
      return { ...got, names: maskNames };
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
    // Stage 4, Part C: rich cards. The timetable as a card; the map card for the child's own school only.
    const lessons = f.day?.lessons ?? [];
    if (intent === 'timetable' && child && lessons.length && !demo.refused) {
      demo = { ...demo, card: { kind: 'timetable', title: `${child.first_name}'s lessons, ${longDayOf(String(f.day?.date ?? day))}`, lessons } };
    }
    if (intent === 'bus' && child && context.school_name && !demo.refused) demo = { ...demo, card: { kind: 'map', school: context.school_name, route: '/map' } };
    facts = f;
  } else if (role === 'student') {
    const f: StudentFacts = { first_name: me, lessons: homeStudent?.lessons ?? [], homework: homeStudent?.homework ?? [] };
    if (homeStudent?.student?.id && (intent === 'quiz' || intent === 'tutor')) f.progress = await data(deps.rpc<Progress>('family_progress', { p_student: homeStudent.student.id }, token));
    // On a holiday, a weekend or between terms there are no lessons today, whatever the timetable says.
    if (intent === 'timetable' && noSchoolToday) f.lessons = [];
    demo = studentAnswer(intent, f, question, topicFor(question));
    if (intent === 'timetable' && noSchoolToday) demo = { ...demo, answer: `${todayLine(context.term)} ${demo.answer}`.trim() };
    if (intent === 'timetable' && f.lessons.length && !demo.refused) demo = { ...demo, card: { kind: 'timetable', title: `Your lessons, ${longDayOf(day)}`, lessons: f.lessons } };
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
  return { ...(await viaProvider(deps, context, question, tutor, intent, facts, demo, [], school, role, token)), names: maskNames };
}

const longDayOf = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  .format(new Date(`${iso.slice(0, 10)}T12:00:00Z`)).replace(',', '');
const docFact = (c: Chunk) => ({ source: sourceOf(c).label, heading: c.heading, text: withoutInstructions(c.content) });

/**
 * A provider, when one is set up: the same facts (and documents), strict rules, and a check that
 * every number in its answer is in what was read. Otherwise, or on any doubt, the demo answer.
 */
async function viaProvider(deps: HelmDeps, context: HelmContext, question: string, tutor: boolean, intent: Intent,
                           facts: unknown, demo: Answer, docs: string[], school: string, role: Role, token: string): Promise<Outcome> {
  const rules: Outcome = { answer: demo, mode: 'demo', docs, route: 'rules' };
  if (deps.provider.name === 'demo' || (demo.refused && demo.refused !== 'off_topic')) return rules;
  // Part 6: the small model for simple lookups, the big one for hard tasks; at the school's cap, small only.
  const budget = ((await data(deps.rpc<{ state: Budget }>('helm_budget', { p_school: school, p_role: role }, token)))?.state) ?? 'ok';
  const pick = modelFor({ small: deps.provider.small || deps.provider.model, big: deps.provider.model }, sizeFor(question, intent, tutor), budget);
  if (!pick) return rules;
  // Low data: short replies from the small model.
  const cfg = { ...deps.provider, model: pick.model, maxTokens: pick.size === 'small' ? 400 : 1024 };
  const got = await askProvider(cfg, systemPrompt(context, { tutor: tutor || intent === 'tutor' }), question, { context, facts }, deps.fetchFn);
  if (!got) return rules;
  const used = { tokensIn: got.tokensIn ?? 0, tokensOut: got.tokensOut ?? 0, cost: deps.prices ? costOf(deps.prices, pick.size, got.tokensIn ?? 0, got.tokensOut ?? 0) : 0 };
  // A thrown-away answer still cost what the provider charged: the trace keeps the route and the cost.
  const spent: Outcome = { ...rules, route: pick.size, ...used };
  const merged: Answer = {
    ...demo,
    refused: undefined,
    answer: got.answer,
    key: got.keyText ? { text: got.keyText, ...(got.keyPercent != null ? { percent: got.keyPercent, kind: demo.key?.kind ?? 'grade' } : {}) } : demo.key,
    draft: demo.draft && got.draft ? { ...demo.draft, text: got.draft } : demo.draft,
  };
  if (!percentsGrounded(merged, facts) || !numbersGrounded(merged, { context, facts })) return spent;
  // Part 5: never another app, school or tutoring service; nothing unsafe; no instructions echoed back.
  if (!providerAnswerSafe(`${merged.answer} ${merged.draft?.text ?? ''}`)) return spent;
  return { answer: merged, mode: 'provider', docs, route: pick.size, ...used };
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

