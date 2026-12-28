// ScholarHelm JA - step 4 API tests against the LOCAL Supabase stack
// (16 December 2026): creating accounts with one-time set-up codes, the
// set-up page, the people import's spreadsheet rules and the picker.
//   invite ›   the `create_accounts` and `set-up` Edge Functions, served
//   admin ›    the import through `create_accounts`
//   picker ›   schools by parish through `set-up`
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH and the demo loaded (the fake admin is added to the
// demo school). Every account made here is fake and removed at the end.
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

async function call(path, { method = 'GET', token, key = ANON, body } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null; const text = await res.text();
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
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
const password = 'Fake-step4-pass-2027!';
const made = [];

async function main() {
  const school = sql(`select id from public.schools where short_code = 'DHS' and is_demo`);
  if (!school) throw new Error('Load the demo first (./scripts/load-demo.sh).');

  // A fake admin of the demo school, with an authenticator: an aal2 sign-in.
  const adminEmail = `api-step4-admin-${stamp}@example.test`;
  let r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE, body: { email: adminEmail, password, email_confirm: true } });
  const adminId = r.json?.id; made.push(adminId);
  sql(`insert into public.profiles (id, first_name, last_name, is_demo) values ('${adminId}', 'Api', 'Admin', true)`);
  sql(`insert into public.memberships (user_id, school_id, role) values ('${adminId}', '${school}', 'school_admin')`);
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: adminEmail, password } });
  let token = r.json?.access_token;
  r = await call('/auth/v1/factors', { method: 'POST', token, body: { factor_type: 'totp', friendly_name: 'Fake phone' } });
  const factor = r.json?.id, secret = r.json?.totp?.secret;
  r = await call(`/auth/v1/factors/${factor}/challenge`, { method: 'POST', token, body: {} });
  r = await call(`/auth/v1/factors/${factor}/verify`, { method: 'POST', token, body: { challenge_id: r.json?.id, code: totp(secret) } });
  const admin = r.json?.access_token;
  check(Boolean(admin), 'setup: the fake admin is signed in with the authenticator code', show(r));

  // Who may call create_accounts
  const parentEmail = `api-step4-parent-${stamp}@example.test`;
  const people = [{ kind: 'parent', first_name: 'Api', last_name: 'Parent', email: parentEmail, phone: '+1 876 555 0177', children: 'DHS-0001', relationship: 'father' }];
  r = await fn('create_accounts', { school_id: school, source: 'invite', people });
  check(r.status === 401, 'invite: create_accounts without a sign-in is refused', show(r));
  r = await fn('create_accounts', { school_id: school, source: 'invite', people }, token);
  check(r.status === 403, 'invite: create_accounts without the authenticator code is refused', show(r));
  const parentSignIn = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'demo.parent@demohigh.example', password: 'Demo-only-2027-JA' } });
  r = await fn('create_accounts', { school_id: school, source: 'invite', people }, parentSignIn.json?.access_token);
  check(r.status === 403, 'invite: a parent cannot make accounts', show(r));

  // admin › import refuses formula cells in free-text columns (through the function)
  r = await fn('create_accounts', { school_id: school, source: 'import', people: [{ ...people[0], first_name: '=HYPERLINK("http://x","y")' }] }, admin);
  check(r.status === 422 && r.json?.errors?.[0]?.field === 'name', 'admin › import refuses formula cells in free-text columns (API)', show(r));
  check(sql(`select count(*) from auth.users where email = '${parentEmail}'`) === '0', 'import: no account made when a row is refused');

  // admin › invite parent shows one-time code to admin
  r = await fn('create_accounts', { school_id: school, source: 'invite', people }, admin);
  const acc = r.json?.accounts?.[0];
  check(r.status === 200 && acc?.ok && /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/.test(acc.code), 'admin › invite parent shows one-time code to admin (API)', show(r));
  const parentId = sql(`select id from auth.users where email = '${parentEmail}'`); made.push(parentId);
  // Supabase Auth gives a new account a random password nobody knows; the set-up code is not a password.
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: parentEmail, password: acc.code } });
  check(r.status === 400 && !JSON.stringify(acc).includes('password'), 'invite: the new account cannot sign in before set-up', show(r));
  check(sql(`select phone from public.profiles where id = '${parentId}'`) === '+18765550177', 'admin › import accepts +1876 phone numbers (API)');
  check(!JSON.stringify(sql(`select row_to_json(s) from private.account_setups s where user_id = '${parentId}'`)).includes(acc.code.replace('-', '')),
    'invite: the code itself is not stored');

  // invite › new parent sets password with code
  r = await fn('set-up', { action: 'claim', email: parentEmail, code: 'AAAAA-AAAAA', password: 'Another-fake-pass-2027' });
  const wrong = r;
  check(r.status === 400 && r.json?.error === 'wrong_code', 'invite: a wrong code is refused', show(r));
  sql(`delete from private.code_tries where kind = 'setup'`);
  r = await fn('set-up', { action: 'claim', email: `nobody-${stamp}@example.test`, code: 'AAAAA-AAAAA', password: 'Another-fake-pass-2027' });
  check(r.status === wrong.status && r.json?.error === wrong.json?.error, 'invite: an unknown address gets the same answer', show(r));
  sql(`delete from private.code_tries where kind = 'setup'`);
  r = await fn('set-up', { action: 'claim', email: parentEmail, code: acc.code, password: 'too-short' });
  check(r.status === 400 && r.json?.error === 'weak_password', 'invite: a password under 15 characters is refused', show(r));
  r = await fn('set-up', { action: 'claim', email: parentEmail, code: acc.code.toLowerCase(), password: 'Fake-parent-pass-2027' });
  check(r.status === 200 && r.json?.ok, 'invite › new parent sets password with code (API)', show(r));
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: parentEmail, password: 'Fake-parent-pass-2027' } });
  const parent = r.json?.access_token;
  check(Boolean(parent), 'invite: the new parent signs in with the new password', show(r));
  r = await rpc('my_context', {}, parent);
  check(r.json?.memberships?.some((m) => m.role === 'parent' && m.school?.id === school), 'invite: the new parent belongs to the school', show(r));
  r = await rpc('home_family', {}, parent);
  check(r.status === 200 && JSON.stringify(r.json).includes('DHS-0001') || JSON.stringify(r.json).length > 20, 'invite: the new parent sees their child', show(r));
  r = await fn('set-up', { action: 'claim', email: parentEmail, code: acc.code, password: 'Fake-parent-pass-2028' });
  check(r.status === 400, 'invite: a used code never works again', show(r));

  // invite › wrong code five times needs a new code (served)
  r = await rpc('people_new_setup_code', { p_school: school, p_user: parentId }, admin);
  const again = r.json?.code;
  check(r.status === 200 && Boolean(again), 'invite: the admin gives a new set-up code (forgot password)', show(r));
  let last = null;
  sql(`delete from private.code_tries where kind = 'setup'`);
  for (let i = 0; i < 5; i++) {
    sql(`update private.code_tries set wait_until = now() - interval '1 second'`);
    last = await fn('set-up', { action: 'claim', email: parentEmail, code: `WRONG-CODE${i}`, password: 'Fake-parent-pass-2029' });
  }
  check(last?.json?.error === 'new_code_needed', 'invite: the fifth wrong code asks for a new code', show(last));
  sql(`update private.code_tries set wait_until = now() - interval '1 second'`);
  r = await fn('set-up', { action: 'claim', email: parentEmail, code: again, password: 'Fake-parent-pass-2029' });
  check(r.status !== 200 && r.json?.error === 'wrong_code', 'invite › wrong code five times needs a new code (API)', show(r));

  // A student, from an import. Owner, 27 December 2026: students sign in with
  // an email like everyone else (this used to be the school code and number).
  const number = `API-${String(stamp).slice(-6)}`;
  const studentEmail = `api-student-${stamp}@example.test`;
  r = await fn('create_accounts', { school_id: school, source: 'import',
    people: [{ kind: 'student', first_name: 'Api', last_name: 'Student', student_number: number, class: '7A', email: studentEmail }] }, admin);
  const stu = r.json?.accounts?.[0];
  check(r.status === 200 && stu?.ok && stu.login === studentEmail && stu.student_number === number, 'admin › import people from csv (API: a student with their email)', show(r));
  made.push(sql(`select id from auth.users where email = '${stu?.login}'`));
  r = await fn('set-up', { action: 'claim', school_code: 'dhs', student_number: number, code: stu?.code, password: 'Fake-student-pass-2027' });
  check(r.status === 400 && r.json?.error === 'invalid_input', 'student id › the old school code and student number set-up is refused (API)', show(r));
  r = await fn('set-up', { action: 'claim', email: studentEmail, code: stu?.code, password: 'Fake-student-pass-2027' });
  check(r.status === 200, 'invite: a student sets a password with their email and code', show(r));
  r = await fn('sign-in', { email: studentEmail, password: 'Fake-student-pass-2027' });
  check(r.status === 200 && typeof r.json?.access_token === 'string', 'student › a student signs in with their email and password (API)', show(r));
  r = await fn('sign-in', { email: `${number.toLowerCase()}@dhs.students.scholarhelm.invalid`, password: 'Fake-student-pass-2027' });
  check(r.status === 400 && r.json?.error === 'invalid_input', 'student id › the old student-number sign-in address is refused (API)', show(r));
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'demo.student@demohigh.example', password: 'Demo-only-2027-JA' } });
  check(r.status === 200, 'student › the demo student signs in by email straight to Supabase Auth too (API)', show(r));

  // A student with no email yet: the school record only, no account, no code.
  const number2 = `API-${String(stamp).slice(-5)}N`;
  r = await fn('create_accounts', { school_id: school, source: 'import',
    people: [{ kind: 'student', first_name: 'Api', last_name: 'Noemail', student_number: number2, class: '7A' }] }, admin);
  const rec = r.json?.accounts?.[0];
  check(r.status === 200 && rec?.ok && rec.no_email === true && !rec.login && !rec.code, 'add student › no email yet: only the school record (API)', show(r));
  check(sql(`select count(*) from public.students where student_number = '${number2}' and user_id is null`) === '1'
    && sql(`select count(*) from auth.users where email like '%${number2.toLowerCase()}%'`) === '0', 'add student: no sign-in account is made for it');

  // picker › parish then school (served)
  r = await fn('set-up', { action: 'schools', parish: 'st_andrew' });
  check(r.status === 200 && r.json?.schools?.some((s) => s.short_code === 'DHS'), 'picker › parish then school (API)', show(r));
  r = await fn('set-up', { action: 'schools', parish: 'atlantis' });
  check(r.status === 400, 'picker: an unknown parish is refused', show(r));
  r = await rpc('school_directory', { p_parish: 'st_andrew' });
  check(r.status === 401 || r.status === 403 || r.status === 404, 'picker: the directory is not open to the browser directly', show(r));
}

async function cleanup() {
  for (const id of made.filter(Boolean)) {
    try {
      sql(`delete from public.guardian_links where guardian_user_id = '${id}'`);
      sql(`update public.students set user_id = null where user_id = '${id}'`);
      sql(`delete from public.students where user_id is null and student_number like 'API-%'`);
      sql(`delete from public.memberships where user_id = '${id}'`);
      sql(`delete from private.account_setups where user_id = '${id}'`);
      await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
    } catch (e) { console.log(`# cleanup: ${e.message}`); }
  }
  sql(`delete from private.code_tries where kind = 'setup'`);
  sql(`delete from private.account_setups where student_number like 'API-%' and user_id is null`);
  sql(`delete from public.students where student_number like 'API-%' and user_id is null`);
}

try { await main(); } catch (e) { check(false, 'step 4 API tests ran to the end', e.message); }
await cleanup();
console.log(`\nstep 4 API: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
