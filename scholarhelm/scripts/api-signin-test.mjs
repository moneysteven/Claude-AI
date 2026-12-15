// ScholarHelm JA - sign-in v2 API tests against the LOCAL Supabase stack:
// trusted devices (the code only on a new device), unlock with Face ID or
// fingerprint (the `unlock` Edge Function), and Devices signed in.
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs the Edge Functions served. Every account here is fake and removed
// at the end. A software passkey stands in for the phone: it signs the
// way Face ID, Touch ID or a fingerprint reader does.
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
const fn = (name, body, token) => call(`/functions/v1/${name}`, { method: 'POST', token, body });
const refresh = (rt) => call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt } });
const b64url = (b) => Buffer.from(b).toString('base64url');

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
const password = 'Fake-test-pass-2027!';
const users = [];
async function makeUser(tag) {
  const email = `api-sv2-${tag}-${stamp}@example.test`;
  const r = await call('/auth/v1/admin/users', { method: 'POST', key: SERVICE, token: SERVICE, body: { email, password, email_confirm: true } });
  if (!r.json?.id) throw new Error(`could not make a test account: ${show(r)}`);
  users.push(r.json.id);
  return { email, id: r.json.id };
}
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const signIn = (email, ua = IPHONE) =>
  call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, headers: { 'User-Agent': ua } }).then((r) => r.json);

// A software passkey: signs like a platform authenticator (ES256, DER signature).
async function passkey(origin = 'http://localhost:5173') {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const spki = Buffer.from(await crypto.subtle.exportKey('spki', pair.publicKey)).toString('base64');
  const credentialId = b64url(crypto.randomBytes(32));
  const host = new URL(origin).hostname;
  const der = (raw) => {
    const part = (v) => { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; let t = v.subarray(i); if (t[0] & 0x80) t = Buffer.concat([Buffer.from([0]), t]); return Buffer.concat([Buffer.from([2, t.length]), t]); };
    const r = part(raw.subarray(0, 32)), s = part(raw.subarray(32));
    return Buffer.concat([Buffer.from([0x30, r.length + s.length]), r, s]);
  };
  async function assert(nonceHex, { verified = true } = {}) {
    const auth = Buffer.alloc(37);
    crypto.createHash('sha256').update(host).digest().copy(auth, 0);
    auth[32] = verified ? 0x05 : 0x01;
    const client = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: b64url(Buffer.from(nonceHex, 'hex')), origin }));
    const signed = Buffer.concat([auth, crypto.createHash('sha256').update(client).digest()]);
    const raw = Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, signed));
    return { credential_id: credentialId, authenticator_data: b64url(auth), client_data_json: b64url(client), signature: b64url(der(raw)) };
  }
  return { spki, credentialId, assert };
}

async function main() {
  // ------------------------------------------------- trusted device
  {
    const u = await makeUser('trust');
    let s1 = await signIn(u.email);
    let r = await call('/auth/v1/factors', { method: 'POST', token: s1.access_token, body: { factor_type: 'totp', friendly_name: 'Demo phone' } });
    const factor = r.json.id, secret = r.json.totp.secret;
    r = await call(`/auth/v1/factors/${factor}/challenge`, { method: 'POST', token: s1.access_token, body: {} });
    r = await call(`/auth/v1/factors/${factor}/verify`, { method: 'POST', token: s1.access_token, body: { challenge_id: r.json.id, code: totp(secret) } });
    const coded = r.json;
    r = await rpc('remember_this_phone', { p_label: 'iPhone, Safari' }, s1.access_token);
    check(r.status >= 400 && /mfa_required/.test(JSON.stringify(r.json)), 'mfa: a device is trusted only after the code', show(r));
    r = await rpc('remember_this_phone', { p_label: 'iPhone, Safari' }, coded.access_token);
    const deviceSecret = r.json?.token;
    check(r.status === 200 && /^[0-9a-f]{64}$/.test(deviceSecret ?? ''), 'mfa: the device gets its secret after the code', show(r));

    // Later, a new sign-in on the same device: password only.
    const s2 = await signIn(u.email);
    r = await rpc('my_context', {}, s2.access_token);
    check(r.json?.mfa === false, 'mfa: a new password sign-in is not confirmed on its own', show(r));
    r = await rpc('use_remembered_phone', { p_token: 'ab'.repeat(32) }, s2.access_token);
    check(r.json === false, 'mfa › trusted device recognised by server, not browser flag (a made-up secret is refused)', show(r));
    r = await rpc('my_context', {}, s2.access_token);
    check(r.json?.mfa === false && r.json?.remembered_phone === false, 'mfa: still not confirmed', show(r));
    r = await rpc('use_remembered_phone', { p_token: deviceSecret }, s2.access_token);
    check(r.json === true, 'mfa: the device secret is recognised', show(r));
    r = await rpc('my_context', {}, s2.access_token);
    check(r.json?.mfa === true && r.json?.remembered_phone === true, 'mfa: the server treats this sign-in as confirmed', show(r));
    // Quiet refresh (short tokens, rotation): the same sign-in stays confirmed.
    const s2b = (await refresh(s2.refresh_token)).json;
    r = await rpc('my_context', {}, s2b.access_token);
    check(Boolean(s2b.access_token) && r.json?.mfa === true, 'session: after a quiet token refresh the sign-in stays confirmed', show(r));
    // Another device: no secret, so the code is asked.
    const s3 = await signIn(u.email, PIXEL);
    r = await rpc('my_context', {}, s3.access_token);
    check(r.json?.mfa === false, 'mfa › code asked on new device only (server: another device is not confirmed)', show(r));
  }

  // ------------------------------------------------- unlock
  {
    const u = await makeUser('unlock');
    const s = await signIn(u.email);
    const pk = await passkey();
    let r = await fn('unlock', { action: 'register', credential_id: pk.credentialId, public_key: pk.spki, alg: -7, label: 'iPhone, Safari' });
    check(r.status === 401, 'unlock: turning on needs a sign-in', show(r));
    r = await fn('unlock', { action: 'register', credential_id: pk.credentialId, public_key: 'A'.repeat(124), alg: -7 }, s.access_token);
    check(r.status === 400 && r.json?.error === 'bad_key', 'unlock: a key that is not a real public key is refused', show(r));
    r = await fn('unlock', { action: 'register', credential_id: pk.credentialId, public_key: pk.spki, alg: -7, label: 'iPhone, Safari' }, s.access_token);
    const device = r.json?.device_id, key = r.json?.wrapping_key;
    check(r.status === 200 && Buffer.from(key ?? '', 'base64').length === 32, 'unlock: turned on, a 256-bit wrapping key given once', show(r));

    let ch = await fn('unlock', { action: 'challenge', device_id: device });
    check(ch.status === 200 && /^[0-9a-f]{64}$/.test(ch.json?.nonce ?? '') && ch.json?.credential_id === pk.credentialId,
      'unlock: a one-time challenge', show(ch));
    r = await fn('unlock', { action: 'unlock', device_id: device, nonce: ch.json.nonce, ...(await pk.assert(ch.json.nonce)) });
    check(r.status === 200 && r.json?.wrapping_key === key, 'unlock › opens with biometrics (server releases the key after a checked signature)', show(r));
    r = await fn('unlock', { action: 'unlock', device_id: device, nonce: ch.json.nonce, ...(await pk.assert(ch.json.nonce)) });
    check(r.status === 409, 'unlock: a challenge works once', show(r));

    ch = await fn('unlock', { action: 'challenge', device_id: device });
    r = await fn('unlock', { action: 'unlock', device_id: device, nonce: ch.json.nonce, ...(await pk.assert(ch.json.nonce, { verified: false })) });
    check(r.status === 401 && !r.json?.wrapping_key, 'unlock: without the phone checking the person (no user verification), no key', show(r));
    await new Promise((ok) => setTimeout(ok, 1500));
    const other = await passkey();
    ch = await fn('unlock', { action: 'challenge', device_id: device });
    const forged = await other.assert(ch.json.nonce);
    r = await fn('unlock', { action: 'unlock', device_id: device, nonce: ch.json.nonce, ...forged, credential_id: pk.credentialId });
    check(r.status === 401 && !r.json?.wrapping_key, 'unlock: another passkey cannot unlock', show(r));
    // Signing out (this device) deletes the key: what is saved on the phone can never be opened.
    await call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token });
    await new Promise((ok) => setTimeout(ok, 2500));
    ch = await fn('unlock', { action: 'challenge', device_id: device });
    check(ch.status === 404 && ch.json?.error === 'unlock_off', 'unlock: after signing out, the key is gone', show(ch));
  }

  // ------------------------------------------------- devices
  {
    const u = await makeUser('devices');
    const phone = await signIn(u.email, IPHONE);
    const laptop = await signIn(u.email, PIXEL);
    let r = await rpc('my_devices', {}, phone.access_token);
    check(r.status === 200 && r.json.length === 2 && r.json[0].this_device === true && /iPhone/.test(r.json[0].user_agent),
      'devices › list shows this device', show(r));
    check(!JSON.stringify(r.json).includes('"ip"'), 'devices: no internet address in the list');
    const laptopId = r.json.find((d) => !d.this_device)?.id;
    r = await rpc('sign_out_device', { p_session: laptopId }, phone.access_token);
    check(r.status < 300, 'devices: sign out the other device', show(r));
    r = await refresh(laptop.refresh_token);
    check(r.status >= 400, 'devices › sign out one device ends its session (its refresh token no longer works)', show(r));
    r = await refresh(phone.refresh_token);
    check(r.status === 200, 'devices: this device stays signed in', show(r));
    const phone2 = r.json;

    const tablet = await signIn(u.email, PIXEL);
    r = await rpc('sign_out_everywhere', {}, phone2.access_token);
    check(r.status === 200 && r.json >= 2, 'devices › sign out of all devices', show(r));
    const a = await refresh(phone2.refresh_token), b = await refresh(tablet.refresh_token);
    check(a.status >= 400 && b.status >= 400, 'devices: no device can refresh after Sign out of all devices', `${show(a)} | ${show(b)}`);
  }
}

try {
  await main();
} catch (e) {
  failed++;
  console.log(`not ok - script error: ${e?.stack ?? e}`);
} finally {
  for (const id of users) await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', key: SERVICE, token: SERVICE });
}
console.log(`\nSign-in v2 API tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
