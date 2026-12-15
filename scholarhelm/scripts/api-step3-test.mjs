// ScholarHelm JA - step 3 API tests against the LOCAL Supabase stack:
// password length, the phone PIN, the emailed reset code, size limits,
// the records watch over HTTP and uploads through the inbox.
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs the Edge Functions served (`supabase start` serves them) and
// psql on PATH (only to make one fake school for the upload tests).
// Every account and school here is fake and removed at the end.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';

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

async function call(path, { method = 'GET', token, key = ANON, body, raw, headers: extra = {} } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json', ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  let json = null; const text = await res.text();
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}
const fn = (name, body, token) => call(`/functions/v1/${name}`, { method: 'POST', token, body });
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();
const sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());

function totp(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = crypto.createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

const stamp = Date.now();
const password = 'Fake-test-pass-2027!';            // 20 characters, fake
const users = [];
async function makeUser(tag) {
  const email = `api-s3-${tag}-${stamp}@example.test`;
  const r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE, body: { email, password, email_confirm: true } });
  if (!r.json?.id) throw new Error(`could not make a test account: ${show(r)}`);
  users.push(r.json.id);
  return { email, id: r.json.id };
}
async function signIn(email, pw = password) {
  return call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pw } });
}
async function aal2(token) {
  let r = await call('/auth/v1/factors', { method: 'POST', token, body: { factor_type: 'totp', friendly_name: 'Test phone' } });
  const id = r.json.id, secret = r.json.totp.secret;
  r = await call(`/auth/v1/factors/${id}/challenge`, { method: 'POST', token, body: {} });
  r = await call(`/auth/v1/factors/${id}/verify`, { method: 'POST', token, body: { challenge_id: r.json.id, code: totp(secret) } });
  return r.json.access_token;
}
// The phone's device key (what the app keeps in IndexedDB, not extractable there).
async function deviceKey() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = Buffer.from(await crypto.subtle.exportKey('spki', pair.publicKey)).toString('base64');
  const sign = async (msg) => Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(msg))).toString('base64');
  return { pub, sign };
}
async function unlock(device, key, pin) {
  const ch = await fn('pin', { action: 'challenge', device_id: device });
  if (ch.status !== 200) return ch;
  return fn('pin', { action: 'unlock', device_id: device, nonce: ch.json.nonce, pin, signature: await key.sign(`scholarhelm-pin-unlock\n${device}\n${ch.json.nonce}`) });
}
async function untilNoWait(device) {
  for (let i = 0; i < 20; i++) {
    const w = sql(`select coalesce(ceil(extract(epoch from wait_until - now())), 0) from private.code_tries where kind = 'pin' and subject = '${device}'`);
    if (!w || Number(w) <= 0) return;
    await sleep(Math.min(Number(w), 16));
  }
}
async function mailCode(email) {
  for (let i = 0; i < 20; i++) {
    const s = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`).then((r) => r.json());
    const m = s.messages?.[0];
    if (m) {
      const full = await fetch(`${MAIL}/api/v1/message/${m.ID}`).then((r) => r.json());
      await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ IDs: [m.ID] }) });
      return { subject: full.Subject, code: (full.Text.match(/\b(\d{6})\b/) ?? [])[1] };
    }
    await sleep(0.5);
  }
  return {};
}

// A small, valid PNG (8-bit RGB), so the tests need no picture files.
function makePng(w, h) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rows.set([0x2e, 0x7d + y, 0x32 + x], y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

let school = null;
try {
  // ---------------------------------------------------------------- auth
  {
    let r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE,
      body: { email: `api-s3-short-${stamp}@example.test`, password: 'Fourteen-chars', email_confirm: true } });
    check(r.status === 422 && r.json?.error_code === 'weak_password', 'auth › server refuses 14-character password', show(r));
    if (r.json?.id) users.push(r.json.id);
    const u = await makeUser('auth');
    const s = (await signIn(u.email)).json;
    r = await call('/auth/v1/user', { method: 'PUT', token: s.access_token, body: { password: 'Fourteen-chars' } });
    check(r.status === 422 && r.json?.error_code === 'weak_password', 'auth: changing to a 14-character password is refused too', show(r));
    // A password change needs a recent sign-in (Supabase Auth's secure
    // password change: within 24 hours, or a code sent by email).
    sql(`update auth.sessions set created_at = now() - interval '25 hours' where id = '${claims(s.access_token).session_id}'`);
    r = await call('/auth/v1/user', { method: 'PUT', token: s.access_token, body: { password: 'A-new-fake-pass-2027' } });
    check(r.status >= 400 && /reauthenticat/i.test(JSON.stringify(r.json)), 'reauth › password change needs a recent sign-in', show(r));
  }

  // ---------------------------------------------------------------- size
  {
    const u = await makeUser('size');
    const t = (await signIn(u.email)).json.access_token;
    const big = JSON.stringify({ p_token: 'x'.repeat(1_100_000) });
    let r = await call('/rest/v1/rpc/use_remembered_phone', { method: 'POST', token: t, raw: big });
    check(r.status === 400, 'size › oversized request refused', show(r));
    r = await call('/rest/v1/rpc/my_reported_incidents', { method: 'POST', token: t, body: { p_limit: 5 } });
    check(r.status === 200, 'size: an ordinary request still works', show(r));
    r = await fn('pin', { action: 'challenge', device_id: crypto.randomUUID(), padding: 'x'.repeat(70_000) });
    check(r.status === 400, 'size: the Edge Functions refuse oversized bodies too', show(r));

    // ------------------------------------------------------------ audit over HTTP
    r = await call('/rest/v1/marks?select=id', { token: t });
    check(r.status === 401 || r.status === 403, 'audit › direct table read of marks refused (over HTTP)', show(r));
    r = await call('/rest/v1/attendance_marks?select=id', { token: t });
    check(r.status === 401 || r.status === 403, 'audit: direct read of attendance refused (over HTTP)', show(r));
    r = await call(`/rest/v1/rpc/open_student_record?p_student=${crypto.randomUUID()}`, { token: t });
    check(r.status >= 400, 'audit: opening a record with GET (no log) is refused', show(r));
    r = await call('/rest/v1/students?select=id,date_of_birth', { token: t });
    check(r.status === 401 || r.status === 403, 'audit: dates of birth cannot be listed', show(r));
    // Attack: the GraphQL endpoint and table embedding are other ways in.
    r = await call('/graphql/v1', { method: 'POST', token: t, body: { query: '{ marksCollection(first: 5) { edges { node { id score } } } }' } });
    check(!JSON.stringify(r.json ?? '').includes('"score"') && !(r.json?.data?.marksCollection), 'attack: marks cannot be read through GraphQL', show(r));
    r = await call('/rest/v1/students?select=id,marks(score)', { token: t });
    check(r.status >= 400, 'attack: marks cannot be embedded in a student list', show(r));
  }

  // ---------------------------------------------------------------- pin
  {
    const u = await makeUser('pin');
    const s = (await signIn(u.email)).json;
    const key = await deviceKey();
    const setSig = await key.sign(`scholarhelm-pin-set\n${key.pub}`);
    let r = await fn('pin', { action: 'set', pin: '123456', public_key: key.pub, signature: setSig }, s.access_token);
    check(r.status === 400 && r.json?.error === 'easy_pin', 'pin › easy pins refused (by the server)', show(r));
    const other = await deviceKey();
    r = await fn('pin', { action: 'set', pin: '493817', public_key: key.pub, signature: await other.sign(`scholarhelm-pin-set\n${key.pub}`) }, s.access_token);
    check(r.status === 400 && r.json?.error === 'bad_device', 'pin: a PIN for a device key the phone does not hold is refused', show(r));
    r = await fn('pin', { action: 'set', pin: '493817', public_key: key.pub, signature: setSig });
    check(r.status === 401, 'pin: setting a PIN needs a sign-in', show(r));
    r = await fn('pin', { action: 'set', pin: '493817', public_key: key.pub, signature: setSig }, s.access_token);
    check(r.status === 200 && /^[0-9a-f-]{36}$/.test(r.json?.device_id ?? '') && Buffer.from(r.json?.wrapping_key ?? '', 'base64').length === 32,
      'pin › the server gives a 256-bit wrapping key', show(r));
    const device = r.json.device_id, wrapping = r.json.wrapping_key;
    const stored = sql(`select pin_hash from private.trusted_phones where id = '${device}'`);
    check(/^scrypt\$65536\$8\$1\$/.test(stored) && !stored.includes('493817'), 'pin › stored only as a slow hash on the server (over HTTP)', stored.slice(0, 30));

    r = await unlock(device, key, '493817');
    check(r.status === 200 && r.json?.wrapping_key === wrapping, 'pin › right pin unlocks', show(r));
    r = await unlock(device, other, '493817');
    check(r.status === 401 && r.json?.error === 'bad_device', 'pin: the right PIN from another device is refused', show(r));
    await untilNoWait(device);
    // Two unlocks with one challenge: only one can use it.
    const ch = await fn('pin', { action: 'challenge', device_id: device });
    const sig = await key.sign(`scholarhelm-pin-unlock\n${device}\n${ch.json.nonce}`);
    const both = await Promise.all([1, 2].map(() => fn('pin', { action: 'unlock', device_id: device, nonce: ch.json.nonce, pin: '493817', signature: sig })));
    check(both.filter((x) => x.status === 200).length === 1 && both.some((x) => x.json?.error === 'challenge_expired'),
      'pin: a challenge can be used once only', both.map(show).join(' | '));

    // Five wrong PINs, with the growing wait between them.
    let last = null, waited = false;
    for (let i = 1; i <= 5; i++) {
      await untilNoWait(device);
      last = await unlock(device, key, '000999'.replace('999', String(100 + i)));
      if (i === 2) {
        const early = await fn('pin', { action: 'challenge', device_id: device });
        waited = early.status === 429 && early.json?.wait_seconds >= 1;
      }
    }
    check(waited, 'lockout › growing delay between wrong PINs (over HTTP)');
    check(last.status === 401 && last.json?.error === 'pin_reset', 'pin › fifth wrong pin wipes the key', show(last));
    r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
    check(r.status >= 400, 'pin › fifth wrong pin ends the session on the server', show(r));
    await untilNoWait(device);
    r = await unlock(device, key, '493817');
    check(r.status === 404 && r.json?.error === 'pin_not_set', 'pin: after the fifth wrong PIN even the right one no longer works', show(r));

    // Sign out everywhere ends every sign-in and forgets the PIN phones.
    const s2 = (await signIn(u.email)).json, s3 = (await signIn(u.email)).json;
    r = await call('/rest/v1/rpc/sign_out_everywhere', { method: 'POST', token: s2.access_token, body: {} });
    check(r.status === 200 && r.json >= 2, 'session › sign out everywhere ends every sign-in', show(r));
    r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s3.refresh_token } });
    check(r.status >= 400, 'session: the other phone\'s sign-in no longer refreshes', show(r));
  }

  // ---------------------------------------------------------------- reset
  if (!MAIL) {
    console.log('# no mail catcher: skipping the reset tests');
  } else {
    const u = await makeUser('reset');
    let r = await call('/auth/v1/recover', { method: 'POST', body: { email: u.email } });
    const mail = await mailCode(u.email);
    check(r.status === 200 && /^\d{6}$/.test(mail.code ?? '') && /reset code/i.test(mail.subject ?? ''), 'reset › emailed 6-digit code', `${r.status} ${JSON.stringify(mail)}`);
    const newPw = 'Another-fake-pass-2027';
    r = await fn('reset', { email: u.email, code: mail.code, password: 'Fourteen-chars' });
    check(r.status === 400 && r.json?.error === 'weak_password', 'reset: a 14-character new password is refused', show(r));
    r = await fn('reset', { email: u.email, code: mail.code, password: newPw });
    check(r.status === 200 && r.json?.ok === true, 'reset › code resets the password', show(r));
    r = await signIn(u.email, newPw);
    check(r.status === 200, 'reset: the new password works', show(r));
    r = await signIn(u.email, password);
    check(r.status === 400, 'reset: the old password no longer works', show(r));
    r = await fn('reset', { email: u.email, code: mail.code, password: 'Third-fake-pass-2027' });
    check(r.status === 400, 'reset: a used code cannot be used again', show(r));

    // Five wrong codes: the code stops working, a new one is needed.
    await sleep(2);
    r = await call('/auth/v1/recover', { method: 'POST', body: { email: u.email } });
    const mail2 = await mailCode(u.email);
    const subject = crypto.createHash('sha256').update(u.email).digest('hex');
    const wrong = mail2.code === '000000' ? '111111' : '000000';
    // The used code above counted as one wrong try; start this count afresh.
    sql(`delete from private.code_tries where kind = 'reset' and subject = '${subject}'`);
    let res = [];
    for (let i = 1; i <= 5; i++) {
      for (let k = 0; k < 20; k++) {
        const w = sql(`select coalesce(ceil(extract(epoch from max(wait_until) - now())), 0) from private.code_tries where kind = 'reset' and subject = '${subject}'`);
        if (!w || Number(w) <= 0) break;
        await sleep(Number(w));
      }
      res.push(await fn('reset', { email: u.email, code: wrong, password: newPw + 'x' }));
    }
    check(res.slice(0, 4).every((x) => x.json?.error === 'code_wrong') && res[4].json?.error === 'new_code_needed',
      'lockout › new code needed after 5 wrong tries', res.map(show).join(' | '));
    const quick = await fn('reset', { email: u.email, code: mail2.code, password: newPw + 'x' });
    check(quick.status === 429 && quick.json?.wait_seconds >= 1, 'lockout › growing delay after wrong codes (reset, over HTTP)', show(quick));
    sql(`update private.code_tries set wait_until = now() - interval '1 second' where kind = 'reset' and subject = '${subject}'`);
    r = await fn('reset', { email: u.email, code: mail2.code, password: newPw + 'x' });
    check(r.status === 400, 'reset › the right code no longer works after five wrong ones', show(r));
    r = await signIn(u.email, newPw);
    check(r.status === 200, 'lockout: the account itself is never locked', show(r));
  }

  // ---------------------------------------------------------------- uploads
  {
    const admin = await makeUser('admin');
    const parent = await makeUser('parent');
    school = crypto.randomUUID();
    sql(`insert into public.schools (id, name, short_code, parish, region, school_type, is_demo)
           values ('${school}', 'API test school (fake)', 'ATS', 'st_andrew', 'Test region', 'secondary', true);
         insert into public.school_settings (school_id) values ('${school}');
         insert into public.profiles (id, first_name, last_name, email, is_demo) values
           ('${admin.id}', 'Test', 'Admin', '${admin.email}', true), ('${parent.id}', 'Test', 'Parent', '${parent.email}', true);
         insert into public.memberships (user_id, school_id, role, capabilities) values
           ('${admin.id}', '${school}', 'school_admin', '{}'), ('${parent.id}', '${school}', 'parent', '{}');`);
    const ta = await aal2((await signIn(admin.email)).json.access_token);
    const tp = (await signIn(parent.email)).json.access_token;

    const put = async (token, user, bytes, type = 'image/png', bucket = 'inbox', path) => {
      const p = path ?? `${school}/${user}/${crypto.randomUUID()}.bin`;
      const res = await fetch(`${API}/storage/v1/object/${bucket}/${p}`, { method: 'POST', body: bytes,
        headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': type } });
      const text = await res.text();
      if (process.env.DEBUG_UPLOADS) console.log(`# ${bucket}/${p} -> ${res.status} ${text.slice(0, 200)}`);
      return { status: res.status, path: p };
    };
    // A real 40x30 PNG, made here.
    const png = makePng(40, 30);

    let r = await put(ta, admin.id, png, 'image/png', 'crests', `${school}/crests/crest-${crypto.randomUUID()}.png`);
    check(r.status >= 400, 'upload › direct upload to real bucket refused', `got ${r.status}`);
    r = await put(ta, admin.id, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml');
    check(r.status >= 400, 'upload: an SVG cannot even go into the inbox', `got ${r.status}`);
    r = await put(tp, parent.id, png, 'image/png', 'inbox', `${school}/${admin.id}/${crypto.randomUUID()}.bin`);
    check(r.status >= 400, 'upload: nobody can put a file in someone else\'s inbox folder', `got ${r.status}`);

    // A disguised file: an SVG with a script, sent as image/png.
    r = await put(ta, admin.id, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/png');
    let f = await fn('upload', { purpose: 'crest', school_id: school, inbox_path: r.path }, ta);
    check(f.status === 415 && f.json?.error === 'svg_refused', 'upload › svg crest refused', show(f));
    const left = await fetch(`${API}/storage/v1/object/inbox/${r.path}`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
    await left.text();
    check(left.status >= 400, 'upload: the inbox copy is deleted after the check', `got ${left.status}`);
    r = await put(ta, admin.id, Buffer.concat([Buffer.from('MZ'), crypto.randomBytes(200)]), 'image/png');
    f = await fn('upload', { purpose: 'crest', school_id: school, inbox_path: r.path }, ta);
    check(f.status === 415 && f.json?.error === 'wrong_type', 'upload › wrong magic bytes refused (program named as a picture)', show(f));
    r = await put(ta, admin.id, Buffer.from('%PDF-1.4\n%%EOF'), 'application/pdf');
    f = await fn('upload', { purpose: 'crest', school_id: school, inbox_path: r.path }, ta);
    check(f.status === 415 && f.json?.error === 'wrong_type', 'upload: a PDF is not a crest', show(f));

    // Not an admin, and not a fresh sign-in.
    r = await put(tp, parent.id, png);
    f = await fn('upload', { purpose: 'crest', school_id: school, inbox_path: r.path }, tp);
    check(f.status === 403, 'upload: only the school admin can change the crest', show(f));

    // The real thing: a PNG crest, with junk hidden after the picture.
    r = await put(ta, admin.id, Buffer.concat([png, Buffer.from('<script>alert(1)</script>')]), 'image/png');
    f = await fn('upload', { purpose: 'crest', school_id: school, inbox_path: r.path }, ta);
    check(f.status === 200 && f.json?.bucket === 'crests' && f.json?.kind === 'png', 'upload › crest re-encoded and set on the school', show(f));
    const crest = sql(`select crest_path from public.schools where id = '${school}'`);
    check(crest === f.json?.path, 'upload: set_school_brand saved the crest', crest);
    const got = await fetch(`${API}/storage/v1/object/authenticated/crests/${crest}`, { headers: { apikey: ANON, Authorization: `Bearer ${ta}` } });
    const bytes = Buffer.from(await got.arrayBuffer());
    check(got.status === 200 && bytes[0] === 0x89 && !bytes.includes(Buffer.from('<script>')), 'upload › image re-encoded (hidden part removed)', `got ${got.status}`);
    r = await call('/rest/v1/rpc/set_school_brand', { method: 'POST', token: ta, body: { p_school: school, p_crest_path: `${school}/crests/crest-${crypto.randomUUID()}.png` } });
    check(r.status === 400, 'upload: set_school_brand refuses a file the upload check never saw', show(r));

    // ------------------------------------------------------------ reauth over HTTP
    const stale = (await signIn(admin.email)).json; // password only: aal1
    r = await call('/rest/v1/rpc/set_absence_photos', { method: 'POST', token: stale.access_token, body: { p_school: school, p_on: true } });
    check(r.status === 403, 'reauth: a school setting needs the authenticator code (aal1 refused)', show(r));
  }
} catch (e) {
  failed++; console.log(`not ok - script error: ${e.stack}`);
} finally {
  if (school) {
    try {
      const names = sql(`select name from storage.objects where bucket_id = 'crests' and name like '${school}/%'`).split('\n').filter(Boolean);
      if (names.length) await fetch(`${API}/storage/v1/object/crests`, { method: 'DELETE', body: JSON.stringify({ prefixes: names }),
        headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' } }).then((x) => x.text());
      // Like supabase/seed/remove-demo.sql: the fake school's rows, its log
      // entries included, go in one transaction with triggers paused.
      sql(`begin; set local session_replication_role = replica;
           delete from private.uploads where school_id = '${school}';
           delete from private.record_watch_alerts where school_id = '${school}';
           delete from public.audit_log where school_id = '${school}' or actor_user_id in (${users.map((u) => `'${u}'`).join(',')});
           delete from public.notifications where user_id in (${users.map((u) => `'${u}'`).join(',')});
           delete from public.memberships where school_id = '${school}';
           delete from public.school_settings where school_id = '${school}';
           delete from public.schools where id = '${school}'; commit;`);
    } catch (e) { console.log(`# could not fully remove the fake school ${school}: ${String(e.stderr ?? e.message).split('\n')[0]}`); }
  }
  if (users.length) { try { sql(`delete from public.profiles where id in (${users.map((u) => `'${u}'`).join(',')})`); } catch { /* still in use */ } }
  for (const id of users) await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
}

console.log(`\nStep 3 API tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
