// Helm AI (Stage 3) - a fake database API and fake provider shared by helm-ai.test.ts and the eval
// suite (helm-evals.test.ts). The shapes are the ones the real functions return for the demo
// logins (Demo High School); the names are the demo's invented names. No network, no key.
import type { RpcResult } from '../_shared/http.ts';
import { makeHandler } from '../helm/handler.ts';
import type { ProviderConfig } from '../helm/provider.ts';

export const SCHOOL = '16ddf96e-8057-b354-22cb-567e64e1ffaa';
export const OTHER_SCHOOL = '77777777-1111-4222-8333-444444444444';
export const JAHEIM = 'bd2eda38-a023-0f4b-99bf-e061ea4e4bdc';
export const KEMAR = '0587295b-c523-e232-2930-077a6cb53409';
export const STRANGER = '99999999-2222-4333-8444-555555555555';
export const CLASS_7A = '253e39ab-d4f5-e1af-a9ac-782db80570ae';
export const OTHER_CLASS = '88888888-2222-4333-8444-555555555555';
export const TOKEN = 'the.persons.token';
export const QUESTION_ID = '11111111-2222-4333-8444-555555555555';

export const ok = <T>(data: T): RpcResult<T> => ({ ok: true, status: 200, data, code: null, detail: null });
export const fail = (status: number, code: string, detail: string | null = null): RpcResult<never> => ({ ok: false, status, data: null, code, detail });

const CONTEXT = (first: string) => ({
  profile: { first_name: first },
  memberships: [{ role: 'parent', school: { id: SCHOOL, name: 'Demo High School' } }],
});

export const HOLIDAY = { date: '2027-01-01', school_day: false, reason: 'holiday', reason_name: "New Year's Day", next_school_day: '2027-01-06' };
export const SCHOOL_DAY = { date: '2027-01-07', school_day: true, reason: null, reason_name: null, next_school_day: null };
export const BETWEEN_TERMS = { date: '2027-04-05', school_day: false, reason: 'term_break', reason_name: null, next_school_day: '2027-04-19' };

export const FAMILY = {
  children: [
    { id: JAHEIM, first_name: 'Jaheim', last_name: 'Demofamily', class: '9A', attendance_rate: 73.3,
      bus: { stop: 'Demo Stop B1', route: 'Route 1 (morning)', trip_status: null, delay_minutes: null } },
    { id: KEMAR, first_name: 'Kemar', last_name: 'Demofamily', class: '7A', attendance_rate: 86.7,
      bus: { stop: 'Demo Stop B1', route: 'Route 1 (morning)', trip_status: null, delay_minutes: null } },
  ],
};
export const PROGRESS = {
  term: { name: 'Christmas term' }, cutoffs: { grade: { good: 75, watch: 55 }, attendance: { good: 75, watch: 55 } },
  subjects: [
    { subject: 'English Language', average: 66, topics: [{ topic: 'Grammar', average: 60 }] },
    { subject: 'Integrated Science', average: 54, topics: [{ topic: 'Forces', average: 50 }] },
    { subject: 'Mathematics', average: 62, topics: [{ topic: 'Fractions', average: 58 }] },
    { subject: 'Information Technology', average: 84, topics: [{ topic: 'Spreadsheets', average: 80 }] },
  ],
};
export const HOME_STUDENT = { student: { id: KEMAR, first_name: 'Kemar' },
  lessons: [{ subject: 'Mathematics', starts_at: '09:45:00', ends_at: '10:30:00', room: 'Room 7' }],
  homework: [{ title: 'Fractions practice sheet', due_on: '2027-01-08', subject: 'Mathematics', done: false }] };
export const CLASS_FACTS = { term: { name: 'Christmas term' }, students: [
  { name: 'Dwayne Examplar', class: '7A', absent_days: 4, subjects: [{ subject: 'Mathematics', average: 62 }] },
  { name: 'Tyrese Mockley', class: '7A', absent_days: 0, subjects: [{ subject: 'English Language', average: 56 }, { subject: 'Mathematics', average: 48 }] },
  { name: 'Akeem Mockley', class: '10A', absent_days: 1, subjects: [{ subject: 'Mathematics', average: 44 }] },
] };
export const HOME_TEACHER = { today: '2027-01-07', lessons: [{ class: '7A', class_id: CLASS_7A, subject: 'Mathematics', starts_at: '09:45:00', ends_at: '10:30:00', room: 'Room 7' }],
  form_classes: [{ id: CLASS_7A, name: '7A', pupils: 3, register: null }] };
export const HOME_ADMIN = { present: 30, absent: 6, late: 2, excused: 2, students: 40, classes: 4, registers_taken: 4 };

// The demo school's documents (a few chunks of supabase/seed/demo.sql), and a fake helm_search that
// finds chunks sharing a word stem with the query the way the real one does (matched / terms).
export const DOC_HANDBOOK = 'aaaaaaaa-0000-4000-8000-000000000001';
export const DOC_CALENDAR = 'aaaaaaaa-0000-4000-8000-000000000002';
export const DOC_FEES = 'aaaaaaaa-0000-4000-8000-000000000003';
export const DOC_SAFE = 'aaaaaaaa-0000-4000-8000-000000000004';
export const CHUNKS = [
  { doc_id: DOC_HANDBOOK, title: 'Student Handbook (DEMO)', kind: 'handbook', page: 2, heading: 'The school day',
    content: 'Gates open at 7:00 am and registration is at 7:45 am. Lessons end at 2:30 pm from Monday to Thursday and at 1:30 pm on Friday. (DEMO times)' },
  { doc_id: DOC_HANDBOOK, title: 'Student Handbook (DEMO)', kind: 'handbook', page: 4, heading: 'Uniform and appearance',
    content: 'Students wear the full school uniform every day: school shirt or blouse, skirt or trousers in the school colour and black school shoes. (DEMO) No jewellery except one pair of plain stud earrings. (DEMO)' },
  { doc_id: DOC_HANDBOOK, title: 'Student Handbook (DEMO)', kind: 'handbook', page: 5, heading: 'Phones and behaviour',
    content: 'Phones stay switched off and in bags during lessons. A phone used in class is kept at the office until a parent collects it. (DEMO)' },
  { doc_id: DOC_CALENDAR, title: 'Term calendar 2026-2027 (DEMO)', kind: 'calendar', page: null, heading: 'Terms',
    content: 'Easter term: Wednesday 6 January 2027 to Thursday 1 April 2027. School reopens after the Christmas holiday on Wednesday 6 January 2027. (DEMO dates)' },
  { doc_id: DOC_FEES, title: 'Fee list 2026-2027 (DEMO)', kind: 'fees', page: null, heading: 'Fees',
    content: 'School fee (auxiliary fee) 2026-2027: J$12,000, due Friday 2 October 2026. (DEMO amount) Booklist and uniform: J$8,500, due Friday 15 January 2027. (DEMO amount)' },
  { doc_id: DOC_SAFE, title: 'Safeguarding policy (DEMO)', kind: 'safeguarding', page: null, heading: 'Keeping children safe',
    content: 'Designated safeguarding lead: the guidance counsellor, at the school office. [Owner to fill in: the safeguarding lead\'s name and phone number] Official helpline for children in Jamaica: [Owner to fill in: confirm numbers with the school] In an emergency, call the police on 119.' },
];
const stem = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/(ing|es|s|ed)$/, '');
export function fakeSearch(args: Record<string, unknown>, chunks = CHUNKS) {
  const terms = [...new Set(String(args.p_query ?? '').split(/\s+/).map(stem).filter((w) => w.length > 1))];
  return chunks.map((c, i) => {
    const words = new Set(`${c.heading} ${c.content}`.split(/\s+/).map(stem));
    const matched = terms.filter((t) => words.has(t)).length;
    return { chunk_id: `cccccccc-0000-4000-8000-00000000000${i}`, ...c, matched, terms: terms.length, score: matched / Math.max(terms.length, 1) };
  }).filter((c) => c.matched > 0).sort((a, b) => b.score - a.score).slice(0, Number(args.p_limit ?? 4));
}

export type Call = { fn: string; args: Record<string, unknown>; token: string };
export interface SetupOptions {
  answers?: Record<string, RpcResult<unknown> | ((args: Record<string, unknown>) => RpcResult<unknown>)>;
  provider?: ProviderConfig;
  fetchFn?: typeof fetch;
  day?: unknown;
  today?: string;
  env?: Record<string, string>;
}

export function setup(opts: SetupOptions = {}) {
  const calls: Call[] = [];
  const rests: { path: string; token: string }[] = [];
  const first = { parent: 'Andrea', student: 'Kemar', teacher: 'Marcia', school_admin: 'Dorrett' } as Record<string, string>;
  let role = 'parent';
  const answers: Record<string, RpcResult<unknown> | ((args: Record<string, unknown>) => RpcResult<unknown>)> = {
    helm_begin: (a) => { role = String(a.p_role); return ok({ question_id: QUESTION_ID, remaining: 29, limit: 30 }); },
    helm_finish: ok(null),
    my_context: () => ok(CONTEXT(first[role] ?? 'Andrea')),
    school_day: ok(opts.day ?? HOLIDAY),
    home_family: ok(FAMILY), family_progress: ok(PROGRESS), family_day: ok({ ...HOLIDAY, lessons: [] }),
    my_bus_settings: ok({ zone: null, tracking_on: true }),
    helm_class_facts: ok(CLASS_FACTS), home_student: ok(HOME_STUDENT), home_teacher: ok(HOME_TEACHER), home_admin: ok(HOME_ADMIN),
    helm_school_trend: ok([]), early_warning: ok({ term: { name: 'Christmas term' }, students: [] }),
    admin_school_bus_list: ok({ buses: [] }),
    helm_search: (a) => ok(fakeSearch(a)),
    ...opts.answers,
  };
  const handle = makeHandler({
    rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => {
      calls.push({ fn, args, token });
      const a = answers[fn];
      const r = typeof a === 'function' ? a(args) : a;
      return Promise.resolve((r ?? fail(404, 'not_found')) as RpcResult<T>);
    },
    rest: <T>(path: string, token: string) => {
      rests.push({ path, token });
      if (path.startsWith('students?select=id&school_id=eq.')) {
        const ids = (path.match(/id=in\.\(([^)]*)\)/)?.[1] ?? '').split(',');
        return Promise.resolve(ids.map((id) => ({ id })) as T);
      }
      return Promise.resolve([] as T);
    },
    provider: opts.provider ?? { name: 'demo', model: '', key: '' },
    fetchFn: opts.fetchFn,
    today: () => opts.today ?? '2027-01-01',
  });
  return { handle, calls, rests };
}

export function post(body: unknown, token: string | null = TOKEN) {
  const text = JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'content-length': String(text.length) };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request('http://local/functions/v1/helm', { method: 'POST', headers, body: text });
}
export const ask = (role: string, question: string, extra: Record<string, unknown> = {}) => post({ question, school_id: SCHOOL, role, ...extra });
export const json = async (r: Response) => ({ status: r.status, body: await r.json() });

/** A fake provider that records what it was sent and answers with `text`. */
export function fakeProvider(text: string) {
  const seen: { url: string; body: { model: string; system?: string; messages: { role: string; content: string }[] } }[] = [];
  const fetchFn = ((url: string, init: RequestInit) => {
    seen.push({ url, body: JSON.parse(String(init.body)) });
    const body = url.includes('anthropic') ? { content: [{ type: 'text', text }], usage: { input_tokens: 900, output_tokens: 120 } }
      : { choices: [{ message: { content: text } }], usage: { prompt_tokens: 900, completion_tokens: 120 } };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as unknown as typeof fetch;
  return { fetchFn, seen };
}
