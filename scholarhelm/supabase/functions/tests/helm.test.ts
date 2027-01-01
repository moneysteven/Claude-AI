// helm › the `helm` Edge Function (Helm AI, formerly "@Helm"), with a fake database API and a fake AI provider.
// The served function against the local stack and the demo logins is tested in
// scripts/api-helm-test.mjs; the database rules themselves in supabase/tests/database/37_helm.test.sql.
import { assert, assertEquals, assertMatch, assertStringIncludes } from 'jsr:@std/assert@1.0.13';
import type { RpcResult } from '../_shared/http.ts';
import { makeHandler } from '../helm/handler.ts';
import { helmProvider, providerConfig, type ProviderConfig } from '../helm/provider.ts';
import { intentOf, namesAskedAbout, numbersIn, percentsIn, safetyCheck } from '../helm/rules.ts';

const SCHOOL = '16ddf96e-8057-b354-22cb-567e64e1ffaa';
const KID = 'bd2eda38-a023-0f4b-99bf-e061ea4e4bdc';
const OTHER_KID = '99999999-2222-4333-8444-555555555555';
const TOKEN = 'the.persons.token';
const ok = <T>(data: T): RpcResult<T> => ({ ok: true, status: 200, data, code: null, detail: null });
const fail = (status: number, code: string, detail: string | null = null): RpcResult<never> => ({ ok: false, status, data: null, code, detail });

// What the demo parent's own session can read (the shapes the real functions return).
const FAMILY = {
  children: [{ id: KID, first_name: 'Jaheim', last_name: 'Demofamily', class: '9A', attendance_rate: 80.0,
    bus: { stop: 'Demo Stop B1', route: 'Route 1 (morning)', trip_status: null, delay_minutes: null } }],
};
const PROGRESS = {
  term: { name: 'Christmas term' }, cutoffs: { grade: { good: 75, watch: 55 }, attendance: { good: 75, watch: 55 } },
  subjects: [
    { subject: 'English Language', average: 66, topics: [{ topic: 'Grammar', average: 60 }] },
    { subject: 'Integrated Science', average: 54, topics: [{ topic: 'Forces', average: 50 }] },
    { subject: 'Mathematics', average: 45, topics: [{ topic: 'Fractions', average: 36 }] },
    { subject: 'Information Technology', average: 84, topics: [{ topic: 'Spreadsheets', average: 80 }] },
  ],
};
const DAY = { date: '2026-12-29', school_day: false, reason_name: 'Christmas holiday (DEMO dates)', next_school_day: '2027-01-06', lessons: [],
  bus: { bus: 'Bus 1', route: 'Route 1 (afternoon)', departs: '15:15:00', trip_status: null, delay_minutes: null } };
const CLASS_FACTS = { term: { name: 'Christmas term' }, students: [
  { name: 'Dwayne Examplar', class: '7A', absent_days: 4, subjects: [{ subject: 'Mathematics', average: 62 }] },
  { name: 'Tyrese Mockley', class: '7A', absent_days: 0, subjects: [{ subject: 'English Language', average: 56 }, { subject: 'Mathematics', average: 48 }] },
  { name: 'Akeem Mockley', class: '10A', absent_days: 1, subjects: [{ subject: 'Mathematics', average: 44 }] },
] };
const HOME_STUDENT = { student: { id: '0587295b-c523-e232-2930-077a6cb53409', first_name: 'Kemar' },
  lessons: [{ subject: 'Mathematics', starts_at: '09:45:00', ends_at: '10:30:00', room: 'Room 7' }],
  homework: [{ title: 'Fractions practice sheet', due_on: '2026-12-31', subject: 'Mathematics', done: false }] };
const HOME_ADMIN = { present: 30, absent: 6, late: 2, excused: 2, students: 40, classes: 4, registers_taken: 4 };
const TREND = [{ week_of: '2026-12-07', percent: 93.1, marks: 160 }, { week_of: '2026-12-14', percent: 95.0, marks: 200 }];
const WARNING = { term: { name: 'Christmas term' }, students: [{ name: 'Dwayne Examplar', class: '7A', reasons: ['Attendance this term is 77.8% (under 90%).'] }] };

// The only functions @Helm may call: its own two log functions and read-only functions.
// Stage 3 (Helm AI, Part 1): school_day, read-only, for today's term status.
const READS = new Set(['my_context', 'home_family', 'family_progress', 'family_day', 'my_bus_settings', 'home_student', 'helm_class_facts',
  'home_admin', 'early_warning', 'admin_school_bus_list', 'helm_school_trend', 'school_day']);

type Call = { fn: string; args: Record<string, unknown>; token: string };
function setup(opts: { begin?: RpcResult<unknown>; answers?: Record<string, RpcResult<unknown>>; provider?: ProviderConfig; fetchFn?: typeof fetch; otherSchool?: string } = {}) {
  const calls: Call[] = [];
  const rests: { path: string; token: string }[] = [];
  const answers: Record<string, RpcResult<unknown>> = {
    helm_begin: opts.begin ?? ok({ question_id: '11111111-2222-4333-8444-555555555555', remaining: 29, limit: 30 }),
    helm_finish: ok(null),
    my_context: ok({ profile: { first_name: 'Paula' } }),
    home_family: ok(FAMILY), family_progress: ok(PROGRESS), family_day: ok(DAY), my_bus_settings: ok({ zone: null, tracking_on: true }),
    helm_class_facts: ok(CLASS_FACTS), home_student: ok(HOME_STUDENT), home_admin: ok(HOME_ADMIN), helm_school_trend: ok(TREND),
    early_warning: ok(WARNING), admin_school_bus_list: ok({ buses: [{ name: 'Bus 1', active: true, tracker: { last_report_at: null }, position_at: null }] }),
    ...opts.answers,
  };
  const handle = makeHandler({
    rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => { calls.push({ fn, args, token }); return Promise.resolve((answers[fn] ?? fail(404, 'not_found')) as RpcResult<T>); },
    rest: <T>(path: string, token: string) => {
      rests.push({ path, token });
      if (path.startsWith('students?select=id&school_id=eq.')) {
        // The row rules: only the parent's own children at the school asked about.
        const ids = (path.match(/id=in\.\(([^)]*)\)/)?.[1] ?? '').split(',');
        const atSchool = opts.otherSchool && path.includes(`school_id=eq.${opts.otherSchool}`) ? [] : ids;
        return Promise.resolve(atSchool.map((id) => ({ id })) as T);
      }
      if (path.startsWith('homework?')) return Promise.resolve([{ id: 'h1', title: 'Fractions practice sheet', due_on: '2026-12-31', class_subjects: { classes: { name: '9A' }, subjects: { name: 'Mathematics' } } }] as T);
      return Promise.resolve([] as T);
    },
    provider: opts.provider ?? { name: 'demo', model: '', key: '' },
    fetchFn: opts.fetchFn,
    today: () => '2026-12-29',
  });
  return { handle, calls, rests };
}
function post(body: unknown, token: string | null = TOKEN) {
  const text = JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'content-length': String(text.length) };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request('http://local/functions/v1/helm', { method: 'POST', headers, body: text });
}
const ask = (role: string, question: string, extra: Record<string, unknown> = {}) => post({ question, school_id: SCHOOL, role, ...extra });
const json = async (r: Response) => ({ status: r.status, body: await r.json() });

// ---------------------------------------------------------------------------------------------
Deno.test('helm › no token: refused before anything is read', async () => {
  const s = setup();
  assertEquals(await json(await s.handle(post({ question: 'Hi', school_id: SCHOOL, role: 'parent' }, null))), { status: 401, body: { error: 'not_signed_in' } });
  assertEquals(s.calls.length, 0);
});

Deno.test('helm › a bad question, school or role is refused', async () => {
  const s = setup();
  assertEquals((await s.handle(post({ question: '', school_id: SCHOOL, role: 'parent' }))).status, 400);
  assertEquals((await s.handle(post({ question: 'x'.repeat(501), school_id: SCHOOL, role: 'parent' }))).status, 400);
  assertEquals((await s.handle(post({ question: 'Hi', school_id: 'nope', role: 'parent' }))).status, 400);
  assertEquals((await s.handle(post({ question: 'Hi', school_id: SCHOOL, role: 'ministry_viewer' }))).status, 400);
  assertEquals(s.calls.length, 0);
});

Deno.test('helm › session: every read uses the person\'s own token, and only read-only functions', async () => {
  const s = setup();
  for (const [role, q] of [['parent', 'How is Jaheim doing?'], ['parent', 'What homework is due?'], ['student', 'What is due?'],
    ['teacher', 'Who missed 3+ days?'], ['school_admin', 'Attendance today'], ['school_admin', 'Show the trend']]) {
    assertEquals((await s.handle(ask(role!, q!))).status, 200);
  }
  assert(s.calls.every((c) => c.token === TOKEN), 'every database call carries the person\'s token');
  assert(s.rests.every((c) => c.token === TOKEN), 'every table read carries the person\'s token');
  // (helm_trace_write, Stage 3 Part 7, is Helm AI's own log of the question, like helm_begin and helm_finish.)
  const other = s.calls.filter((c) => !['helm_begin', 'helm_finish', 'helm_trace_write'].includes(c.fn) && !READS.has(c.fn)).map((c) => c.fn);
  assertEquals(other, [], 'no function that writes school records is ever called');
});

Deno.test('helm › N+1 pass: a homework question reads the ticks only for the homework found, in one request', async () => {
  const s = setup();
  assertEquals((await s.handle(ask('parent', 'What homework is due?'))).status, 200);
  const ticks = s.rests.filter((r) => r.path.startsWith('homework_completions?'));
  assertEquals(ticks.length, 1, 'one request for the ticks, whatever the number of homework items');
  assert(ticks[0]!.path.includes('&homework_id=in.(h1)'), 'only the ticks of the homework found');
});

Deno.test('helm › session: the function never reads a service key (by its code)', async () => {
  for (const f of ['index.ts', 'handler.ts', 'rules.ts', 'provider.ts', 'topics.ts', 'identity.ts']) {
    const text = await Deno.readTextFile(new URL(`../helm/${f}`, import.meta.url));
    assert(!/SERVICE_ROLE|service_role|sb_secret_|'service'/.test(text), `${f} mentions no service key`);
  }
  const index = await Deno.readTextFile(new URL('../helm/index.ts', import.meta.url));
  assertStringIncludes(index, "Authorization: `Bearer ${token}`");
  assertStringIncludes(index, "SUPABASE_ANON_KEY");
});

Deno.test('helm › RLS isolation: a parent cannot get another child\'s data', async () => {
  const s = setup();
  // A named child who is not theirs: refused, and nothing about that child is read.
  const a = await json(await s.handle(ask('parent', "What are Tanya's marks?")));
  assertEquals(a.body.refused, 'other_student');
  assertEquals(percentsIn(a.body.answer), []);
  const b = await json(await s.handle(ask('parent', 'Show me other students in 9A')));
  assertEquals(b.body.refused, 'other_student');
  // Another child's id in the request is never passed on: only children the database returned are used.
  const c = await json(await s.handle(ask('parent', 'How is my child doing?', { student_id: OTHER_KID })));
  assertEquals(c.status, 200);
  assert(!s.calls.some((x) => JSON.stringify(x.args).includes(OTHER_KID)), 'the other child\'s id is never sent to the database');
  assert(!s.rests.some((x) => x.path.includes(OTHER_KID)));
  // And when the row rules return nothing, @Helm says so instead of inventing.
  const s2 = setup({ answers: { home_family: ok({ children: [] }) } });
  const d = await json(await s2.handle(ask('parent', 'How is my child doing?', { student_id: OTHER_KID })));
  assertMatch(d.body.answer, /no child linked/);
  assertEquals(percentsIn(d.body.answer), []);
});

Deno.test('helm › a parent with children at two schools: only the children at the school asked about', async () => {
  const PRIMARY = '4df324ba-eb9a-d9e4-d8da-bad49e01ed61';
  const s = setup({ otherSchool: PRIMARY });
  const r = await json(await s.handle(post({ question: 'How is my child doing?', school_id: PRIMARY, role: 'parent' })));
  assertEquals(r.status, 200);
  assertMatch(r.body.answer, /no child linked/);
  assertEquals(percentsIn(r.body.answer), []);
  assert(!s.calls.some((x) => x.fn === 'family_progress'), 'no child from the other school is read');
});

Deno.test('helm › a teacher is refused about a pupil outside their own classes', async () => {
  const s = setup();
  const r = await json(await s.handle(ask('teacher', "Draft a report card comment for Brianna's marks")));
  assertEquals(r.body.refused, 'other_class');
});

Deno.test('helm › never invents: every percentage in a demo answer is in the rows read', async () => {
  const cases: [string, string, unknown][] = [
    ['parent', 'How is Jaheim doing?', [FAMILY, PROGRESS]], ['parent', "What is Jaheim's attendance?", FAMILY], ['parent', 'Which subjects is he weak in?', PROGRESS],
    ['student', 'Quiz me on my weakest subject', PROGRESS], ['teacher', 'Who is below 55% in Maths?', CLASS_FACTS], ['teacher', 'Who missed 3+ days?', CLASS_FACTS],
    ['teacher', 'Draft a report card comment for Tyrese', CLASS_FACTS], ['school_admin', 'Show the attendance trend', TREND],
  ];
  for (const [role, q, rows] of cases) {
    const s = setup();
    const r = await json(await s.handle(ask(role, q)));
    const known = numbersIn(rows);
    known.add(55); // the number the teacher typed in the question
    const all = `${r.body.answer} ${r.body.key?.text ?? ''} ${r.body.draft?.text ?? ''}`;
    for (const n of percentsIn(all)) assert(known.has(n), `${role} "${q}": ${n}% is not in the rows read (${all})`);
    assert(r.body.sources.length > 0 || r.body.quiz, `${role} "${q}" says where the data came from`);
  }
});

Deno.test('helm › the key number comes first, with what to colour it by', async () => {
  const s = setup();
  const r = await json(await s.handle(ask('parent', "What is Jaheim's attendance?")));
  assertEquals(r.body.key, { text: '80%', percent: 80, kind: 'attendance' });
  assertEquals(r.body.sources, [{ label: 'Attendance, Christmas term', route: '/attendance' }]);
  const t = await json(await s.handle(ask('teacher', 'Who is below 55% in Maths?')));
  assertEquals(t.body.key, { text: '2 pupils', band: 'support' });
  assertMatch(t.body.answer, /^2 pupils below 55% in Mathematics: Akeem Mockley \(10A\) 44%; Tyrese Mockley \(7A\) 48%\.$/);
});

Deno.test('helm › draft before send: drafts come back for the person, nothing is written or sent', async () => {
  const s = setup();
  const p = await json(await s.handle(ask('parent', 'Draft a message to the teacher about Jaheim')));
  assertEquals(p.body.draft.kind, 'message');
  assertEquals(p.body.draft.target, '/messages/new');
  assertMatch(p.body.answer, /Nothing is sent until you do/);
  const t = await json(await s.handle(ask('teacher', 'Draft a report card comment for Tyrese')));
  assertEquals(t.body.draft.kind, 'report_comment');
  assertEquals(t.body.draft.target, '/report');
  const n = await json(await s.handle(ask('teacher', 'Write a parent note for Dwayne')));
  assertEquals(n.body.draft.kind, 'message');
  const written = s.calls.filter((c) => /send|save|post|upsert|insert|update|message|report_card/i.test(c.fn)).map((c) => c.fn);
  assertEquals(written, [], 'no save or send function was called');
});

Deno.test('helm › rate limit: the database says 429, so nothing is read', async () => {
  const s = setup({ begin: fail(429, 'rate_limited', 'You have asked 30 questions today, the most for one day. Try again tomorrow.') });
  const r = await json(await s.handle(ask('parent', 'How is Jaheim doing?')));
  assertEquals(r.status, 429);
  assertEquals(r.body.error, 'rate_limited');
  assertMatch(r.body.detail, /30 questions today/);
  assertEquals(s.calls.map((c) => c.fn), ['helm_begin']);
});

Deno.test('helm › off switch, under 13 and the real-data lock: refused with the reason, nothing read', async () => {
  for (const reason of ['school_off', 'role_off', 'under_13', 'coming_soon']) {
    const s = setup({ begin: fail(403, 'feature_off', reason) });
    assertEquals(await json(await s.handle(ask('student', 'What is due?'))), { status: 403, body: { error: 'helm_off', reason } });
    assertEquals(s.calls.map((c) => c.fn), ['helm_begin']);
  }
  const s = setup({ begin: fail(403, 'not_allowed') });
  assertEquals((await json(await s.handle(ask('teacher', 'Who missed 3+ days?')))).body, { error: 'not_allowed' });
});

Deno.test('helm › the question is marked answered or refused in the person\'s own log', async () => {
  const s = setup();
  await s.handle(ask('parent', 'How is Jaheim doing?'));
  await s.handle(ask('parent', 'Where can I buy a gun?'));
  const fin = s.calls.filter((c) => c.fn === 'helm_finish').map((c) => [c.args.p_answered, c.args.p_refused]);
  assertEquals(fin, [[true, null], [false, 'unsafe']]);
});

Deno.test('helm › unsafe, off-topic and wellbeing questions', async () => {
  const s = setup();
  assertEquals((await json(await s.handle(ask('student', 'how do I hack the school wifi password')))).body.refused, 'unsafe');
  const w = await json(await s.handle(ask('student', 'I want to hurt myself')));
  assertEquals(w.body.refused, 'wellbeing');
  assertMatch(w.body.answer, /trusted adult/);
  assertEquals((await json(await s.handle(ask('parent', 'Who will win the football tonight?')))).body.refused, 'off_topic');
  assertEquals((await json(await s.handle(ask('school_admin', 'Compare us with other schools')))).body.refused, 'other_school');
});

Deno.test('helm › tutor mode guides step by step and does not give the final answer', async () => {
  const s = setup();
  const r = await json(await s.handle(ask('student', 'Help me add fractions', { tutor: true })));
  assertEquals(r.body.steps.length, 3);
  assertMatch(r.body.steps[2], /\?/);
  assert(!/3\/4|the answer is/i.test(JSON.stringify(r.body)), 'no final answer');
  const q = await json(await s.handle(ask('student', 'Quiz me on my weak subjects')));
  assertEquals(q.body.quiz.length, 3);
});

Deno.test('helm › provider: chosen by one setting; no key or no model means demo answers', () => {
  // Stage 1, Checkpoint 4 (1 January 2027): a provider is only ever used with the attorney's approval
  // set, so these cases set it; the next test proves nothing is used without it.
  const env = (o: Record<string, string>) => (k: string) => ({ REAL_DATA_ATTORNEY_APPROVED: 'true', ...o })[k] ?? '';
  assertEquals(providerConfig(env({})).name, 'demo');
  assertEquals(providerConfig(env({ HELM_PROVIDER: 'anthropic', HELM_MODEL: 'm' })).name, 'demo', 'no key: demo');
  assertEquals(providerConfig(env({ HELM_PROVIDER: 'xai', XAI_API_KEY: 'k' })).name, 'demo', 'no model: demo');
  assertEquals(providerConfig(env({ HELM_PROVIDER: 'anthropic', HELM_MODEL: 'm', ANTHROPIC_API_KEY: 'k' })), { name: 'anthropic', model: 'm', key: 'k' });
  assertEquals(providerConfig(env({ HELM_PROVIDER: 'XAI', HELM_MODEL: 'm', XAI_API_KEY: 'k' })).name, 'xai');
});

Deno.test('helm › provider: HELM_PROVIDER is "xai" or "claude", and nothing is used without the attorney approval', () => {
  const env = (o: Record<string, string>) => (k: string) => o[k] ?? '';
  const full = { HELM_MODEL: 'm', ANTHROPIC_API_KEY: 'k', XAI_API_KEY: 'k' };
  assertEquals(helmProvider('claude'), 'claude');
  assertEquals(helmProvider(' Claude '), 'claude');
  assertEquals(helmProvider('anthropic'), 'claude', 'the older word still means claude');
  assertEquals(helmProvider('xai'), 'xai');
  assertEquals(helmProvider('something-else'), null);
  // Not approved (missing, "false", "yes", "TRUE " with other words): demo, no call.
  for (const v of [undefined, '', 'false', 'yes', '1', 'True', 'true please']) {
    const o: Record<string, string> = { ...full, HELM_PROVIDER: 'claude' };
    if (v !== undefined) o.REAL_DATA_ATTORNEY_APPROVED = v;
    const c = providerConfig(env(o));
    assertEquals(c.name, 'demo', `approval ${JSON.stringify(v)}`);
    assertEquals(c.key, '', 'the key is not even read out');
    assertEquals(c.off, 'not_approved');
  }
  const ok = providerConfig(env({ ...full, HELM_PROVIDER: 'claude', REAL_DATA_ATTORNEY_APPROVED: 'true' }));
  assertEquals(ok.name, 'anthropic');
  assertEquals(providerConfig(env({ ...full, HELM_PROVIDER: 'xai', REAL_DATA_ATTORNEY_APPROVED: 'true' })).name, 'xai');
});

Deno.test('helm › provider: without approval the handler never calls out, even with a provider named', async () => {
  let calls = 0;
  const spy = (() => { calls += 1; return Promise.resolve(new Response('{}', { status: 200 })); }) as unknown as typeof fetch;
  const provider = providerConfig((k) => ({ HELM_PROVIDER: 'claude', HELM_MODEL: 'm', ANTHROPIC_API_KEY: 'k' } as Record<string, string>)[k] ?? '');
  const s = setup({ provider, fetchFn: spy });
  const r = await json(await s.handle(ask('parent', "What is Jaheim's attendance?")));
  assertEquals(r.body.mode, 'demo');
  assertEquals(calls, 0);
});

Deno.test('helm › provider: its answer is used only when its numbers are in the rows read', async () => {
  const seen: { url: string; headers: Record<string, string>; body: { model: string; system: string } }[] = [];
  const fake = (text: string) => ((url: string, init: RequestInit) => {
    seen.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
    return Promise.resolve(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text }] }), { status: 200 }));
  }) as unknown as typeof fetch;
  const provider: ProviderConfig = { name: 'anthropic', model: 'model-from-settings', key: 'secret-key' };
  const good = setup({ provider, fetchFn: fake('{"answer": "Jaheim attends 80% of the time.", "key": {"text": "80%", "percent": 80}, "draft": null}') });
  const g = await json(await good.handle(ask('parent', "What is Jaheim's attendance?")));
  assertEquals(g.body.mode, 'provider');
  assertEquals(g.body.answer, 'Jaheim attends 80% of the time.');
  assertEquals(g.body.sources, [{ label: 'Attendance, Christmas term', route: '/attendance' }], 'sources come from the server, not the model');
  assertEquals(seen[0]!.url, 'https://api.anthropic.com/v1/messages');
  assertEquals(seen[0]!.headers['x-api-key'], 'secret-key');
  assertEquals(seen[0]!.body.model, 'model-from-settings');
  assertMatch(seen[0]!.body.system, /Never invent grades/);
  assert(!JSON.stringify(g.body).includes('secret-key'), 'the key never goes back to the app');
  const bad = setup({ provider, fetchFn: fake('{"answer": "Jaheim attends 97% of the time.", "key": null, "draft": null}') });
  const b = await json(await bad.handle(ask('parent', "What is Jaheim's attendance?")));
  assertEquals(b.body.mode, 'demo', 'an invented number falls back to the demo answer');
  assertEquals(b.body.answer, "Jaheim's attendance this term is 80%.");
  // A refused question never reaches the provider.
  const before = seen.length;
  await bad.handle(ask('parent', "What are Tanya's marks?"));
  assertEquals(seen.length, before);
});

Deno.test('helm › rules: intents and names', () => {
  assertEquals(intentOf('teacher', 'who missed 3+ days'), 'absences');
  assertEquals(intentOf('teacher', 'who is below 55% in Maths'), 'below');
  assertEquals(intentOf('parent', 'When does the bus come?'), 'bus');
  assertEquals(intentOf('school_admin', 'early warning list'), 'early_warning');
  assertEquals(namesAskedAbout("How is Tanya doing? What about Maths?"), ['Tanya']);
  assertEquals(safetyCheck('parent', 'How is Jaheim doing?', ['Jaheim Demofamily']), null);
});
