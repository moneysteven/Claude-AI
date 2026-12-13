// Session rules (PHASE-1-BRIEF.md §7.2, §9.2): cookie attributes, new tokens, the idle and 12-hour limits, passive
// calls, sign-out. Times the database enforces are moved with test-only fixture updates (flows.js fixture()).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import {
  APP_ENV, PASSWORD, signUp, signUpVerified, signIn, session, verify, codeFor, nextIp, fromIp, cookieHeader,
  sessionCookieOf, logRows, fixture, tenantOf, waitTagged,
} from '../helpers/flows.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await t?.close(); });

const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const BY_TOKEN = "token_hash = sha256(convert_to($1, 'UTF8'))";
const row = (token) => one(`SELECT * FROM crm.sessions WHERE ${BY_TOKEN}`, [token]);
const age = (token, minutes) => fixture(su, `UPDATE crm.sessions SET last_activity_at = now() - make_interval(mins => $2) WHERE ${BY_TOKEN}`, [token, minutes]);
const NEW_PASSWORD = 'green turtles nap under the old pier';

test('session.cookie_attributes', async () => {
  const s = await signUp(t);
  const raw = [].concat(s.res.headers['set-cookie']);
  assert.equal(raw.length, 1);
  assert.match(raw[0], /^__Host-crm_s=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict$/, 'no Domain, no Max-Age, no Expires');
  const code = await codeFor(t, s.body.email);
  const v = await verify(t, s.token, s.csrf, code);
  const cookies = [].concat(v.headers['set-cookie']);
  assert.ok(cookies.some((c) => /^__Host-crm_s=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict$/.test(c)));
  assert.ok(cookies.some((c) => /^__Host-crm_dev=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=15552000; Secure; HttpOnly; SameSite=Strict$/.test(c)), 'the device cookie: 180 days');
  const token = sessionCookieOf(v);
  // Only the SHA-256 of the token is stored; nothing in the row holds the token itself.
  const r = await row(token);
  assert.ok(r, 'found by its hash');
  assert.ok(!JSON.stringify(await one(`SELECT row_to_json(s) AS j FROM crm.sessions s WHERE ${BY_TOKEN}`, [token])).includes(token));
  const span = (r.absolute_expires_at - r.created_at) / 3600_000;
  assert.ok(span > 11.99 && span <= 12.01, `a 12-hour limit (${span} h)`);
  const device = sessionCookieOf(v, '__Host-crm_dev');
  const d = await one('SELECT row_to_json(x) AS j FROM crm.trusted_devices x WHERE user_id = $1', [r.user_id]);
  assert.ok(d, 'the device is remembered');
  assert.ok(!JSON.stringify(d.j).includes(device), 'by its hash only');
});

test('session.rotation', async () => {
  const s = await signUp(t);
  const code = await codeFor(t, s.body.email);
  const v = await verify(t, s.token, s.csrf, code);
  const afterCode = sessionCookieOf(v);
  assert.notEqual(afterCode, s.token, 'a new token after the email code');
  assert.equal((await session(t, s.token)).status, 401);
  const me = await session(t, afterCode);
  const signedIn = await signIn(t, s.body.email, PASSWORD);
  assert.equal(signedIn.res.status, 200);
  assert.ok(signedIn.token && signedIn.token !== afterCode, 'a new token at sign-in');
  // Password change (inside the 10-minute window the code opened): a new token here, every other session ends.
  const wrong = await t.request('POST', '/api/me/password', { json: { currentPassword: 'not my password, sorry', newPassword: NEW_PASSWORD }, cookie: cookieHeader(afterCode), csrf: me.json.csrfToken, headers: fromIp(nextIp()) });
  assert.equal(wrong.status, 400);
  assert.ok(wrong.json.fields.currentPassword);
  const changed = await t.request('POST', '/api/me/password', { json: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, cookie: cookieHeader(afterCode), csrf: me.json.csrfToken, headers: fromIp(nextIp()) });
  assert.equal(changed.status, 200, changed.text);
  const afterChange = sessionCookieOf(changed);
  assert.ok(afterChange && afterChange !== afterCode, 'a new token at password change');
  assert.equal((await session(t, afterCode)).status, 401, 'the old token stops working');
  assert.equal((await session(t, signedIn.token)).status, 401, 'other sessions end');
  assert.equal((await session(t, afterChange)).status, 200);
  await waitTagged(t, s.body.email, 'security_notice');
  const { tenant_id: tenantId } = await tenantOf(su, s.body.email);
  assert.ok((await logRows(su, tenantId)).some((x) => x.event === 'authn.password_changed'));
  assert.equal((await signIn(t, s.body.email, NEW_PASSWORD)).res.status, 200);
});

test('session.idle_signs_out', async () => {
  const acct = await signUpVerified(t);
  assert.equal(acct.me.ui.idleMinutes, 30);
  await age(acct.token, 29);
  assert.equal((await session(t, acct.token, { passive: false })).status, 200, 'inside the limit');
  assert.ok(Date.now() - (await row(acct.token)).last_activity_at < 10_000, 'activity counted');
  await age(acct.token, 31);
  const r = await session(t, acct.token);
  assert.equal(r.status, 401);
  assert.equal(r.json.error, 'signed_out');
  assert.match([].concat(r.headers['set-cookie'] || []).join(), /__Host-crm_s=;.*Max-Age=0/, 'the cookie is cleared');
  assert.equal(await row(acct.token), undefined, 'the row is gone');
  assert.equal((await session(t, acct.token, { passive: false })).status, 401);
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  const ev = (await logRows(su, tenantId)).filter((x) => x.event === 'authn.timeout');
  assert.equal(ev.length, 1);
  assert.equal(ev[0].detail.reason, 'timed_out');
});

test('session.absolute_12h', async () => {
  const acct = await signUpVerified(t);
  const before = await row(acct.token);
  assert.equal((await session(t, acct.token, { passive: false })).status, 200);
  assert.equal((await row(acct.token)).absolute_expires_at.getTime(), before.absolute_expires_at.getTime(), 'activity never extends it');
  await fixture(su, `UPDATE crm.sessions SET absolute_expires_at = now() - interval '1 second', last_activity_at = now() WHERE ${BY_TOKEN}`, [acct.token]);
  assert.equal((await session(t, acct.token, { passive: false })).status, 401, 'busy or not, 12 hours is the end');
  assert.equal(await row(acct.token), undefined);
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  assert.ok((await logRows(su, tenantId)).some((x) => x.event === 'authn.timeout' && x.detail.reason === 'expired'));
});

test('session.passive_does_not_extend', async () => {
  const acct = await signUpVerified(t);
  await age(acct.token, 20);
  const was = (await row(acct.token)).last_activity_at.getTime();
  for (let i = 0; i < 3; i++) assert.equal((await session(t, acct.token, { passive: true })).status, 200);
  assert.equal((await row(acct.token)).last_activity_at.getTime(), was, 'passive calls leave the idle clock alone');
  await age(acct.token, 31);
  assert.equal((await session(t, acct.token, { passive: true })).status, 401, 'and they still end an idle session');
  // An active call does count.
  const other = await signUpVerified(t);
  await age(other.token, 20);
  assert.equal((await session(t, other.token, { passive: false })).status, 200);
  assert.ok(Date.now() - (await row(other.token)).last_activity_at < 10_000);
});

test('session.sign_out_clears_site_data', async () => {
  const acct = await signUpVerified(t);
  const noToken = await t.request('POST', '/api/auth/sign-out', { json: {}, cookie: cookieHeader(acct.token), headers: fromIp(nextIp()) });
  assert.equal(noToken.status, 403, 'sign-out needs the CSRF value too');
  assert.ok(await row(acct.token), 'and nothing changed');
  const r = await t.request('POST', '/api/auth/sign-out', { json: {}, cookie: cookieHeader(acct.token), csrf: acct.csrf, headers: fromIp(nextIp()) });
  assert.equal(r.status, 204);
  // The cached pages go; the device cookie and "Your accounts on this device" stay (findings WEB-08, S3, S4): only the
  // session cookie is expired, by name.
  assert.equal(r.headers['clear-site-data'], '"cache"');
  assert.match([].concat(r.headers['set-cookie']).join(), /^__Host-crm_s=; Path=\/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly; SameSite=Strict$/);
  assert.equal([].concat(r.headers['set-cookie']).length, 1, 'the device cookie is left alone');
  assert.equal(r.body.length, 0);
  assert.equal(await row(acct.token), undefined, 'the row is gone');
  assert.equal((await session(t, acct.token)).status, 401);
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  assert.ok((await logRows(su, tenantId)).some((x) => x.event === 'authn.logout' && x.outcome === 'success'));
  // A session still waiting for its email code can sign out too.
  const s = await signUp(t);
  const out = await t.request('POST', '/api/auth/sign-out', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf, headers: fromIp(nextIp()) });
  assert.equal(out.status, 204);
  assert.equal(await row(s.token), undefined);
});
