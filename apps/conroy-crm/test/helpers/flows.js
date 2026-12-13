// The sign-up, code and sign-in steps as the page does them, for API tests. Each request may come from its own
// address (X-Forwarded-For with TRUST_PROXY_HOPS=1), so per-address limits only bite where a test means them to.
import assert from 'node:assert/strict';
import { waitForEmail, codeFrom, emailsTo } from './outbox.js';

export const PASSWORD = 'blue boats at Port Royal in June';
export const APP_ENV = Object.freeze({ TRUST_PROXY_HOPS: '1' });

let n = 0;
// A fresh address for each call (10.x.y.z).
export function nextIp() {
  n++;
  return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}
export const fromIp = (ip) => ({ 'X-Forwarded-For': ip });

// The __Host-crm_s cookie a reply set ("" when it expired it, null when it set none).
export function sessionCookieOf(res, name = '__Host-crm_s') {
  const all = [].concat(res.headers['set-cookie'] || []);
  const c = all.find((x) => x.startsWith(`${name}=`));
  if (!c) return null;
  return c.slice(name.length + 1).split(';')[0];
}
export const cookieHeader = (token, device) => [token ? `__Host-crm_s=${token}` : null, device ? `__Host-crm_dev=${device}` : null].filter(Boolean).join('; ');

export function signupBody(over = {}) {
  return {
    businessName: 'Ocean Grill', ownerName: 'Ann Lee', email: `ann.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@ocean.test`,
    password: PASSWORD, country: 'JM', currency: 'JMD', timeZone: 'America/Jamaica', acceptTerms: true, ...over,
  };
}

export async function signUp(t, over = {}, { ip = nextIp(), device } = {}) {
  const body = signupBody(over);
  const res = await t.request('POST', '/api/signup', { json: body, headers: fromIp(ip), cookie: device ? cookieHeader(null, device) : undefined });
  return { res, body, token: sessionCookieOf(res), csrf: res.json?.csrfToken, ip };
}

// Waits for the newest code sent to that address (after `after` earlier emails to it).
export async function codeFor(t, email, after = 0) {
  const msg = await waitForEmail(t.outboxDir, email, { after, timeout: 8000 });
  const code = codeFrom(msg);
  assert.ok(code, `a code in the email to ${email}`);
  return code;
}
export const countTo = async (t, email) => (await emailsTo(t.outboxDir, email)).length;

export async function verify(t, token, csrf, code, { ip = nextIp(), device } = {}) {
  return t.request('POST', '/api/signup/verify-email', { json: { code }, cookie: cookieHeader(token, device), csrf, headers: fromIp(ip) });
}

export async function session(t, token, { passive = true, ip = nextIp() } = {}) {
  const headers = fromIp(ip);
  if (passive) headers['X-CRM-Passive'] = '1';
  return t.request('GET', '/api/session', { cookie: cookieHeader(token), headers });
}

// Sign-up and the code: a full session. → { token, csrf, email, body, device }
export async function signUpVerified(t, over = {}) {
  const s = await signUp(t, over);
  assert.equal(s.res.status, 202, s.res.text);
  const code = await codeFor(t, s.body.email);
  const v = await verify(t, s.token, s.csrf, code);
  assert.equal(v.status, 200, v.text);
  const token = sessionCookieOf(v);
  const device = sessionCookieOf(v, '__Host-crm_dev');
  const me = await session(t, token);
  assert.equal(me.status, 200, me.text);
  return { token, csrf: me.json.csrfToken, email: s.body.email, body: s.body, device, me: me.json };
}

export async function signIn(t, email, password, { ip = nextIp(), device, link } = {}) {
  const json = { email, password };
  if (link) json.link = link;
  const res = await t.request('POST', '/api/auth/sign-in', { json, headers: fromIp(ip), cookie: device ? cookieHeader(null, device) : undefined });
  return { res, token: sessionCookieOf(res), device: sessionCookieOf(res, '__Host-crm_dev') };
}

export async function csrfOf(t, token) {
  const me = await session(t, token);
  assert.equal(me.status, 200, me.text);
  return me.json.csrfToken;
}

// Security-log rows of a business, read as the superuser (tests only).
export async function logRows(su, tenantId) {
  const { rows } = await su.query('SELECT event, outcome, actor_user_id, detail, session_ref FROM crm_log.security_log WHERE tenant_id = $1 ORDER BY seq', [tenantId]);
  return rows;
}

export const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
export function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// A test-only change made as the superuser with ordinary triggers off (the guard triggers would refuse it): moving a
// session's last activity back, expiring a code or link, setting a counter. Never used to make a check pass.
export async function fixture(su, sql, params = []) {
  await su.query('BEGIN');
  try {
    await su.query("SET LOCAL session_replication_role = 'replica'");
    const r = await su.query(sql, params);
    await su.query('COMMIT');
    return r;
  } catch (e) {
    await su.query('ROLLBACK');
    throw e;
  }
}

export async function tenantOf(su, email) {
  const { rows: [r] } = await su.query('SELECT tenant_id, id AS user_id FROM crm.users WHERE email_norm = $1', [email.trim().toLowerCase()]);
  return r || null;
}

// A second person in a business (Full access, email confirmed), added in a job context as the team pages will.
export async function addPerson(t, tenantId, { fullName = 'Sam Brown', email = `sam.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@ocean.test`, password = 'sam keeps the boat keys by the door', level = 'full' } = {}) {
  const { hashPassword } = await import('../../server/crypto/pwhash.js');
  const userId = t.app.deps.ids.uuid();
  const enc = await hashPassword(t.app.deps.keyring, password, { tenantId, userId });
  await t.app.deps.tx.withJob(tenantId, 'test_people', async (c) => {
    await c.query(`INSERT INTO crm.users (tenant_id, id, email_norm, email, password_enc, password_set_at, email_verified_at)
      VALUES ($1, $2, $3, $4, $5, now(), now())`, [tenantId, userId, email.toLowerCase(), email, enc]);
    await c.query('INSERT INTO crm.memberships (tenant_id, user_id, full_name, access_level) VALUES ($1, $2, $3, $4)', [tenantId, userId, fullName, level]);
  });
  return { userId, email, password, fullName };
}

// The token in a reset or email-change link (…/reset#t=<token>).
export function linkToken(msg) {
  const m = /#t=([A-Za-z0-9_-]+)/.exec(msg?.text || '');
  assert.ok(m, 'a link in the email');
  return m[1];
}

// Waits for an email of that tag (outbox "tag": the outbox kind) to that address, after `after` such emails.
export async function waitTagged(t, email, tag, { after = 0, timeout = 8000 } = {}) {
  const until = Date.now() + timeout;
  for (;;) {
    const all = (await emailsTo(t.outboxDir, email)).filter((m) => m.tag === tag);
    if (all.length > after) return all.at(-1);
    if (Date.now() > until) throw new Error(`no ${tag} email to ${email} within ${timeout} ms`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
export const tagged = async (t, email, tag) => (await emailsTo(t.outboxDir, email)).filter((m) => m.tag === tag);
export const settle = (ms = 1500) => new Promise((r) => setTimeout(r, ms));

// A signed-in request as `who` ({ token, csrf }), from its own address.
export function send(t, who, method, path, json) {
  return t.request(method, path, { json, cookie: cookieHeader(who.token), csrf: who.csrf, headers: fromIp(nextIp()) });
}

// The emailed code the code panel asks for (settings, or a download), as the page asks for it. → the 6 digits.
export async function stepUpCode(t, who, { purpose = 'settings' } = {}) {
  const before = (await tagged(t, who.email, 'email_code')).length;
  const r = await send(t, who, 'POST', '/api/auth/step-up/send-code', { purpose });
  assert.equal(r.status, 202, r.text);
  const code = codeFrom(await waitTagged(t, who.email, 'email_code', { after: before }));
  assert.ok(code, 'a code in the email');
  return code;
}

// Ends a session's 10-minute settings window, as if 10 minutes had passed.
export async function endSettingsWindow(su, token) {
  await fixture(su, "UPDATE crm.sessions SET settings_fresh_until = now() - interval '1 second' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [token]);
}
