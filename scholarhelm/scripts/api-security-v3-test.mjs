// ScholarHelm JA - security v3 API tests against the LOCAL Supabase stack
// (owner, 15 December 2026, "five security features"):
//   mfa ›      authenticator app, backup codes, removing it
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH (to give one fake account a staff role and to look
// at what is stored). Every account here is fake and removed at the end.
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
const show = (r) => `got ${r.status} ${typeof r.json === 'string' ? r.json.slice(0, 200) : JSON.stringify(r.json)?.slice(0, 200)}`;

async function call(path, { method = 'GET', token, key = ANON, body, headers: extra = {} } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json', ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null; const text = await res.text();
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}
const rpc = (name, body, token) => call(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: body ?? {} });
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();
const sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());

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
const password = 'Fake-test-pass-2027!';
const users = [];
async function makeUser(tag) {
  const email = `api-v3-${tag}-${stamp}@example.test`;
  const r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE, body: { email, password, email_confirm: true } });
  if (!r.json?.id) throw new Error(`could not make a test account: ${show(r)}`);
  users.push(r.json.id);
  return { email, id: r.json.id };
}
const signIn = (email, pw = password) => call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pw } });

/** Set up an authenticator on this sign-in; returns the factor, its secret and an aal2 token. */
async function enrol(token) {
  let r = await call('/auth/v1/factors', { method: 'POST', token, body: { factor_type: 'totp', friendly_name: 'Fake phone', issuer: 'ScholarHelm JA' } });
  const factor = r.json?.id, secret = r.json?.totp?.secret, qr = r.json?.totp?.qr_code, uri = r.json?.totp?.uri;
  r = await call(`/auth/v1/factors/${factor}/challenge`, { method: 'POST', token, body: {} });
  r = await call(`/auth/v1/factors/${factor}/verify`, { method: 'POST', token, body: { challenge_id: r.json?.id, code: totp(secret) } });
  return { factor, secret, qr, uri, aal2: r.json?.access_token, verify: r };
}
/** A fresh code on an existing sign-in (the next 30-second code, so it is never one already used). */
async function freshCode(token, factor, secret) {
  const ch = await call(`/auth/v1/factors/${factor}/challenge`, { method: 'POST', token, body: {} });
  let r = await call(`/auth/v1/factors/${factor}/verify`, { method: 'POST', token, body: { challenge_id: ch.json?.id, code: totp(secret) } });
  if (r.status !== 200) {
    await sleep(31 - (Date.now() / 1000) % 30);
    const ch2 = await call(`/auth/v1/factors/${factor}/challenge`, { method: 'POST', token, body: {} });
    r = await call(`/auth/v1/factors/${factor}/verify`, { method: 'POST', token, body: { challenge_id: ch2.json?.id, code: totp(secret) } });
  }
  return r.json?.access_token;
}
const waitOver = (uid, kind) => sql(`update private.code_tries set wait_until = now() - interval '1 second' where kind = '${kind}' and subject = '${uid}'`);

async function main() {
  // ================================================================ mfa
  {
    const u = await makeUser('mfa');
    const s1 = (await signIn(u.email)).json;
    // mfa › set up shows QR and confirms code
    const e = await enrol(s1.access_token);
    check(typeof e.qr === 'string' && /<svg[\s>]/.test(e.qr) && /<\/svg>\s*$/.test(e.qr) && !/<script|\son\w+=/i.test(e.qr),
      'mfa › set up shows QR (Supabase Auth gives an SVG picture with no script)', String(e.qr).slice(0, 120));
    check(/^otpauth:\/\/totp\/ScholarHelm%20JA:/.test(e.uri ?? '') && /issuer=ScholarHelm%20JA/.test(e.uri) && /digits=6/.test(e.uri) && /period=30/.test(e.uri),
      'mfa: the QR holds a standard otpauth address (Google Authenticator, Authy, Microsoft Authenticator)', e.uri);
    check(e.verify.status === 200 && claims(e.aal2).aal === 'aal2', 'mfa › set up confirms code (a right 6-digit code gives aal2)', show(e.verify));
    const ch = await call(`/auth/v1/factors/${e.factor}/challenge`, { method: 'POST', token: s1.access_token, body: {} });
    const wrong = String((Number(totp(e.secret)) + 1) % 1_000_000).padStart(6, '0');
    let r = await call(`/auth/v1/factors/${e.factor}/verify`, { method: 'POST', token: s1.access_token, body: { challenge_id: ch.json?.id, code: wrong } });
    check(r.status >= 400, 'mfa: a wrong code is refused', show(r));

    // mfa › backup codes shown once, stored hashed, each works once
    r = await rpc('make_backup_codes', {}, s1.access_token);
    check(r.status === 403 && r.json?.message === 'mfa_required', 'mfa: backup codes need the authenticator code first', show(r));
    r = await rpc('make_backup_codes', {}, e.aal2);
    const codes = r.json?.codes ?? [];
    check(r.status === 200 && codes.length === 10 && codes.every((c) => /^[a-hj-np-z2-9]{4}-[a-hj-np-z2-9]{4}-[a-hj-np-z2-9]{4}$/.test(c)),
      'mfa › backup codes shown once: 10 codes after the code', show(r));
    const stored = sql(`select string_agg(encode(code_hash, 'hex'), ',') from private.mfa_backup_codes where user_id = '${u.id}'`).split(',');
    const expected = codes.map((c) => crypto.createHash('sha256').update(`${u.id}:${c.replace(/-/g, '')}`).digest('hex'));
    check(stored.length === 10 && expected.every((h) => stored.includes(h)) && !stored.some((h) => codes.some((c) => h.includes(Buffer.from(c).toString('hex')))),
      'mfa › backup codes stored hashed (only a salted SHA-256 of each is on the server)', `${stored.length} stored`);
    r = await rpc('backup_codes_status', {}, e.aal2);
    check(r.status === 200 && r.json?.left === 10 && !JSON.stringify(r.json).includes(codes[0]), 'mfa: Settings sees "10 left", never the codes again', show(r));
    r = await call('/rest/v1/mfa_backup_codes?select=*', { token: e.aal2 });
    check(r.status >= 400 || (Array.isArray(r.json) && r.json.length === 0), 'mfa: the codes table cannot be read from the browser', show(r));

    // Lost phone: a new sign-in, password only.
    const s2 = (await signIn(u.email)).json;
    r = await rpc('my_context', {}, s2.access_token);
    check(r.json?.mfa === false, 'mfa: a new password sign-in is not confirmed', show(r));
    r = await rpc('use_backup_code', { p_code: 'aaaa-bbbb-cccc' }, s2.access_token);
    check(r.json?.ok === false && r.json?.error === 'code_wrong' && r.json?.wait_seconds === 1, 'mfa: a made-up backup code is refused, with a growing wait', show(r));
    r = await rpc('use_backup_code', { p_code: codes[0] }, s2.access_token);
    check(r.json?.error === 'wait', 'mfa: while the wait runs, no code is checked', show(r));
    await sleep(1.2);
    r = await rpc('use_backup_code', { p_code: codes[0].toUpperCase().replace(/-/g, ' ') }, s2.access_token);
    check(r.json?.ok === true && r.json?.codes_left === 9, 'mfa › each works: a right backup code gets this sign-in past the code step', show(r));
    r = await rpc('my_context', {}, s2.access_token);
    check(r.json?.mfa === true && claims(s2.access_token).aal === 'aal1', 'mfa: the server counts it as confirmed (the token itself is still aal1)', show(r));
    const s3 = (await signIn(u.email)).json;
    r = await rpc('use_backup_code', { p_code: codes[0] }, s3.access_token);
    check(r.json?.ok === false && r.json?.error === 'code_wrong', 'mfa › each works once: the same code on another sign-in is refused', show(r));
    r = await rpc('my_context', {}, s3.access_token);
    check(r.json?.mfa === false, 'mfa: that sign-in stays unconfirmed', show(r));
    // A browser flag cannot do it: the token is signed, and the link is on the server.
    r = await rpc('remember_this_phone', { p_label: 'x' }, s2.access_token);
    check(r.status === 403, 'mfa: a backup code sign-in cannot trust the device', show(r));
    // Five wrong in a row end the sign-in on the server.
    sql(`delete from private.code_tries where kind = 'backup_code' and subject = '${u.id}'`);
    const s4 = (await signIn(u.email)).json;
    const res = [];
    for (let i = 0; i < 5; i++) {
      waitOver(u.id, 'backup_code');
      res.push((await rpc('use_backup_code', { p_code: `zzzz-zzzz-zzz${i + 2}` }, s4.access_token)).json?.error);
    }
    const refreshed = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s4.refresh_token } });
    check(res.slice(0, 4).every((x) => x === 'code_wrong') && res[4] === 'signed_out' && refreshed.status >= 400,
      'mfa: wrong backup codes have a limit (the fifth in a row ends that sign-in)', `${res.join(',')} refresh ${refreshed.status}`);
    sql(`delete from private.code_tries where kind = 'backup_code' and subject = '${u.id}'`);

    // mfa › remove needs password and current code
    r = await rpc('remove_authenticator', { p_factor: e.factor, p_password: password }, s2.access_token);
    check(r.status === 403 && r.json?.message === 'mfa_required', 'mfa › remove needs a current code (a backup code sign-in is not enough)', show(r));
    r = await call(`/auth/v1/factors/${e.factor}`, { method: 'DELETE', token: e.aal2 });
    const still = sql(`select count(*) from auth.mfa_factors where id = '${e.factor}'`);
    check(r.status >= 400 && still === '1', 'mfa › remove needs the password: Supabase Auth\'s own remove (code only) is refused', `${show(r)} factor rows ${still}`);
    const a2 = await freshCode(s1.access_token, e.factor, e.secret);
    r = await rpc('remove_authenticator', { p_factor: e.factor, p_password: 'Not-the-password-2027' }, a2);
    check(r.json?.ok === false && r.json?.error === 'password_wrong', 'mfa › remove needs password and current code (wrong password refused)', show(r));
    waitOver(u.id, 'password_check');
    r = await rpc('remove_authenticator', { p_factor: e.factor, p_password: password }, a2);
    const left = sql(`select count(*) from auth.mfa_factors where user_id = '${u.id}'`);
    const codesLeft = sql(`select count(*) from private.mfa_backup_codes where user_id = '${u.id}'`);
    check(r.json?.ok === true && left === '0' && codesLeft === '0', 'mfa: password and current code remove it (and its backup codes)', `${show(r)} factors ${left} codes ${codesLeft}`);
  }

  // mfa › staff cannot remove required authenticator
  {
    const u = await makeUser('staff');
    const school = sql(`select id from public.schools where is_demo order by name limit 1`);
    sql(`insert into public.profiles (id, first_name, last_name, email, is_demo) values ('${u.id}', 'Test', 'Teacher', '${u.email}', true);
         insert into public.memberships (user_id, school_id, role, capabilities) values ('${u.id}', '${school}', 'teacher', '{}');`);
    const s = (await signIn(u.email)).json;
    let r = await rpc('my_context', {}, s.access_token);
    check(r.json?.memberships?.[0]?.needs_mfa === true && r.json?.memberships?.[0]?.mfa_rule === 'once_per_device',
      'mfa: required for staff (already enforced), the code once per new device', show(r));
    const e = await enrol(s.access_token);
    r = await rpc('remove_authenticator', { p_factor: e.factor, p_password: password }, e.aal2);
    check(r.status === 403 && r.json?.message === 'not_allowed', 'mfa › staff cannot remove required authenticator', show(r));
    r = await call(`/auth/v1/factors/${e.factor}`, { method: 'DELETE', token: e.aal2 });
    check(r.status >= 400 && sql(`select count(*) from auth.mfa_factors where id = '${e.factor}'`) === '1',
      'mfa: nor through Supabase Auth directly', show(r));
    sql(`delete from public.memberships where user_id = '${u.id}'; delete from public.profiles where id = '${u.id}';`);
  }

  // mfa › parent can choose not to use it
  {
    const r0 = sql(`select u.email from auth.users u join public.memberships m on m.user_id = u.id
                     where m.role = 'parent' and u.email like 'demo.parent%' and not exists (select 1 from auth.mfa_factors f where f.user_id = u.id)
                     order by u.email limit 1`);
    const s = (await signIn(r0, 'Demo-only-2027-JA')).json;
    let r = await rpc('my_context', {}, s.access_token);
    check(r.json?.memberships?.every((m) => m.needs_mfa === false && m.mfa_rule === 'optional') && r.json?.mfa === false,
      'mfa › parent can choose not to use it (not required, no code)', show(r));
    r = await rpc('home_family', {}, s.access_token);
    check(r.status === 200, 'mfa: the parent reaches their children with no authenticator', show(r));
    await call('/auth/v1/logout', { method: 'POST', token: s.access_token });
  }
}

try {
  await main();
} catch (e) {
  failed++;
  console.log(`not ok - the test run stopped: ${e.message}`);
} finally {
  for (const id of users) await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
  const gone = users.length ? sql(`select count(*) from auth.users where id in (${users.map((u) => `'${u}'`).join(',')})`) : '0';
  check(gone === '0', 'mfa: deleting an account with an authenticator still works (the guard allows it)', `${gone} left`);
}
console.log(`\nSecurity v3 API tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
