// ScholarHelm JA - step 4c API tests against the LOCAL Supabase stack
// (Wednesday 16 December 2026).
//   slips ›    signed permission slip answers
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH and the demo loaded. Every account made here is fake
// and removed at the end.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const SERVICE = process.env.SERVICE_ROLE_KEY;
const DB = process.env.DB_URL;
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(API) || !DB || !/@(127\.0\.0\.1|localhost):/.test(DB)) {
  console.error('Refusing to run: API tests only run against the local stack.');
  process.exit(2);
}

let passed = 0, failed = 0;
function check(ok, name, detail = '') {
  if (ok) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.log(`not ok - ${name}${detail ? `\n    # ${detail}` : ''}`); }
}
const show = (r) => `got ${r.status} ${typeof r.json === 'string' ? r.json.slice(0, 200) : JSON.stringify(r.json)?.slice(0, 300)}`;

async function call(path, { method = 'GET', token, key = ANON, body, raw } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  const type = res.headers.get('content-type') ?? '';
  if (type.includes('application/pdf')) {
    const bytes = Buffer.from(await res.arrayBuffer());
    return { status: res.status, json: null, bytes, type, headers: res.headers };
  }
  let json = null; const text = await res.text();
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json, type, headers: res.headers };
}
const rpc = (name, body, token) => call(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: body ?? {} });
const fn = (name, body, token) => call(`/functions/v1/${name}`, { method: 'POST', token, body });
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();

function totp(base32, at = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = crypto.createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

const stamp = Date.now();
const password = 'Fake-step4c-words-2027';
const made = [];

/** A fake account in the demo school; staff get an authenticator sign-in (aal2). */
async function person(kind, school, role) {
  const email = `api-step4c-${kind}-${stamp}@example.test`;
  let r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE, body: { email, password, email_confirm: true } });
  const id = r.json?.id; made.push(id);
  sql(`insert into public.profiles (id, first_name, last_name, is_demo) values ('${id}', 'Api', '${kind[0].toUpperCase()}${kind.slice(1)}', true)`);
  sql(`insert into public.memberships (user_id, school_id, role) values ('${id}', '${school}', '${role}')`);
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  let token = r.json?.access_token;
  if (role === 'parent') return { id, token };
  r = await call('/auth/v1/factors', { method: 'POST', token, body: { factor_type: 'totp', friendly_name: 'Fake phone' } });
  const factor = r.json?.id, secret = r.json?.totp?.secret;
  r = await call(`/auth/v1/factors/${factor}/challenge`, { method: 'POST', token, body: {} });
  r = await call(`/auth/v1/factors/${factor}/verify`, { method: 'POST', token, body: { challenge_id: r.json?.id, code: totp(secret) } });
  token = r.json?.access_token;
  return { id, token };
}

export const ctx = {};

async function slips() {
  const school = ctx.school;
  const slip = sql(`select id from public.permission_slips where title = 'Trip to Hope Gardens (DEMO)'`);
  const child = sql(`select s.id from public.students s join public.classes c on c.id = s.class_id
                      where c.school_id = '${school}' and c.name = '7A' and s.student_number <> 'DHS-0001' and s.deleted_at is null order by s.student_number limit 1`);
  const parent = await person('parent', school, 'parent');
  sql(`insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact) values ('${school}', '${child}', '${parent.id}', 'mother', false, false)`);
  const other = await person('otherparent', school, 'parent');
  const base = { p_slip: slip, p_student: child, p_yes: true, p_declared: true };

  let r = await rpc('answer_permission_slip', { ...base, p_signed_name: null, p_signature: null }, parent.token);
  check(r.status === 400, 'slips › answer needs a signature (API)', show(r));
  r = await rpc('answer_permission_slip', { p_slip: slip, p_student: child, p_yes: true }, parent.token);
  check(r.status === 404 || r.status === 400, 'slips: the old answer without a signature no longer exists (API)', show(r));
  const big = Array.from({ length: 40 }, () => Array.from({ length: 1200 }, (_, i) => (i * 7) % 120));
  r = await rpc('answer_permission_slip', { ...base, p_signed_name: 'Api Parent', p_signature: big }, parent.token);
  check(r.status === 400 || r.status === 413, 'slips › oversized signature refused (API)', show(r));
  r = await rpc('answer_permission_slip', { ...base, p_signed_name: 'Api Parent', p_signature: [[10, 10, 330, 10]] }, parent.token);
  check(r.status === 400, 'slips: a point outside the box is refused (API)', show(r));
  r = await rpc('answer_permission_slip', { ...base, p_signed_name: 'Api Parent', p_signature: [[10, 10, 20, 30, 40, 20]] }, other.token);
  check(r.status === 403, 'slips: another family cannot sign for the child (API)', show(r));
  r = await rpc('answer_permission_slip', { ...base, p_signed_name: 'Api Parent', p_signature: [[10, 10, 20, 30, 40, 20]], p_note: 'Fake note' }, parent.token);
  check(r.status === 200 && r.json?.signature_kind === 'drawn', 'slips › signed answer stored with the signer\'s account (API)', show(r));
  check(sql(`select answered_by || '|' || signed_name || '|' || signature::text from public.permission_slip_replies where slip_id = '${slip}' and student_id = '${child}'`)
    === `${parent.id}|Api Parent|[[10, 10, 20, 30, 40, 20]]`, 'slips: the server keeps the account, the name and the strokes');

  r = await call(`/rest/v1/permission_slip_replies?slip_id=eq.${slip}&select=signed_name,signature`, { token: other.token });
  check(r.status === 200 && Array.isArray(r.json) && r.json.length === 0, 'slips › another family cannot read the signature (API)', show(r));
  r = await rpc('permission_slip_status', { p_slip: slip }, other.token);
  check(r.status === 403, 'slips: another family cannot open the class answers (API)', show(r));
  r = await call(`/rest/v1/permission_slip_replies?slip_id=eq.${slip}&student_id=eq.${child}&select=signed_name,signature`, { token: parent.token });
  check(r.status === 200 && r.json?.[0]?.signed_name === 'Api Parent', 'slips: the family reads its own signed answer (API)', show(r));
  r = await rpc('permission_slip_status', { p_slip: slip }, ctx.admin.token);
  const row = Array.isArray(r.json) ? r.json.find((x) => x.student_id === child) : null;
  check(r.status === 200 && row?.signed_name === 'Api Parent' && row?.signature?.[0]?.[0] === 10 && row?.account === 'Api Parent' && row?.answered_at,
    'slips › teacher view shows the signature, name and time (API, school admin)', show(r));
  check(Number(sql(`select count(*) from public.audit_log where table_name = 'permission_slip_replies' and actor_user_id = '${parent.id}'`)) >= 1,
    'slips: signing is in the audit log (API)');
  sql(`delete from public.permission_slip_replies where slip_id = '${slip}' and student_id = '${child}'`);
}

async function main() {
  ctx.school = sql(`select id from public.schools where short_code = 'DHS' and is_demo`);
  if (!ctx.school) throw new Error('Load the demo first (./scripts/load-demo.sh).');
  ctx.admin = await person('admin', ctx.school, 'school_admin');
  check(Boolean(ctx.admin.token), 'setup: the fake admin is signed in with the authenticator code');
  await slips();
}

async function cleanup() {
  for (const id of made.filter(Boolean)) {
    try {
      sql(`delete from public.permission_slip_replies where answered_by = '${id}'`);
      sql(`delete from public.guardian_links where guardian_user_id = '${id}'`);
      sql(`delete from public.memberships where user_id = '${id}'`);
      await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
    } catch (e) { console.log(`# cleanup: ${e.message}`); }
  }
}

try { await main(); } catch (e) { check(false, 'step 4c API tests ran to the end', e.message); }
await cleanup();
console.log(`\nstep 4c API: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
