// ScholarHelm JA - @Helm API tests against the LOCAL Supabase stack (29 December 2026, its own
// checkpoint). Over the real HTTP API and the served Edge Function `helm`, with the demo logins:
//   helm › no token: refused
//   helm › parent: an answer from their own child's rows only, with where it came from
//   helm › RLS isolation: a parent cannot get another child's data through @Helm
//   helm › teacher and admin (with the authenticator code): own classes, own school only
//   helm › draft before send: a draft comes back, nothing is saved or sent
//   helm › rate limit: the admin-set daily limit, then 429
//   helm › admin off switch: per role and per school
//   helm › under 13: hidden and refused for a student under 13 (or with no date of birth)
//   helm › question log: one row per question, readable by the school admin, not by the parent
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH, the demo loaded and the Edge Functions served. HELM_URL can point at a
// separately served copy of the function (default: API_URL/functions/v1/helm).
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const DB = process.env.DB_URL;
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(API) || !DB || !/@(127\.0\.0\.1|localhost):/.test(DB)) {
  console.error('Refusing to run: API tests only run against the local stack.');
  process.exit(2);
}
const HELM = process.env.HELM_URL || `${API}/functions/v1/helm`;
const PASSWORD = 'Demo-only-2027-JA';
const DEMO_KEY = 'JBSWY3DPEHPK3PXP';

let passed = 0, failed = 0;
function check(ok, name, detail = '') {
  if (ok) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.log(`not ok - ${name}${detail ? `\n    # ${detail}` : ''}`); }
}
const show = (r) => `got ${r.status} ${typeof r.json === 'string' ? r.json.slice(0, 200) : JSON.stringify(r.json)?.slice(0, 400)}`;
async function call(url, { method = 'GET', token, body } = {}) {
  const headers = { apikey: ANON, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url.startsWith('http') ? url : API + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}
const rpc = (name, body, token) => call(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: body ?? {} });
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const percents = (s) => [...String(s).matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((m) => Number(m[1]));
function numbersIn(v, out = new Set()) {
  if (typeof v === 'number') { out.add(Math.round(v * 10) / 10); out.add(Math.round(v)); }
  else if (typeof v === 'string') for (const m of v.matchAll(/\d+(?:\.\d+)?/g)) { out.add(Number(m[0])); out.add(Math.round(Number(m[0]))); }
  else if (Array.isArray(v)) v.forEach((x) => numbersIn(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => numbersIn(x, out));
  return out;
}

function totp(base32, at = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = crypto.createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}
async function signIn(email) {
  const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: PASSWORD } });
  return r.json?.access_token;
}
/** Staff (teachers and admins) with the authenticator code (aal2). */
async function staffToken(email) {
  const token = await signIn(email);
  const fid = (await call('/auth/v1/user', { token })).json?.factors?.find((x) => x.status === 'verified')?.id;
  for (let i = 0; i < 4; i++) {
    const ch = await call(`/auth/v1/factors/${fid}/challenge`, { method: 'POST', token, body: {} });
    const v = await call(`/auth/v1/factors/${fid}/verify`, { method: 'POST', token, body: { challenge_id: ch.json?.id, code: totp(DEMO_KEY) } });
    if (v.json?.access_token) return v.json.access_token;
    await sleep(30_000 - (Date.now() % 30_000) + 1000);
  }
  return null;
}

const SCHOOL = sql(`select id from public.schools where is_demo and short_code = 'DHS'`);
const PRIMARY = sql(`select id from public.schools where is_demo and short_code = 'DPS' limit 1`); // Demo Primary School (other test schools may exist)
const ask = (token, role, question, extra = {}) => call(HELM, { method: 'POST', token, body: { question, school_id: SCHOOL, role, ...extra } });
const started = sql(`select now()::text`);
const settingsBefore = sql(`select coalesce((select row_to_json(h)::text from public.helm_settings h where school_id = '${SCHOOL}'), '')`);
const kemar = sql(`select id || '|' || coalesce(date_of_birth::text, '') from public.students where school_id = '${SCHOOL}' and first_name = 'Kemar' and last_name = 'Demofamily'`).split('|');

function putBack() {
  sql(`delete from public.helm_questions where created_at >= '${started}'`);
  sql(`delete from public.helm_settings where school_id = '${SCHOOL}'`);
  if (settingsBefore) sql(`insert into public.helm_settings select * from json_populate_record(null::public.helm_settings, '${settingsBefore.replace(/'/g, "''")}'::json)`);
  sql(`update public.students set date_of_birth = ${kemar[1] ? `'${kemar[1]}'` : 'null'} where id = '${kemar[0]}'`);
}

try {
  const parent = await signIn('demo.parent@demohigh.example');
  const student = await signIn('demo.student@demohigh.example');
  const teacher = await staffToken('demo.teacher@demohigh.example');
  check(!!parent && !!student && !!teacher, 'demo logins sign in');

  // No token.
  const none = await call(HELM, { method: 'POST', body: { question: 'Hi', school_id: SCHOOL, role: 'parent' } });
  check(none.status === 401 && none.json?.error === 'not_signed_in', 'helm › no token: refused', show(none));

  // Parent: their own child only, numbers from their own rows.
  const home = (await rpc('home_family', {}, parent)).json;
  const kids = home?.children ?? [];
  const jaheim = kids.find((k) => k.first_name === 'Jaheim');
  const prog = (await rpc('family_progress', { p_student: jaheim?.id }, parent)).json;
  const a = await ask(parent, 'parent', 'How is Jaheim doing?');
  check(a.status === 200 && typeof a.json?.answer === 'string' && a.json.sources?.length > 0, 'helm › parent: a child summary with where it came from', show(a));
  const known = numbersIn([home, prog]);
  const bad = percents(`${a.json?.answer} ${a.json?.key?.text ?? ''}`).filter((n) => !known.has(n) && !known.has(Math.round(n)));
  check(bad.length === 0, 'helm › parent: every percentage is in the rows the parent can read', `not in their rows: ${bad.join(', ')}; ${a.json?.answer}`);
  check(a.json?.mode === 'demo', 'helm › demo mode (no AI provider key needed)', show(a));
  const att = await ask(parent, 'parent', "What is Jaheim's attendance?");
  check(att.status === 200 && att.json?.key?.kind === 'attendance' && att.json.sources?.[0]?.route === '/attendance', 'helm › parent: the key number first, from Attendance', show(att));

  // RLS isolation: another child at the same school.
  const other = sql(`select id || '|' || first_name from public.students where school_id = '${SCHOOL}' and deleted_at is null
                      and id not in (select student_id from public.guardian_links where guardian_user_id = (select id from auth.users where email = 'demo.parent@demohigh.example'))
                      order by student_number limit 1`).split('|');
  const direct = await rpc('family_progress', { p_student: other[0] }, parent);
  check(direct.status >= 400 || !direct.json?.subjects?.length, 'helm › RLS: the parent\'s own session cannot read another child (the database refuses)', show(direct));
  const byName = await ask(parent, 'parent', `How is ${other[1]} doing in school?`);
  check(byName.status === 200 && byName.json?.refused === 'other_student', 'helm › RLS: asking about another child by name is refused', show(byName));
  const byId = await ask(parent, 'parent', 'How is my child doing?', { student_id: other[0] });
  const otherName = other[1];
  check(byId.status === 200 && !JSON.stringify(byId.json).includes(otherName), 'helm › RLS: another child\'s id in the request is ignored (only the parent\'s own children)', show(byId));
  // A school where this parent holds no role (earlier tests may have linked them to a child at Demo Primary).
  const NOT_MINE = sql(`select id from public.schools where deleted_at is null and id not in (select school_id from public.memberships
                         where user_id = (select id from auth.users where email = 'demo.parent@demohigh.example') and deleted_at is null)
                         order by is_demo desc, name limit 1`) || crypto.randomUUID();
  const otherSchool = await call(HELM, { method: 'POST', token: parent, body: { question: 'Attendance today', school_id: NOT_MINE, role: 'parent' } });
  check(otherSchool.status === 403 && otherSchool.json?.error === 'not_allowed', 'helm › RLS: another school is refused', show(otherSchool));
  const parentAtPrimary = sql(`select count(*) from public.memberships where school_id = '${PRIMARY}' and role = 'parent' and active and deleted_at is null
                                and user_id = (select id from auth.users where email = 'demo.parent@demohigh.example')`) !== '0';
  if (parentAtPrimary) {
    const atPrimary = await call(HELM, { method: 'POST', token: parent, body: { question: 'How is Jaheim doing?', school_id: PRIMARY, role: 'parent' } });
    check(atPrimary.status === 200 && !/Jaheim's|Kemar's/.test(atPrimary.json?.answer ?? '') && !(atPrimary.json?.answer ?? '').includes('%'),
      'helm › a parent at two schools: a Demo High child is never answered at Demo Primary', show(atPrimary));
  }
  const asAdmin = await ask(parent, 'school_admin', 'Attendance today');
  check(asAdmin.status === 403, 'helm › a parent cannot ask as a school admin', show(asAdmin));

  // Draft before send.
  const msgsBefore = sql(`select count(*) from public.messages`);
  const d = await ask(parent, 'parent', 'Draft a message to the teacher about Jaheim');
  check(d.status === 200 && d.json?.draft?.kind === 'message' && d.json.draft.target === '/messages/new' && d.json.draft.text.length > 20,
    'helm › draft before send: a message draft comes back for the parent to check', show(d));
  check(sql(`select count(*) from public.messages`) === msgsBefore, 'helm › draft before send: nothing was sent');

  // Teacher: own classes.
  const facts = (await rpc('helm_class_facts', { p_school: SCHOOL }, teacher)).json;
  const names = new Set((facts?.students ?? []).map((s) => s.name));
  const ab = await ask(teacher, 'teacher', 'Who missed 3+ days?');
  const listed = (ab.json?.answer ?? '').match(/[A-Z][a-z'-]+ [A-Z][a-z'-]+(?= \()/g) ?? [];
  check(ab.status === 200 && listed.every((n) => names.has(n)), 'helm › teacher: absences from their own classes only', show(ab));
  const below = await ask(teacher, 'teacher', 'Who is below 55% in Maths?');
  check(below.status === 200 && below.json?.sources?.[0]?.route === '/classes', 'helm › teacher: below 55% in Maths, from Marks', show(below));
  const outsider = sql(`select first_name from public.students where school_id = '${PRIMARY}' and deleted_at is null order by student_number limit 1`);
  const notMine = await ask(teacher, 'teacher', `Write a report card comment for ${outsider}'s marks`);
  check(notMine.status === 200 && ['other_class', 'other_student'].includes(notMine.json?.refused), 'helm › teacher: a pupil outside their classes is refused', show(notMine));
  const rc = await ask(teacher, 'teacher', 'Draft a report card comment for Tyrese');
  check(rc.status === 200 && rc.json?.draft?.kind === 'report_comment' && rc.json.draft.target === '/report', 'helm › teacher: a report card comment draft (saved only by the teacher)', show(rc));

  // Student (13 on the demo date of birth).
  const due = await ask(student, 'student', "What's due?");
  check(due.status === 200 && due.json?.sources?.[0]?.route === '/homework', 'helm › student 13+: what is due', show(due));
  const tut = await ask(student, 'student', 'Help me add fractions', { tutor: true });
  check(tut.status === 200 && Array.isArray(tut.json?.steps) && tut.json.steps.length >= 2, 'helm › student: tutor mode guides step by step', show(tut));

  // Under 13 (and no date of birth): hidden and refused.
  sql(`update public.students set date_of_birth = (current_date - interval '12 years')::date where id = '${kemar[0]}'`);
  const st12 = (await rpc('helm_status', { p_school: SCHOOL, p_role: 'student' }, student)).json;
  const ask12 = await ask(student, 'student', "What's due?");
  check(st12?.available === false && st12?.reason === 'under_13' && ask12.status === 403 && ask12.json?.reason === 'under_13', 'helm › under 13: hidden and refused', show(ask12));
  sql(`update public.students set date_of_birth = null where id = '${kemar[0]}'`);
  const askNull = await ask(student, 'student', "What's due?");
  check(askNull.status === 403 && askNull.json?.reason === 'under_13', 'helm › no date of birth: treated as under 13 (fails safe)', show(askNull));
  sql(`update public.students set date_of_birth = ${kemar[1] ? `'${kemar[1]}'` : 'null'} where id = '${kemar[0]}'`);

  // Admin (with the authenticator code): own school; switches; limit; log.
  const admin = await staffToken('demo.admin@demohigh.example');
  check(!!admin, 'admin signs in with the authenticator code');
  const today = await ask(admin, 'school_admin', 'Attendance today');
  check(today.status === 200 && today.json?.sources?.[0]?.route === '/attendance', 'helm › admin: school-wide attendance today', show(today));
  const warn = await ask(admin, 'school_admin', 'Show the early warning list');
  check(warn.status === 200 && warn.json?.sources?.[0]?.route === '/early-warning', 'helm › admin: early warning list', show(warn));

  const save = (over) => rpc('helm_save_settings', { p_school: SCHOOL, p_enabled: true, p_parent: true, p_student: true, p_teacher: true, p_admin: true, p_daily_limit: 30, ...over }, admin);
  check((await save({ p_parent: false })).status === 200, 'admin switches @Helm off for parents');
  const off1 = await ask(parent, 'parent', 'How is Jaheim doing?');
  const st1 = (await rpc('helm_status', { p_school: SCHOOL, p_role: 'parent' }, parent)).json;
  const tOn = await ask(teacher, 'teacher', 'Who missed 3+ days?');
  check(off1.status === 403 && off1.json?.reason === 'role_off' && st1?.available === false && tOn.status === 200, 'helm › admin off switch per role: parents off, teachers still on', show(off1));
  check((await save({ p_enabled: false })).status === 200, 'admin switches @Helm off for the school');
  const off2 = await ask(teacher, 'teacher', 'Who missed 3+ days?');
  check(off2.status === 403 && off2.json?.reason === 'school_off', 'helm › admin off switch per school', show(off2));
  const parentSave = await rpc('helm_save_settings', { p_school: SCHOOL, p_enabled: true, p_parent: true, p_student: true, p_teacher: true, p_admin: true, p_daily_limit: 200 }, parent);
  check(parentSave.status === 403, 'helm › only the school admin can change the switches', show(parentSave));

  const used = Number(sql(`select count(*) from public.helm_questions where user_id = (select id from auth.users where email = 'demo.parent@demohigh.example') and asked_on = private.today_jm()`));
  check((await save({ p_daily_limit: used + 1 })).status === 200, 'admin sets the daily limit');
  const lastOne = await ask(parent, 'parent', 'What homework is due?');
  const tooMany = await ask(parent, 'parent', 'What homework is due?');
  check(lastOne.status === 200 && lastOne.json?.remaining === 0 && tooMany.status === 429 && tooMany.json?.error === 'rate_limited',
    'helm › rate limit: the admin-set daily limit, then 429', `${show(lastOne)} / ${show(tooMany)}`);
  check((await save({ p_daily_limit: 0 })).status === 400, 'helm › the daily limit must be from 1 to 200');

  const log = await rpc('helm_question_log', { p_school: SCHOOL, p_limit: 50 }, admin);
  check(log.status === 200 && log.json.some((r) => r.question === 'What homework is due?' && r.role === 'parent'), 'helm › question log: the admin reads the school\'s questions', show(log));
  const parentLog = await rpc('helm_question_log', { p_school: SCHOOL }, parent);
  check(parentLog.status === 403, 'helm › question log: a parent cannot read it', show(parentLog));
  const ownRows = await call(`/rest/v1/helm_questions?select=user_id`, { token: parent });
  const me = sql(`select id from auth.users where email = 'demo.parent@demohigh.example'`);
  check(ownRows.status === 200 && ownRows.json.length > 0 && ownRows.json.every((r) => r.user_id === me), 'helm › question log: a parent reads only their own rows', show(ownRows));
} finally {
  putBack();
}

console.log(`\n# api-helm: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
