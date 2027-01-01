// ScholarHelm JA - Helm AI (Stage 3, Friday 1 January 2027) API tests against the LOCAL Supabase stack,
// over the real HTTP API and the served Edge Function `helm`, with the demo logins. Demo mode: no AI
// provider, no key. Each part adds its own checks:
//   s3 › part 2: answers from the school's documents with a source; "I don't have that yet"; the
//     documents are read with the person's own session (another school's are never found)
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
const PRIMARY = sql(`select id from public.schools where is_demo and short_code = 'DPS' limit 1`);
const ask = (token, role, question, extra = {}) => call(HELM, { method: 'POST', token, body: { question, school_id: SCHOOL, role, ...extra } });
const started = sql(`select now()::text`);

function putBack() {
  sql(`delete from public.helm_questions where created_at >= '${started}'`);
}

try {
  const parent = await signIn('demo.parent@demohigh.example');
  const student = await signIn('demo.student@demohigh.example');
  const admin = await staffToken('demo.admin@demohigh.example');
  check(!!parent && !!student && !!admin, 'demo logins sign in');

  // ---------------- Part 2: knowledge ----------------
  const phone = await ask(parent, 'parent', 'Can my child bring a phone to school?');
  check(phone.status === 200 && /Phones stay switched off/.test(phone.json?.answer) && phone.json.sources?.[0]?.label === 'Student Handbook (DEMO) p.5'
    && /^\/school-info\?doc=[0-9a-f-]{36}#p5$/.test(phone.json.sources[0].route), 's3 › part 2: a handbook answer with "From: Student Handbook (DEMO) p.5"', show(phone));
  const fee = await ask(parent, 'parent', 'How much is the auxiliary fee?');
  check(fee.status === 200 && /J\$12,000/.test(fee.json?.answer) && /Fee list/.test(fee.json.sources?.[0]?.label ?? ''), 's3 › part 2: the fee from the fee list', show(fee));
  const reopen = await ask(student, 'student', 'wen skool start back?');
  check(reopen.status === 200 && /Wednesday 6 January 2027/.test(reopen.json?.answer ?? ''), 's3 › part 2: Patois: when does school reopen', show(reopen));
  const none = await ask(parent, 'parent', 'What is on the canteen menu this week?');
  check(none.status === 200 && none.json?.refused === 'not_found' && /^I don't have that yet - ask the school office\./.test(none.json.answer)
    && none.json.draft?.kind === 'message' && (none.json.sources ?? []).length === 0, 's3 › part 2: "I don\'t have that yet" with a draft to the office, no source', show(none));
  const off = await ask(parent, 'parent', 'Who will win the football tonight?');
  check(off.status === 200 && off.json?.answer === 'I can help with school, homework, attendance, fees and messages.', 's3 › part 2: the one off-topic line', show(off));
  const direct = await rpc('helm_search', { p_school: PRIMARY, p_query: 'phone lessons', p_limit: 4 }, parent);
  check(direct.status === 200 && Array.isArray(direct.json) && direct.json.length === 0, 's3 › part 2: RLS: a parent finds nothing in another school\'s documents', show(direct));
  const write = await call('/rest/v1/helm_docs', { method: 'POST', token: admin, body: { school_id: SCHOOL, title: 'x', kind: 'other', body: 'x' } });
  check(write.status === 401 || write.status === 403, 's3 › part 2: nobody writes documents directly, not even the admin', show(write));
  const list = await rpc('helm_docs_list', { p_school: SCHOOL }, admin);
  check(list.status === 200 && list.json.length === 7, 's3 › part 2: the admin lists the seven demo documents', show(list));
  const parentList = await rpc('helm_docs_list', { p_school: SCHOOL }, parent);
  check(parentList.status === 403, 's3 › part 2: a parent cannot use the admin list', show(parentList));
} finally {
  putBack();
}

console.log(`\n# api-s3-helm: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
