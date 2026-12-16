// ScholarHelm JA - security v3 API tests against the LOCAL Supabase stack
// (owner, 15 December 2026, "five security features"):
//   mfa ›      authenticator app, backup codes, removing it
//   reset ›    password reset by emailed link (local mail catcher), the
//              hidden email code, the same answer for unknown emails
//   lockout ›  our own account lockout through the `sign-in` Edge Function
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
const MAIL = process.env.MAILPIT_URL;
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
const schools = [];
async function makeUser(tag) {
  const email = `api-v3-${tag}-${stamp}@example.test`;
  const r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE, body: { email, password, email_confirm: true } });
  if (!r.json?.id) throw new Error(`could not make a test account: ${show(r)}`);
  users.push(r.json.id);
  return { email, id: r.json.id };
}
/** A throwaway fake school of its own, so this runs on a fresh stack without
 *  the demo loaded (as GitHub's checks do); removed at the end. */
function testSchool() {
  if (schools.length) return schools[0];
  const school = sql(`insert into public.schools (name, short_code, parish, school_type, is_demo)
    values ('API v3 Test School ${stamp}', 'V3${String(stamp).slice(-6)}', 'st_andrew', 'secondary', true) returning id`);
  if (!/^[0-9a-f-]{36}$/.test(school)) throw new Error(`could not make a test school: ${school}`);
  schools.push(school);
  return school;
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

/** The newest email to this address in the local mail catcher (then removed). */
async function mail(email) {
  for (let i = 0; i < 30; i++) {
    const s = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`).then((r) => r.json());
    const m = s.messages?.[0];
    if (m) {
      const full = await fetch(`${MAIL}/api/v1/message/${m.ID}`).then((r) => r.json());
      await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ IDs: [m.ID] }) });
      return { subject: full.Subject, text: full.Text ?? '', html: full.HTML ?? '', from: full.From };
    }
    await sleep(0.5);
  }
  return null;
}
/**
 * Supabase Auth keeps sha224(email + code) of the hidden email code (the
 * same value the link carries as token_hash). Try every 6-digit code
 * against it: if one matches, a 6-digit hidden code exists and could be
 * guessed at /auth/v1/verify.
 */
function sixDigitCodeFor(email, tokenHash) {
  for (let n = 0; n < 1_000_000; n++) {
    const code = String(n).padStart(6, '0');
    if (crypto.createHash('sha224').update(email + code).digest('hex') === tokenHash) return code;
  }
  return null;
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
    const school = testSchool();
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

  // ================================================================ reset
  if (!MAIL) {
    failed++;
    console.log('not ok - reset: the local mail catcher is needed for the reset tests');
  } else {
    // reset › six-digit hidden code no longer accepted
    {
      const u = await makeUser('hidden');
      let r = await call('/auth/v1/recover', { method: 'POST', body: { email: u.email } });
      await mail(u.email);
      const hash = sql(`select recovery_token from auth.users where id = '${u.id}'`);
      const six = hash ? sixDigitCodeFor(u.email, hash) : null;
      r = await call('/auth/v1/verify', { method: 'POST', body: { type: 'recovery', email: u.email, token: six ?? '123456' } });
      check(!six && r.status >= 400 && !r.json?.access_token,
        'reset › six-digit hidden code no longer accepted (reset email)', six ? `the hidden code was ${six}: ${show(r)}` : show(r));
      // The same for a sign-in link, which anyone with the public key can ask for.
      await sleep(1.1);
      r = await call('/auth/v1/otp', { method: 'POST', body: { email: u.email, create_user: false } });
      await mail(u.email);
      const hash2 = sql(`select token_hash from auth.one_time_tokens where user_id = '${u.id}' and token_type::text in ('confirmation_token', 'recovery_token') order by created_at desc limit 1`);
      const six2 = hash2 ? sixDigitCodeFor(u.email, hash2) : null;
      r = await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: u.email, token: six2 ?? '123456' } });
      check(!six2 && r.status >= 400 && !r.json?.access_token,
        'reset › six-digit hidden code no longer accepted (sign-in link email)', six2 ? `the hidden code was ${six2}: ${show(r)}` : show(r));
    }

    // reset › link resets password
    {
      const u = await makeUser('reset');
      const other = (await signIn(u.email)).json; // another phone, still signed in
      let r = await call('/auth/v1/recover', { method: 'POST', body: { email: u.email } });
      const m = await mail(u.email);
      const link = (m?.text.match(/(https?:\/\/[^\s"<>]+\/reset-password\?token_hash=([0-9a-f]+)&type=recovery)/) ?? []);
      check(r.status === 200 && Boolean(link[2]) && m.html.includes(`/reset-password?token_hash=${link[2]}&amp;type=recovery`),
        'reset: the email carries a link to /reset-password with token_hash and type=recovery (HTML and plain text)', JSON.stringify(m)?.slice(0, 300));
      check(/ScholarHelm JA/.test(m?.subject ?? '') && /<img[^>]+\/brand\/logo-192\.png/.test(m?.html ?? '')
        && !/<img(?![^>]+\/brand\/logo-192\.png)/.test(m?.html ?? '') && !/utm_|track|pixel|open\.gif/i.test(m?.html ?? '') && !/\{\{|\b\d{6,10}\b/.test(m?.text ?? ''),
        'reset: branded email, logo from the app only, no tracking, no code to type', m?.subject);
      r = await call('/auth/v1/verify', { method: 'POST', body: { type: 'recovery', token_hash: link[2] } });
      const rs = r.json;
      check(r.status === 200 && Boolean(rs?.access_token), 'reset › link resets password (verifyOtp with token_hash gives a reset sign-in)', show(r));
      r = await call('/auth/v1/user', { method: 'PUT', token: rs.access_token, body: { password: 'Fourteen-chars' } });
      check(r.status >= 400, 'reset: a 14-character new password is refused', show(r));
      const newPw = 'Another-fake-pass-2027';
      r = await call('/auth/v1/user', { method: 'PUT', token: rs.access_token, body: { password: newPw } });
      check(r.status === 200, 'reset › link resets password (new password saved)', show(r));
      // Supabase Auth itself ends the other sign-ins when the password
      // changes; the app then calls sign_out_other_devices, which also
      // forgets their trusted devices and ends any sign-in made meanwhile.
      const others = () => sql(`select count(*) from auth.sessions where user_id = '${u.id}' and id <> '${claims(rs.access_token).session_id}'`);
      check(others() === '0', 'reset: the password change ends every other sign-in (Supabase Auth)', others());
      const later = (await signIn(u.email, newPw)).json;
      r = await rpc('sign_out_other_devices', {}, rs.access_token);
      check(r.status === 200 && r.json >= 1 && others() === '0', 'reset: afterwards, every other sign-in is ended', show(r));
      r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: other.refresh_token } });
      check(r.status >= 400, 'reset: the other phone can no longer stay signed in', show(r));
      r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: later.refresh_token } });
      check(r.status >= 400, 'reset: nor a sign-in made after the reset on another device', show(r));
      r = await rpc('my_context', {}, rs.access_token);
      check(r.status === 200, 'reset: this sign-in stays', show(r));
      check((await signIn(u.email, newPw)).status === 200 && (await signIn(u.email)).status === 400,
        'reset: the new password works and the old one does not');
      r = await call('/auth/v1/verify', { method: 'POST', body: { type: 'recovery', token_hash: link[2] } });
      check(r.status >= 400, 'reset: a link works once', show(r));
    }

    // reset › same answer for unknown email
    {
      const u = await makeUser('known');
      await sleep(1.1);
      const known = await call('/auth/v1/recover', { method: 'POST', body: { email: u.email } });
      const unknown = await call('/auth/v1/recover', { method: 'POST', body: { email: `nobody-${stamp}@example.test` } });
      check(known.status === unknown.status && JSON.stringify(known.json) === JSON.stringify(unknown.json),
        'reset › same answer for unknown email (Supabase Auth)', `${show(known)} vs ${show(unknown)}`);
      await mail(u.email);
      check(!(await mail(`nobody-${stamp}@example.test`).then((x) => x, () => null)), 'reset: no email is sent to an unknown address');
    }
  }

  // ================================================================ lockout
  {
    const signInFn = async (email, pw) => {
      const t0 = Date.now();
      const r = await call('/functions/v1/sign-in', { method: 'POST', token: ANON, body: { email, password: pw } });
      return { ...r, ms: Date.now() - t0 };
    };
    const u = await makeUser('lock');
    const unknown = `api-v3-nobody-${stamp}@example.test`;
    const subjectOf = (e) => crypto.createHash('sha256').update(e.trim().toLowerCase()).digest('hex');
    const clear = (e) => sql(`delete from private.sign_in_failures where subject = '\\x${subjectOf(e)}'; delete from private.account_locks where subject = '\\x${subjectOf(e)}'`);
    clear(u.email); clear(unknown);

    let r = await signInFn(u.email, password);
    check(r.status === 200 && Boolean(r.json?.access_token) && Boolean(r.json?.refresh_token), 'lockout: the right password signs in through the function', show(r));
    const before = r.json; // a sign-in made before the lock

    const real = [], none = [];
    for (let i = 1; i <= 5; i++) {
      real.push(await signInFn(u.email, `Wrong-pass-${i}-2027`));
      none.push(await signInFn(unknown, `Wrong-pass-${i}-2027`));
    }
    check(real.slice(0, 4).every((x) => x.status === 400 && x.json?.error === 'invalid_credentials'), 'lockout: four wrong passwords are just wrong', real.map(show).join(' | '));
    const until = Date.parse(real[4].json?.until ?? '');
    check(real[4].status === 429 && real[4].json?.error === 'locked' && until - Date.now() > 14 * 60_000 && until - Date.now() <= 15 * 60_000 + 5_000,
      'lockout › fifth wrong password locks for 15 minutes', show(real[4]));
    r = await signInFn(u.email, password);
    check(r.status === 429 && r.json?.error === 'locked' && !r.json?.access_token, 'lockout: while locked, even the right password is refused', show(r));
    r = await signIn(u.email);
    check(r.status >= 400 && !r.json?.access_token, 'lockout: and straight to Supabase Auth too (the free token hook refuses it)', show(r));
    r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: before.refresh_token } });
    check(r.status === 200 && Boolean(r.json?.access_token), 'lockout: a sign-in made before the lock carries on', show(r));

    const shape = (x) => JSON.stringify({ status: x.status, error: x.json?.error, keys: Object.keys(x.json ?? {}).sort() });
    check(real.every((x, i) => shape(x) === shape(none[i])), 'lockout › unknown email gets the same answer (each of the five tries)',
      `${real.map(shape).join(' ')} vs ${none.map(shape).join(' ')}`);
    check([...real, ...none].every((x) => x.ms >= 390), 'lockout: and takes at least the same time (400 ms)', [...real, ...none].map((x) => x.ms).join(','));
    r = await signInFn(unknown, 'Anything-2027');
    check(r.status === 429 && r.json?.error === 'locked', 'lockout: the unknown address stays locked like a real one', show(r));

    // When the 15 minutes are over (moved on here), the right password works and the count starts again.
    sql(`update private.account_locks set locked_until = now() - interval '1 second' where subject = '\\x${subjectOf(u.email)}'`);
    r = await signInFn(u.email, password);
    check(r.status === 200 && Boolean(r.json?.access_token), 'lockout: after 15 minutes the right password works again', show(r));
    check(sql(`select count(*) from private.sign_in_failures where subject = '\\x${subjectOf(u.email)}'`) === '0', 'lockout: and the count starts again');

    // The known gap: wrong passwords sent straight to Supabase Auth are not counted (that needs the paid hook).
    for (let i = 1; i <= 5; i++) await signIn(u.email, `Direct-wrong-${i}-2027`);
    r = await signInFn(u.email, password);
    check(r.status === 200, 'lockout: wrong passwords sent straight to Supabase Auth are not counted (known gap, docs/THREAT-MODEL.md)', show(r));

    r = await call('/functions/v1/sign-in', { method: 'POST', token: ANON, body: { email: u.email, password }, headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/131.0 Mobile' } });
    const ua = r.json?.access_token ? sql(`select user_agent from auth.sessions where id = '${claims(r.json.access_token).session_id}'`) : '';
    check(/Pixel 7/.test(ua), 'lockout: the sign-in keeps the phone\'s own browser name (for "Devices signed in")', ua);
    r = await call('/functions/v1/sign-in', { method: 'POST', token: ANON, body: { email: 'not-an-email', password: 'x' } });
    check(r.status === 400 && r.json?.error === 'invalid_input', 'lockout: nonsense input is refused', show(r));
    r = await call('/rest/v1/sign_in_failures', { token: before.access_token });
    const r2 = await rpc('sign_in_record', { p_email: u.email, p_ok: true }, before.access_token);
    check(r.status >= 400 && r2.status >= 400, 'lockout: the browser cannot read the attempts or clear its own count', `${show(r)} | ${show(r2)}`);
    clear(u.email); clear(unknown);
  }

  // mfa › parent can choose not to use it
  {
    // A fake parent of the throwaway school, with no authenticator.
    const u = await makeUser('parent');
    sql(`insert into public.profiles (id, first_name, last_name, email, is_demo) values ('${u.id}', 'Test', 'Parent', '${u.email}', true);
         insert into public.memberships (user_id, school_id, role, capabilities) values ('${u.id}', '${testSchool()}', 'parent', '{}');`);
    const s = (await signIn(u.email)).json;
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
  for (const id of schools) {
    let left = '?';
    try { sql(`delete from public.memberships where school_id = '${id}'; delete from public.schools where id = '${id}'`); left = sql(`select count(*) from public.schools where id = '${id}'`); } catch (e) { left = e.message.split('\n')[0]; }
    check(left === '0', 'test set-up: the throwaway test school is removed', left);
  }
}
console.log(`\nSecurity v3 API tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
