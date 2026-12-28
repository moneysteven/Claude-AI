// ScholarHelm JA - step 4c API tests against the LOCAL Supabase stack
// (Wednesday 16 December 2026).
//   slips ›    signed permission slip answers
//   import ›   parents and their children in one file, all or nothing
//   report ›   term report download (the data for the PDF)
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

async function oneFileImport() {
  const school = ctx.school;
  const n = String(stamp % 100000).padStart(5, '0');
  const people = [
    { kind: 'parent', first_name: 'Opal', last_name: 'Apionefile', email: `api-step4c-opal-${stamp}@example.test`, children: `API-${n}1`, relationship: 'mother' },
    { kind: 'student', first_name: 'Omar', last_name: 'Apionefile', student_number: `API-${n}1`, class: '7A', email: `api-step4c-omar-${stamp}@example.test` },
  ];
  let r = await fn('create_accounts', { school_id: school, source: 'import', people }, ctx.admin.token);
  const kinds = r.json?.accounts?.map((a) => a.kind).join(',');
  check(r.status === 200 && kinds === 'student,parent' && r.json.accounts.every((a) => a.ok && a.code), 'import › parents and children in one file (API)', show(r));
  for (const a of r.json?.accounts ?? []) made.push(sql(`select id from auth.users where email = '${a.login}'`));
  check(sql(`select count(*) from public.guardian_links g join public.students s on s.id = g.student_id
              join auth.users u on u.id = g.guardian_user_id where s.student_number = 'API-${n}1' and u.email = 'api-step4c-opal-${stamp}@example.test'`) === '1',
    'import: the parent is linked to the child added by the same file');

  // All or nothing: a fault planted for this test makes the parent's account fail after the student was made.
  sql(`create or replace function public.api_step4c_fault() returns trigger language plpgsql as $f$
       begin if (select first_name from public.profiles where id = new.user_id) = 'Faultplanted' then raise exception 'planted fault'; end if; return new; end $f$`);
  sql(`create trigger api_step4c_fault before insert on public.memberships for each row execute function public.api_step4c_fault()`);
  try {
    const bad = [
      { kind: 'parent', first_name: 'Faultplanted', last_name: 'Apionefile', email: `api-step4c-fault-${stamp}@example.test`, children: `API-${n}2` },
      { kind: 'student', first_name: 'Ossie', last_name: 'Apionefile', student_number: `API-${n}2`, class: '7A', email: `api-step4c-ossie-${stamp}@example.test` },
    ];
    r = await fn('create_accounts', { school_id: school, source: 'import', people: bad }, ctx.admin.token);
    check(r.status === 502 && r.json?.error === 'import_undone', 'import › all or nothing: one failed account undoes the import (API)', show(r));
    check(sql(`select count(*) from public.students where student_number = 'API-${n}2'`) === '0'
      && sql(`select count(*) from auth.users where email in ('api-step4c-fault-${stamp}@example.test', 'api-step4c-ossie-${stamp}@example.test')`) === '0',
      'import: after the undo there is no student record and no sign-in account');
    check(sql(`select count(*) from private.account_setups where login_email in ('api-step4c-fault-${stamp}@example.test', 'api-step4c-ossie-${stamp}@example.test') and voided_at is null`) === '0',
      'import: no code from the undone import works');
  } finally {
    sql('drop trigger if exists api_step4c_fault on public.memberships');
    sql('drop function if exists public.api_step4c_fault()');
  }
}

async function reportDownload() {
  const school = ctx.school;
  const kemar = sql(`select id from public.students where school_id = '${school}' and student_number = 'DHS-0001'`);
  const term = sql(`select term_id from public.report_cards where student_id = '${kemar}' and status = 'published' limit 1`);
  const parent = await person('reportparent', school, 'parent');
  sql(`insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, is_primary, emergency_contact) values ('${school}', '${kemar}', '${parent.id}', 'father', false, false)`);
  const other = await person('reportother', school, 'parent');
  let r = await rpc('term_report_download', { p_student: kemar, p_term: term }, parent.token);
  check(r.status === 200 && r.json?.student && Array.isArray(r.json?.subjects) && r.json?.demo === true && r.json?.downloaded_by === 'Api Reportparent',
    'report › parent downloads the released report (API)', show(r));
  check(sql(`select count(*) from public.audit_log where action = 'export' and table_name = 'report_cards' and actor_user_id = '${parent.id}'`) === '1',
    'report › each download is in the audit log (API)');
  r = await rpc('term_report_download', { p_student: kemar, p_term: term }, other.token);
  check(r.status === 403, 'report › another family cannot download it (API)', show(r));
  r = await rpc('term_report_download', { p_student: kemar, p_term: term });
  check(r.status === 401 || r.status === 403, 'report: signed out, nothing (API)', show(r));
  r = await call(`/rest/v1/rpc/term_report_download?p_student=${kemar}&p_term=${term}`, { token: parent.token });
  check(r.status !== 200, 'report: the download is POST only (API)', show(r));
}

async function setupCodes() {
  const school = ctx.school;
  const n = String(stamp % 100000).padStart(5, '0');
  let r = await fn('create_accounts', { school_id: school, source: 'invite',
    people: [{ kind: 'parent', first_name: 'Pearl', last_name: 'Apisharecode', email: `api-step4c-pearl-${stamp}@example.test`, children: 'DHS-0001', relationship: 'aunt' }] }, ctx.admin.token);
  const a = r.json?.accounts?.[0];
  for (const x of r.json?.accounts ?? []) made.push(sql(`select id from auth.users where email = '${x.login}'`));
  check(r.status === 200 && /^[0-9a-f-]{36}$/.test(a?.setup_id ?? '') && a?.code, 'codes: the made account carries its set-up id (API)', show(r));
  r = await fn('create_accounts', { school_id: school, source: 'import',
    people: [{ kind: 'student', first_name: 'Sam', last_name: 'Apisharecode', student_number: `API-${n}9`, class: '7A', email: `api-step4c-sam-${stamp}@example.test` },
             { kind: 'student', first_name: 'Nora', last_name: 'Apinoemail', student_number: `API-${n}8`, class: '7A' }] }, ctx.admin.token);
  const st = r.json?.accounts?.find((x) => x.name.startsWith('Sam'));
  const noEmail = r.json?.accounts?.find((x) => x.name.startsWith('Nora'));
  for (const x of r.json?.accounts ?? []) made.push(sql(`select id from auth.users where email = '${x.login}'`));

  r = await fn('send-setup-code', { action: 'status' }, ctx.admin.token);
  check(r.status === 200 && r.json?.email === false, 'codes › email is off until the owner sets the Resend key (API)', show(r));
  r = await fn('send-setup-code', { action: 'status' });
  check(r.status === 401, 'codes: signed out, the status is not given (API)', show(r));
  r = await fn('send-setup-code', { action: 'email', setup_id: a?.setup_id, code: a?.code }, ctx.admin.token);
  check(r.status === 503 && r.json?.error === 'email_off', 'codes › email answers email_off while it is off (API)', show(r));
  r = await fn('send-setup-code', { action: 'email', setup_id: a?.setup_id, code: 'not a code' }, ctx.admin.token);
  check(r.status === 400, 'codes: a badly shaped code is refused before anything else (API)', show(r));

  r = await rpc('setup_code_for_email', { p_setup: a?.setup_id, p_code: a?.code }, ctx.admin.token);
  check(r.status === 200 && r.json?.email === `api-step4c-pearl-${stamp}@example.test` && r.json?.first_name === 'Pearl',
    'codes › the email can go only to the address the account signs in with (API)', show(r));
  const wrong = (a?.code ?? '').startsWith('A') ? 'BBBBB-BBBBB' : 'AAAAA-AAAAA';
  r = await rpc('setup_code_for_email', { p_setup: a?.setup_id, p_code: wrong }, ctx.admin.token);
  check(r.status === 403, 'codes › a wrong code cannot be emailed (API)', show(r));
  // Owner, 27 December 2026: students sign in with an email now, so their code can be emailed too.
  r = await rpc('setup_code_for_email', { p_setup: st?.setup_id, p_code: st?.code }, ctx.admin.token);
  check(r.status === 200 && r.json?.email === `api-step4c-sam-${stamp}@example.test`, 'codes › a student\'s code goes only to their own sign-in email (API)', show(r));
  r = await rpc('setup_code_for_email', { p_setup: noEmail?.setup_id, p_code: 'ABCDE-23456' }, ctx.admin.token);
  check(r.status === 400, 'codes › a student with no sign-in email yet: refused (API)', show(r));
  r = await rpc('setup_code_for_email', { p_setup: a?.setup_id, p_code: a?.code }, ctx.parent2?.token ?? ANON);
  check(r.status === 401 || r.status === 403, 'codes: a parent cannot email a code (API)', show(r));
  if (ctx.otherSchool) {
    const other = await person('otheradmin', ctx.otherSchool, 'school_admin');
    r = await rpc('setup_code_for_email', { p_setup: a?.setup_id, p_code: a?.code }, other.token);
    check(r.status === 403, 'codes › another school\'s admin cannot email the code (API)', show(r));
  }
  const raw = (a?.code ?? '').replace('-', '');
  check(sql(`select count(*) from public.audit_log where coalesce(new_data::text, '') || coalesce(note, '') ilike '%${raw}%'`) === '0',
    'codes › the code is never written to the audit log (API)');
  check(sql(`select count(*) from public.audit_log where row_id = '${a?.setup_id}' and note = 'Set-up code sent by email'`) === '1',
    'codes: the email check is audit-logged (API)');
}

async function main() {
  ctx.school = sql(`select id from public.schools where short_code = 'DHS' and is_demo`);
  if (!ctx.school) throw new Error('Load the demo first (./scripts/load-demo.sh).');
  ctx.admin = await person('admin', ctx.school, 'school_admin');
  check(Boolean(ctx.admin.token), 'setup: the fake admin is signed in with the authenticator code');
  await slips();
  await oneFileImport();
  await reportDownload();
  ctx.otherSchool = sql(`select id from public.schools where is_demo and short_code <> 'DHS' order by short_code limit 1`);
  await setupCodes();
}

async function cleanup() {
  try {
    sql(`delete from public.guardian_links g using public.students s where s.id = g.student_id and s.student_number like 'API-%'`);
  } catch (e) { console.log(`# cleanup: ${e.message}`); }
  // Newest first: the admin goes last, after the links and codes it made.
  for (const id of made.filter(Boolean).reverse()) {
    try {
      sql(`delete from public.permission_slip_replies where answered_by = '${id}'`);
      sql(`delete from public.guardian_links where guardian_user_id = '${id}'`);
      sql(`update public.students set user_id = null where user_id = '${id}'`);
      sql(`delete from public.memberships where user_id = '${id}'`);
      sql(`delete from private.account_setups where user_id = '${id}' or created_by = '${id}'`);
      await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
    } catch (e) { console.log(`# cleanup: ${e.message}`); }
  }
  sql(`delete from public.students where student_number like 'API-%' and user_id is null`);
  sql(`delete from private.account_setups where student_number like 'API-%' and user_id is null`);
  sql(`delete from public.students where student_number like 'API-%' and user_id is null`);
}

try { await main(); } catch (e) { check(false, 'step 4c API tests ran to the end', e.message); }
await cleanup();
console.log(`\nstep 4c API: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
