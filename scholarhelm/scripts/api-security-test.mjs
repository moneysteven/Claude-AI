// ScholarHelm JA - API-level security tests against the LOCAL Supabase
// stack (http://127.0.0.1:54321). These test the real HTTP layer the
// browser uses: sign-in, tokens, MFA (TOTP) and the database API.
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
//
// The service role key is used ONLY here, in a test on this computer,
// to create and remove one fake test account. It never goes in the app.
import crypto from 'node:crypto';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const SERVICE = process.env.SERVICE_ROLE_KEY;
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(API)) {
  console.error('Refusing to run: API tests only run against the local stack.');
  process.exit(2);
}

let passed = 0, failed = 0;
function check(ok, name, detail = '') {
  if (ok) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.log(`not ok - ${name}${detail ? `\n    # ${detail}` : ''}`); }
}

async function call(path, { method = 'GET', token, key = ANON, body } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null; const text = await res.text();
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}

const b64url = (b) => Buffer.from(b).toString('base64url');
function signJwt(payload, secret, alg = 'HS256') {
  const head = b64url(JSON.stringify({ alg, typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  if (alg === 'none') return `${head}.${body}.`;
  const sig = crypto.createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());

// RFC 6238 TOTP (what an authenticator app does).
function totp(base32, offsetSteps = 0) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + offsetSteps));
  const h = crypto.createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString();
  return n.padStart(6, '0');
}

const fakeSub = '00000000-0000-4000-8000-000000000001';
const now = Math.floor(Date.now() / 1000);
const email = `api-test-${Date.now()}@example.test`;   // fake address, reserved test domain
const password = 'DemoOnly-12345-pass';   // fake; 15+ characters since step 3
let userId = null;

try {
  // 1. Signed-out visitor
  let r = await call('/rest/v1/students?select=id');
  check(r.status === 401, 'signed-out: reading students over the API is refused (401)', `got ${r.status}`);
  r = await call('/rest/v1/audit_log?select=id');
  check(r.status === 401, 'signed-out: reading the audit log is refused (401)', `got ${r.status}`);
  r = await call('/rest/v1/rpc/app_status', { method: 'POST', body: {} });
  check(r.status === 200 && r.json?.banner === 'Demo data - not real', 'signed-out: app_status shows the demo banner', JSON.stringify(r.json));
  r = await call('/rest/v1/rpc/my_context', { method: 'POST', body: {} });
  check(r.status === 401, 'signed-out: my_context refused (401)', `got ${r.status}`);

  // 2. Forged tokens
  const forged = signJwt({ sub: fakeSub, role: 'authenticated', aal: 'aal2', iat: now, exp: now + 600 }, 'not-the-real-secret');
  r = await call('/rest/v1/rpc/my_context', { method: 'POST', token: forged, body: {} });
  check(r.status === 401, 'forged token (wrong signature): refused (401)', `got ${r.status}`);
  const unsigned = signJwt({ sub: fakeSub, role: 'service_role', iat: now, exp: now + 600 }, '', 'none');
  r = await call('/rest/v1/students?select=id', { token: unsigned });
  check(r.status === 401, 'unsigned token (alg none) claiming service_role: refused (401)', `got ${r.status}`);
  r = await call('/auth/v1/user', { token: forged });
  check(r.status === 401 || r.status === 403, 'forged token: auth server refuses it too', `got ${r.status}`);

  // 3. Public sign-up is off (accounts come only from school invites)
  r = await call('/auth/v1/signup', { method: 'POST', body: { email: `signup-${Date.now()}@example.test`, password } });
  check(r.status >= 400 && r.status < 500, 'public sign-up is switched off', `got ${r.status} ${JSON.stringify(r.json)}`);

  // 4. A real account (created by the test, as the school invite flow will)
  r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE,
                 body: { email, password, email_confirm: true } });
  check(r.status === 200 && r.json?.id, 'test set-up: fake account created', `got ${r.status} ${JSON.stringify(r.json)}`);
  userId = r.json?.id;

  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: 'WrongPassword1' } });
  check(r.status === 400, 'sign-in with the wrong password is refused', `got ${r.status}`);
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  check(r.status === 200 && r.json?.access_token, 'sign-in with the right password works', `got ${r.status}`);
  const t1 = r.json.access_token;
  const c1 = claims(t1);
  check(c1.aal === 'aal1', 'after password only: session is aal1 (no MFA yet)', c1.aal);
  check(c1.exp - c1.iat <= 900, 'access token lasts at most 15 minutes', `${c1.exp - c1.iat} seconds`);

  r = await call('/rest/v1/rpc/my_context', { method: 'POST', token: t1, body: {} });
  check(r.status === 200 && r.json?.mfa === false && Array.isArray(r.json?.memberships) && r.json.memberships.length === 0,
        'signed in, no school yet: my_context works, shows no MFA and no memberships', JSON.stringify(r.json));
  r = await call('/rest/v1/students?select=id', { token: t1 });
  check(r.status === 200 && Array.isArray(r.json) && r.json.length === 0, 'signed in, no school: reads zero students', JSON.stringify(r.json));
  r = await call('/rest/v1/students', { method: 'POST', token: t1,
                 body: { school_id: fakeSub, student_number: 'X', first_name: 'X', last_name: 'Y' } });
  check(r.status === 401 || r.status === 403, 'signed in: cannot insert directly into a table', `got ${r.status}`);
  r = await call('/rest/v1/rpc/submit_register', { method: 'POST', token: t1,
                 body: { p_class_id: fakeSub, p_date: '2026-12-01', p_exceptions: [] } });
  check(r.status === 403 && r.json?.code === 'PT403', 'server functions return clear HTTP codes (403 not_allowed)', `got ${r.status} ${JSON.stringify(r.json)}`);
  r = await call('/rest/v1/rpc/auth_attempt_check', { method: 'POST', token: t1, body: { p_identifier_hash: 'a'.repeat(64) } });
  check(r.status === 401 || r.status === 403 || r.status === 404, 'signed in: the sign-in lockout functions are server-only', `got ${r.status}`);

  // 5. MFA with an authenticator app (TOTP, free)
  r = await call('/auth/v1/factors', { method: 'POST', token: t1, body: { factor_type: 'totp', friendly_name: 'Test phone' } });
  check(r.status === 200 && r.json?.totp?.secret, 'MFA: authenticator app enrolment starts', `got ${r.status} ${JSON.stringify(r.json)}`);
  const factorId = r.json.id, secret = r.json.totp.secret;

  r = await call(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', token: t1, body: {} });
  let challengeId = r.json?.id;
  const wrong = totp(secret) === '000000' ? '111111' : '000000';
  r = await call(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', token: t1, body: { challenge_id: challengeId, code: wrong } });
  check(r.status >= 400, 'MFA: a wrong 6-digit code is refused', `got ${r.status}`);

  r = await call(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', token: t1, body: {} });
  challengeId = r.json?.id;
  r = await call(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', token: t1, body: { challenge_id: challengeId, code: totp(secret) } });
  check(r.status === 200 && r.json?.access_token, 'MFA: the right code from the authenticator app is accepted', `got ${r.status} ${JSON.stringify(r.json)}`);
  const t2 = r.json.access_token;
  check(claims(t2).aal === 'aal2', 'MFA: the new session is aal2', claims(t2).aal);
  r = await call('/rest/v1/rpc/my_context', { method: 'POST', token: t2, body: {} });
  check(r.status === 200 && r.json?.mfa === true, 'MFA: the database sees the session as MFA-verified', JSON.stringify(r.json?.mfa));

  // Signing in again later starts at aal1 until the code is entered.
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  const c3 = claims(r.json.access_token);
  check(c3.aal === 'aal1', 'MFA: a new sign-in is aal1 again until the code is entered', c3.aal);

  // Sign-out ends the session: the refresh token stops working.
  const refresh = r.json.refresh_token;
  const so = await call('/auth/v1/logout', { method: 'POST', token: r.json.access_token, body: {} });
  check(so.status === 204, 'sign-out works', `got ${so.status}`);
  r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refresh } });
  check(r.status >= 400, 'after sign-out: the old refresh token is refused', `got ${r.status}`);

  // Our own rate limit, run by the API before every change (owner decision: free plan).
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  const t4 = r.json.access_token;
  let limited = 0;
  // The limit counts per clock minute: start early in a minute so all calls land in one.
  if (new Date().getSeconds() > 40) await new Promise((ok) => setTimeout(ok, (61 - new Date().getSeconds()) * 1000));
  for (let i = 0; i < 125; i++) {
    const x = await call('/rest/v1/rpc/mark_notifications_read', { method: 'POST', token: t4, body: {} });
    if (x.status === 429) limited++;
  }
  check(limited >= 1 && limited <= 5, 'rate limit: more than 120 changes a minute are refused (429)', `${limited} refused of 125`);
  r = await call('/rest/v1/rpc/my_context', { method: 'POST', token: t4, body: {} });
  check(r.status === 200, 'rate limit: reading is not counted', `got ${r.status}`);

  // Demo accounts (only when the demo school is loaded): teachers need the code once per device.
  const DEMO_PW = 'Demo-only-2027-JA';
  const DEMO_KEY = 'JBSWY3DPEHPK3PXP'; // DEMO only, seeded for the fake staff accounts
  // The demo password must pass the server's own 15-character rule, so it could be set again.
  r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE,
    body: { email: `demo-pw-rule-${Date.now()}@example.test`, password: DEMO_PW, email_confirm: true } });
  check(r.status === 200 && DEMO_PW.length >= 15, 'demo › the demo password meets the server password rule (15 or more)', `got ${r.status} ${JSON.stringify(r.json).slice(0, 120)}`);
  if (r.json?.id) await call(`/auth/v1/admin/users/${r.json.id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
  r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'demo.teacher@demohigh.example', password: DEMO_PW } });
  if (r.status !== 200) {
    console.log('# demo school not loaded: skipping the teacher tests');
  } else {
    const tt = r.json.access_token;
    // Step 3: pupil records come only through the logged record functions.
    r = await call('/rest/v1/attendance_marks?select=id&limit=5', { token: tt });
    check(r.status === 401 || r.status === 403, 'teacher: pupil records cannot be read from the table directly', `got ${r.status}`);
    r = await call('/rest/v1/students?select=id&limit=5', { token: tt });
    check(r.status === 200 && r.json.length === 0, 'teacher with password only: reads no pupil records', JSON.stringify(r.json).slice(0, 80));
    const verify = async (token) => {
      const f = await call('/auth/v1/factors', { token });
      const fid = (f.json?.totp ?? f.json?.all ?? []).find?.((x) => x.status === 'verified')?.id
        ?? (await call('/auth/v1/user', { token })).json?.factors?.find((x) => x.status === 'verified')?.id;
      const ch = await call(`/auth/v1/factors/${fid}/challenge`, { method: 'POST', token, body: {} });
      return call(`/auth/v1/factors/${fid}/verify`, { method: 'POST', token, body: { challenge_id: ch.json?.id, code: totp(DEMO_KEY) } });
    };
    r = await verify(tt);
    const tt2 = r.json?.access_token;
    r = await call('/rest/v1/students?select=id,first_name&limit=5', { token: tt2 });
    check(r.status === 200 && r.json.length === 0, 'lists › teacher with the code reads no names from the table directly', JSON.stringify(r.json).slice(0, 80));
    r = await call('/rest/v1/rpc/pupil_list', { token: tt2 });
    check(r.status === 405, 'lists › a list cannot be read by GET (no log entry possible)', `got ${r.status}`);
    r = await call('/rest/v1/rpc/home_teacher?p_school=00000000-0000-0000-0000-000000000000', { token: tt2 });
    check(r.status === 405, 'summaries › a home summary cannot be read by GET', `got ${r.status}`);
    r = await call('/rest/v1/rpc/pupil_list', { method: 'POST', token: tt2, body: {} });
    check(r.status === 200 && r.json.length > 0, 'lists › teacher lists their pupils through the logged list (POST)', `got ${r.status}`);
    const pupil = r.json?.[0]?.id;
    r = await call('/rest/v1/rpc/open_student_record', { method: 'POST', token: tt2, body: { p_student: pupil, p_parts: ['attendance'] } });
    check(r.status === 200 && r.json?.attendance?.length > 0, 'teacher with the code: reads their pupils\' records', `got ${r.status}`);

    // GraphQL is off: hosted projects start with it on, the app never uses it.
    r = await call('/graphql/v1', { method: 'POST', token: tt2, body: { query: '{ __schema { queryType { fields { name } } } }' } });
    check(!r.json?.data?.__schema, 'attack › GraphQL answers nothing (switched off)', JSON.stringify(r.json).slice(0, 100));
    // The upload inbox takes at most 10 unchecked files a day per person.
    const me = claims(tt2).sub;
    const tschool = (await call('/rest/v1/rpc/my_context', { method: 'POST', token: tt2, body: {} })).json.memberships[0].school.id;
    const put = [];
    let lastStatus = 0; let okCount = 0;
    for (let i = 0; i < 11; i++) {
      const path = `${tschool}/${me}/${crypto.randomUUID()}.bin`;
      const res = await fetch(`${API}/storage/v1/object/inbox/${path}`, { method: 'POST',
        headers: { apikey: ANON, Authorization: `Bearer ${tt2}`, 'Content-Type': 'image/png' }, body: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) });
      await res.text();
      lastStatus = res.status;
      if (res.ok) { okCount++; put.push(path); }
    }
    check(okCount === 10 && lastStatus >= 400, 'attack › the inbox refuses an 11th unchecked file in a day', `${okCount} stored, last ${lastStatus}`);
    await fetch(`${API}/storage/v1/object/inbox`, { method: 'DELETE',
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: put }) })
      .then((x) => x.text());

    // Trusted devices (the code only on the first sign-in on a new device). These tests used the
    // demo bus driver until Checkpoint 4 removed the Bus Driver role; a second teacher is used now.
    r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'demo.teacher2@demohigh.example', password: DEMO_PW } });
    const d1 = r.json.access_token;
    r = await call('/rest/v1/rpc/pupil_list', { method: 'POST', token: d1, body: {} });
    check(r.status === 200 && r.json.length === 0, 'teacher with password only, new device: no pupils', JSON.stringify(r.json).slice(0, 80));
    r = await verify(d1);
    const d2 = r.json.access_token;
    r = await call('/rest/v1/rpc/remember_this_phone', { method: 'POST', token: d2, body: { p_label: 'API test phone (DEMO)' } });
    const phone = r.json?.token;
    check(r.status === 200 && /^[0-9a-f]{64}$/.test(phone ?? ''), 'teacher: the device is remembered after the code', `got ${r.status} ${JSON.stringify(r.json).slice(0, 80)}`);
    // A later sign-in on the same device: password only, then the device's secret.
    r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'demo.teacher2@demohigh.example', password: DEMO_PW } });
    const d3 = r.json.access_token;
    r = await call('/rest/v1/rpc/use_remembered_phone', { method: 'POST', token: d3, body: { p_token: phone } });
    check(r.status === 200 && r.json === true, 'teacher: a later sign-in on the remembered device needs no code', `got ${r.status} ${JSON.stringify(r.json)}`);
    r = await call('/rest/v1/rpc/pupil_list', { method: 'POST', token: d3, body: {} });
    check(r.status === 200 && r.json.length > 0, 'teacher: and reads their pupils', JSON.stringify(r.json).slice(0, 80));
    // Checkpoint 4: the tracker path is server only.
    r = await call('/rest/v1/rpc/tracker_report', { method: 'POST', token: d3, body: { p_tracker_id: crypto.randomUUID(), p_secret: 'a'.repeat(64), p_lat: 18, p_lng: -76.8 } });
    check(r.status === 401 || r.status === 403 || r.status === 404, 'bus › a signed-in person cannot call the tracker path', `got ${r.status}`);
    r = await call('/rest/v1/rpc/tracker_report', { method: 'POST', body: { p_tracker_id: crypto.randomUUID(), p_secret: 'a'.repeat(64), p_lat: 18, p_lng: -76.8 } });
    check(r.status === 401 || r.status === 403 || r.status === 404, 'bus › nor can a signed-out visitor', `got ${r.status}`);
    await call('/rest/v1/rpc/forget_my_phones', { method: 'POST', token: d3, body: {} });
  }
} catch (e) {
  failed++; console.log(`not ok - script error: ${e.stack}`);
} finally {
  if (userId) await call(`/auth/v1/admin/users/${userId}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
}

console.log(`\nAPI tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
