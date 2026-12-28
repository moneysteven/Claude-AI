// ScholarHelm JA - Bus admin API tests against the LOCAL Supabase stack
// (Monday 28 December 2026, the owner's answers 2, 3 and 4).
// Over the real HTTP API, as the phone and a GPS tracker call it:
//   bus admin › register a tracker (secret once), report with speed, wrong
//               secret, a bus_id that is not the tracker's own is ignored
//   bus admin › only the school's admin manages buses; secrets never readable
//   exports   › no export endpoint answers; staff exports are off
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH, the Edge Functions served and the demo loaded (fake accounts only).
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const DB = process.env.DB_URL;
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(API) || !DB || !/@(127\.0\.0\.1|localhost):/.test(DB)) {
  console.error('Refusing to run: API tests only run against the local stack.');
  process.exit(2);
}
const PASSWORD = 'Demo-only-2027-JA';
const DEMO_KEY = 'JBSWY3DPEHPK3PXP'; // DEMO only, seeded for the fake admin

let passed = 0, failed = 0;
function check(ok, name, detail = '') {
  if (ok) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.log(`not ok - ${name}${detail ? `\n    # ${detail}` : ''}`); }
}
const show = (r) => `got ${r.status} ${typeof r.json === 'string' ? r.json.slice(0, 200) : JSON.stringify(r.json)?.slice(0, 300)}`;
async function call(path, { method = 'GET', token, body, headers = {}, raw } = {}) {
  const h = { apikey: ANON, 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers: h, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}
const rpc = (name, body, token) => call(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: body ?? {} });
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
/** The admin with the authenticator code (aal2). Each code is taken once, so wait for the next one if it was just used. */
async function adminToken() {
  const token = await signIn('demo.admin@demohigh.example');
  const fid = (await call('/auth/v1/user', { token })).json?.factors?.find((x) => x.status === 'verified')?.id;
  for (let i = 0; i < 4; i++) {
    const ch = await call(`/auth/v1/factors/${fid}/challenge`, { method: 'POST', token, body: {} });
    const v = await call(`/auth/v1/factors/${fid}/verify`, { method: 'POST', token, body: { challenge_id: ch.json?.id, code: totp(DEMO_KEY) } });
    if (v.json?.access_token) return v.json.access_token;
    await sleep(30_000 - (Date.now() % 30_000) + 1000);
  }
  return null;
}
const TEST_BUS = 'Bus 88 (API test)';
function cleanUp() {
  sql(`delete from public.bus_positions where bus_id in (select id from public.buses where name = '${TEST_BUS}');
       delete from public.bus_trackers where bus_id in (select id from public.buses where name = '${TEST_BUS}');
       delete from public.buses where name = '${TEST_BUS}';
       delete from public.rate_limit_counters where bucket in ('bus_tracker', 'bus_tracker_bad');`);
}
const send = (raw, secret, type = 'application/json') =>
  call('/functions/v1/bus-tracker', { method: 'POST', raw, headers: { 'Content-Type': type, ...(secret ? { Authorization: `Tracker ${secret}` } : {}) } });

cleanUp();
try {
  const school = sql(`select id from public.schools where is_demo and name = 'Demo High School'`);
  const admin = await adminToken();
  const teacher = await signIn('demo.teacher@demohigh.example');
  const parent = await signIn('demo.parent@demohigh.example');
  check(!!admin && !!teacher && !!parent, 'bus admin: the demo admin (with the code), teacher and parent sign in');

  // Who manages buses.
  let r = await rpc('admin_school_bus_list', { p_school: school });
  check(r.status === 401 || r.status === 403, 'bus admin › signed out, the bus list is refused', show(r));
  r = await rpc('admin_school_bus_list', { p_school: school }, parent);
  check(r.status === 403, 'bus admin: a parent cannot open the bus list', show(r));
  r = await rpc('save_bus', { p_school: school, p_bus_id: null, p_name: 'Bus 99' }, teacher);
  check(r.status === 403, 'bus admin: a teacher cannot add a bus', show(r));
  r = await call('/rest/v1/bus_trackers?select=*', { token: admin });
  check(r.status === 401 || r.status === 403, 'bus admin: nobody reads the tracker table (secrets are only ever hashed there)', show(r));
  r = await rpc('admin_school_bus_list', { p_school: school }, admin);
  check(r.status === 200 && r.json?.buses?.length >= 3 && !/secret/.test(JSON.stringify(r.json)), 'bus admin › the admin lists the buses, with no secret', show(r));

  // Register a tracker on a new bus: the secret comes once.
  r = await rpc('save_bus', { p_school: school, p_bus_id: null, p_name: TEST_BUS, p_plate: 'API 88' }, admin);
  const bus = r.json;
  check(r.status === 200 && typeof bus === 'string', 'bus admin › the admin adds a bus', show(r));
  r = await rpc('register_bus_tracker', { p_bus_id: bus, p_label: 'API test unit (DEMO)' }, admin);
  const tracker = r.json?.tracker_id, secret = r.json?.secret;
  check(r.status === 200 && /^[0-9a-f]{64}$/.test(secret ?? ''), 'bus admin › Add tracker returns the tracker ID and secret, once', show(r));
  r = await rpc('school_trackers', { p_school: school }, admin);
  check(r.status === 200 && !JSON.stringify(r.json).includes(secret), 'bus admin: the secret is never shown again', show(r));

  // A report with speed, as a tracker sends it.
  r = await send(JSON.stringify({ tracker_id: tracker, lat: 18.0140, lng: -76.7960, heading: 45, speed: 32.5, accuracy: 6 }), secret);
  check(r.status === 200 && r.json?.stored === true && r.json?.bus_id_ignored === false, 'tracker › a JSON report with speed is stored', show(r));
  check(sql(`select speed || ' ' || accuracy_m from public.bus_positions where bus_id = '${bus}'`) === '32.5 6.0', 'tracker: speed (km/h) and accuracy are stored');
  await sleep(3100);
  // A wrong secret.
  r = await send(JSON.stringify({ tracker_id: tracker, lat: 18.0141, lng: -76.7961 }), 'f'.repeat(64));
  check(r.status === 401, 'tracker › a wrong secret is refused (401)', show(r));
  // A bus_id that is another bus's: ignored, the position stays on the tracker's own bus.
  const other = sql(`select id from public.buses where school_id = '${school}' and name = 'Bus 1'`);
  const before = sql(`select updated_at from public.bus_positions where bus_id = '${other}'`);
  r = await send(`tracker_id=${tracker}&lat=18.0150&lon=-76.7950&speed_knots=10&bus_id=${other}`, secret, 'application/x-www-form-urlencoded');
  check(r.status === 200 && r.json?.bus_id_ignored === true, 'tracker › a bus_id that is not the tracker\'s own bus is ignored (form body, knots)', show(r));
  check(sql(`select lat || ' ' || speed from public.bus_positions where bus_id = '${bus}'`) === '18.015000 18.5', 'tracker: the position went to the tracker\'s own bus, in km/h');
  check(sql(`select updated_at from public.bus_positions where bus_id = '${other}'`) === before, 'tracker: the bus it named did not move');
  await sleep(3100);
  // A bare bus_id with no tracker credentials is never accepted.
  r = await send(JSON.stringify({ bus_id: bus, lat: 18.0160, lng: -76.7940, speed: 20 }), null);
  check(r.status === 400, 'tracker › a bus_id alone (no tracker id or secret) is refused', show(r));
  r = await send(JSON.stringify({ tracker_id: tracker, lat: 18.016, latitude: 18.02, lng: -76.794 }), secret);
  check(r.status === 400, 'tracker: two spellings of the same field are refused, not guessed', show(r));

  // Replace secret and Remove tracker.
  r = await rpc('replace_bus_tracker_secret', { p_tracker_id: tracker }, admin);
  const secret2 = r.json?.secret;
  check(r.status === 200 && r.json?.tracker_id === tracker && secret2 !== secret, 'bus admin › Replace secret: same ID, new secret', show(r));
  r = await send(JSON.stringify({ tracker_id: tracker, lat: 18.017, lng: -76.793 }), secret);
  check(r.status === 401, 'tracker: the old secret stops at once', show(r));
  r = await rpc('revoke_bus_tracker', { p_tracker_id: tracker }, admin);
  check(r.status === 200 || r.status === 204, 'bus admin › Remove tracker', show(r));
  await sleep(3100);
  r = await send(JSON.stringify({ tracker_id: tracker, lat: 18.017, lng: -76.793 }), secret2);
  check(r.status === 401, 'tracker: a removed tracker cannot report', show(r));

  // Exports: nothing answers.
  for (const fn of ['export_class_list', 'class_list_export', 'export_marks', 'gradebook_export', 'mark_sheet_csv', 'export_people']) {
    r = await rpc(fn, {}, teacher);
    check(r.status === 404, `exports › /rpc/${fn} does not exist`, show(r));
  }
  r = await rpc('staff_exports_status', {}, teacher);
  check(r.status === 200 && r.json?.on === false, 'exports: the server says staff downloads are off', show(r));
} finally {
  cleanUp();
}
console.log(`\n# bus admin API tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
