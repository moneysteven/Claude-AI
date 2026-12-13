// Sign-in limits and sameness, forgot and reset, email change, new-device emails (PHASE-1-BRIEF.md §5.2, §7.1, §7.5,
// §9.2; THREAT-MODEL.md T6, T7, T12). The app runs on a clock the test moves, so the waits can be checked exactly.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { fakeClock } from '../../server/ports/clock.js';
import { WRONG, STOPPED, BAD_LINK } from '../../server/auth/signin.js';
import { MESSAGES } from '../../server/http/errors.js';
import { PASSWORD_PROBLEMS } from '../../shared/plain-words.js';
import {
  APP_ENV, PASSWORD, signUp, signUpVerified, signIn, session, nextIp, fromIp, cookieHeader, logRows, mean, median,
  fixture, tenantOf, addPerson, linkToken, waitTagged, tagged, settle,
} from '../helpers/flows.js';

let t, su, clock;
before(async () => {
  clock = fakeClock(Date.now());
  t = await startApp({ env: APP_ENV, overrides: { clock } });
  su = await t.db.connect('postgres');
});
after(async () => { await t?.close(); });

const NEW_PASSWORD = 'green turtles nap under the old pier';
const BAD = 'this is not the right password at all';
const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const forgot = (email, ip = nextIp()) => t.request('POST', '/api/auth/forgot', { json: { email }, headers: fromIp(ip) });
const reset = (token, newPassword = NEW_PASSWORD) => t.request('POST', '/api/auth/reset', { json: { token, newPassword }, headers: fromIp(nextIp()) });
const sameBody = (a, b) => assert.deepEqual({ ...a.json, requestId: 'X' }, { ...b.json, requestId: 'X' });
const headerNames = (r) => Object.keys(r.headers).filter((h) => !['date', 'content-length'].includes(h)).sort();
const user = (email) => one('SELECT * FROM crm.users WHERE email_norm = $1', [email.toLowerCase()]);

test('auth.lockout_progression', async () => {
  const acct = await signUpVerified(t);
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  const wrong = () => signIn(t, acct.email, BAD);
  for (let i = 1; i <= 5; i++) {
    const r = await wrong();
    assert.equal(r.res.status, 401, `wrong password ${i}`);
    assert.equal(r.res.json.message, WRONG);
  }
  // After the 5th: waits of 1, 2, 4 … minutes, never more than 60. Even the right password waits.
  const waits = [1, 2, 4, 8, 16, 32, 60, 60];
  for (let k = 0; k < waits.length; k++) {
    const blocked = await signIn(t, acct.email, PASSWORD);
    assert.equal(blocked.res.status, 429, `wait ${k}`);
    assert.equal(blocked.res.json.message, MESSAGES.too_many);
    assert.equal(blocked.token, null, 'no session while waiting');
    const ra = Number(blocked.res.headers['retry-after']);
    assert.ok(Math.abs(ra - waits[k] * 60) <= 2, `Retry-After ${ra} s, expected ${waits[k] * 60} s`);
    clock.advance(waits[k] * 60_000 - 10_000);
    const still = await wrong();
    assert.equal(still.res.status, 429, '10 seconds before the end it still waits');
    assert.ok(Number(still.res.headers['retry-after']) <= 11);
    if (k === waits.length - 1) {
      // The person's own device (it signed in before) has its own counter: strangers' failures never lock it out.
      const own = await signIn(t, acct.email, PASSWORD, { device: acct.device });
      assert.equal(own.res.status, 200, own.res.text);
      assert.deepEqual(own.res.json, { next: 'done' });
      assert.equal((await user(acct.email)).failed_signins, 0, 'a sign-in clears the run of wrong passwords');
    }
    clock.advance(11_000);
    if (k < waits.length - 1) assert.equal((await wrong()).res.status, 401, 'after the wait: one more try');
  }
  const ok = await signIn(t, acct.email, PASSWORD);
  assert.equal(ok.res.status, 200);
  const rows = await logRows(su, tenantId);
  assert.equal(rows.filter((r) => r.event === 'authn.login_fail').length, 12);
  assert.ok(rows.filter((r) => r.event === 'authn.login_fail').every((r) => r.outcome === 'failure'));
  const locked = rows.filter((r) => r.event === 'authn.login_locked');
  assert.ok(locked.length >= 15 && locked.every((r) => r.outcome === 'denied' && r.detail.reason === 'waiting'));
});

test('auth.hard_cap', async () => {
  const owner = await signUpVerified(t);
  const { tenant_id: tenantId } = await tenantOf(su, owner.email);
  const sam = await addPerson(t, tenantId);
  await fixture(su, 'UPDATE crm.users SET failed_signins = 49 WHERE id = $1', [sam.userId]);
  const r = await signIn(t, sam.email, BAD);
  assert.equal(r.res.status, 429);
  assert.equal(r.res.json.message, STOPPED);
  const u = await user(sam.email);
  assert.equal(u.failed_signins, 50);
  assert.ok(u.password_signin_disabled_at, 'password sign-in is off in the database');
  // The right password no longer works, from anywhere.
  const right = await signIn(t, sam.email, sam.password);
  assert.equal(right.res.status, 429);
  assert.equal(right.res.json.message, STOPPED);
  assert.equal(right.token, null);
  // The person and the owner hear about it.
  const toSam = await waitTagged(t, sam.email, 'security_notice');
  assert.match(toSam.text, /turned off/i);
  const toOwner = await waitTagged(t, owner.email, 'owner_alert');
  assert.match(toOwner.text, /Sam Brown/);
  const rows = await logRows(su, tenantId);
  const cap = rows.find((x) => x.event === 'authn.login_locked' && x.detail?.reason === 'hard_cap');
  assert.ok(cap, 'logged');
  assert.equal(cap.outcome, 'alert');
  // A new password by email turns it back on.
  assert.equal((await forgot(sam.email)).status, 202);
  const token = linkToken(await waitTagged(t, sam.email, 'password_reset'));
  assert.equal((await reset(token)).status, 200);
  const back = await signIn(t, sam.email, NEW_PASSWORD);
  assert.equal(back.res.status, 200, back.res.text);
  assert.equal((await user(sam.email)).password_signin_disabled_at, null);
});

// Findings WEB-01 and WEB-03: tries sent at the same moment are counted as if they had come one at a time. Before the
// fix every try in a burst read the old counts, so 40 wrong passwords and the right one all got through, the hard cap
// was reached in seconds, and a known email answered a burst differently from an unknown one.
test('auth.lockout_concurrent_burst', async () => {
  const tally = (rs) => rs.reduce((m, r) => ({ ...m, [r.res.status]: (m[r.res.status] || 0) + 1 }), {});
  const burst = (n, email, password = BAD, opts = () => ({})) => Promise.all(Array.from({ length: n }, (_, i) => signIn(t, email, password, opts(i))));

  // 40 wrong passwords at once, each from its own address: the 5 tries before the first wait, no more.
  const acct = await signUpVerified(t);
  const first = await burst(40, acct.email);
  assert.deepEqual(tally(first), { 401: 5, 429: 35 });
  assert.ok(first.filter((r) => r.res.status === 429).every((r) => r.res.json.message === MESSAGES.too_many && Number(r.res.headers['retry-after']) > 0));
  assert.equal((await user(acct.email)).failed_signins, 5);
  const right = await signIn(t, acct.email, PASSWORD);
  assert.equal(right.res.status, 429, 'the right password waits too');
  assert.equal(right.token, null);
  // The person's own device has its own counter.
  assert.equal((await signIn(t, acct.email, PASSWORD, { device: acct.device })).res.status, 200);

  // A known and an unknown email answer the same burst the same way.
  const other = await signUpVerified(t);
  const ghost = `burst.${Date.now()}@nowhere.test`;
  const [known, unknown] = await Promise.all([burst(20, other.email), burst(20, ghost)]);
  assert.deepEqual(tally(known), { 401: 5, 429: 15 });
  assert.deepEqual(tally(unknown), tally(known));

  // The hard cap cannot be reached by a burst: 55 at once from strangers add 5 wrong passwords, not 55.
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  const sam = await addPerson(t, tenantId);
  await fixture(su, 'UPDATE crm.users SET failed_signins = 40 WHERE id = $1', [sam.userId]);
  assert.deepEqual(tally(await burst(55, sam.email)), { 401: 5, 429: 50 });
  const samRow = await user(sam.email);
  assert.equal(samRow.failed_signins, 45);
  assert.equal(samRow.password_signin_disabled_at, null, 'password sign-in is still on');

  // One address: 10 different emails an hour, and 30 failures in 15 minutes, however the tries are sent.
  const ip = nextIp();
  const stamp = Date.now();
  const spray = await Promise.all(Array.from({ length: 45 }, (_, i) => signIn(t, `spray.burst${i}.${stamp}@nowhere.test`, BAD, { ip })));
  assert.deepEqual(tally(spray), { 401: 10, 429: 35 });
  const ip2 = nextIp();
  const eight = Array.from({ length: 8 }, (_, i) => `rain.burst${i}.${stamp}@nowhere.test`);
  const flood = await Promise.all(Array.from({ length: 40 }, (_, i) => signIn(t, eight[i % 8], BAD, { ip: ip2 })));
  assert.deepEqual(tally(flood), { 401: 30, 429: 10 });
});

test('auth.ip_spray_limit', async () => {
  const ip = nextIp();
  const stamp = Date.now();
  const emails = Array.from({ length: 11 }, (_, i) => `spray${i}.${stamp}@nowhere.test`);
  for (let i = 0; i < 10; i++) assert.equal((await signIn(t, emails[i], BAD, { ip })).res.status, 401, emails[i]);
  const eleventh = await signIn(t, emails[10], BAD, { ip });
  assert.equal(eleventh.res.status, 429, 'an 11th email from one address within the hour');
  assert.equal((await signIn(t, emails[10], BAD)).res.status, 401, 'the same email from another address is not refused');
  // The ten it already tried may go on, up to 30 failures in 15 minutes.
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 10; i++) assert.equal((await signIn(t, emails[i], BAD, { ip })).res.status, 401, `${emails[i]} round ${round}`);
  }
  const over = await signIn(t, emails[0], BAD, { ip });
  assert.equal(over.res.status, 429, 'the 31st failure within 15 minutes');
  assert.ok(Number(over.res.headers['retry-after']) > 0);
  clock.advance(15 * 60_000);
  assert.equal((await signIn(t, emails[0], BAD, { ip })).res.status, 401, 'a new 15-minute window');
});

test('auth.unknown_email_same_behaviour', async () => {
  const real = await signUpVerified(t);
  const unknown = `nobody.${Date.now()}@nowhere.test`;
  const plBefore = Number((await one("SELECT count(*) AS n FROM crm.platform_log WHERE event = 'signin.unknown_email'")).n);
  for (let i = 1; i <= 6; i++) {
    const a = await signIn(t, real.email, BAD);
    const b = await signIn(t, unknown, BAD);
    assert.equal(b.res.status, a.res.status, `try ${i}`);
    assert.equal(a.res.status, i <= 5 ? 401 : 429);
    sameBody(a.res, b.res);
    assert.deepEqual(headerNames(b.res), headerNames(a.res));
    if (i === 6) assert.equal(b.res.headers['retry-after'], a.res.headers['retry-after'], 'the same wait');
    assert.equal(a.token, null);
    assert.equal(b.token, null);
  }
  // Unknown emails are noted in the platform log as a keyed hash, never as the address.
  const pl = (await su.query("SELECT detail FROM crm.platform_log WHERE event = 'signin.unknown_email'")).rows;
  assert.equal(pl.length - plBefore, 5);
  assert.ok(pl.every((r) => !JSON.stringify(r.detail).includes('nobody')));
});

test('auth.same_error_and_timing', async () => {
  const accounts = [];
  for (let i = 0; i < 5; i++) {
    const s = await signUp(t);
    assert.equal(s.res.status, 202);
    accounts.push(s.body.email);
  }
  const times = { known: [], unknown: [] };
  let lastKnown, lastUnknown;
  for (let i = 0; i < 10; i++) {
    for (const kind of i % 2 ? ['known', 'unknown'] : ['unknown', 'known']) {
      const email = kind === 'known' ? accounts[i % 5] : `ghost${i}.${Date.now()}@nowhere.test`;
      const started = performance.now();
      const r = await signIn(t, email, BAD);
      times[kind].push(performance.now() - started);
      assert.equal(r.res.status, 401, r.res.text);
      assert.equal(r.res.json.message, WRONG);
      if (kind === 'known') lastKnown = r; else lastUnknown = r;
    }
  }
  sameBody(lastKnown.res, lastUnknown.res);
  assert.deepEqual(headerNames(lastKnown.res), headerNames(lastUnknown.res));
  const fmt = (xs) => `mean ${mean(xs).toFixed(0)} ms, median ${median(xs).toFixed(0)} ms`;
  assert.ok(Math.abs(mean(times.known) - mean(times.unknown)) < 50 && Math.abs(median(times.known) - median(times.unknown)) < 50,
    `wrong password ${fmt(times.known)}; unknown email ${fmt(times.unknown)}`);
});

test('auth.rate_store_down_fails_closed', async () => {
  const acct = await signUpVerified(t);
  await su.query('ALTER TABLE crm.rate_counters RENAME TO rate_counters_down');
  try {
    const checks = [
      ['sign-in', await t.request('POST', '/api/auth/sign-in', { json: { email: acct.email, password: PASSWORD }, headers: fromIp(nextIp()) })],
      ['sign-up', await t.request('POST', '/api/signup', { json: { businessName: 'X', ownerName: 'Y', email: 'z@ocean.test', password: PASSWORD, country: 'JM', currency: 'JMD', timeZone: 'America/Jamaica', acceptTerms: true }, headers: fromIp(nextIp()) })],
      ['forgot', await forgot(acct.email)],
      ['signed in', await t.request('GET', '/api/session', { cookie: cookieHeader(acct.token), headers: fromIp(nextIp()) })],
    ];
    for (const [name, r] of checks) {
      assert.equal(r.status, 503, `${name}: ${r.status} ${r.text}`);
      assert.equal(r.json.error, 'unavailable', name);
      assert.equal(r.headers['retry-after'], '60', name);
      assert.equal([].concat(r.headers['set-cookie'] || []).length, 0, `${name}: no cookie`);
    }
  } finally {
    await su.query('ALTER TABLE crm.rate_counters_down RENAME TO rate_counters');
  }
  assert.equal((await signIn(t, acct.email, PASSWORD)).res.status, 200, 'works again once the store is back');
});

test('auth.reset_same_reply', async () => {
  const accounts = [];
  for (let i = 0; i < 3; i++) {
    const s = await signUp(t);
    assert.equal(s.res.status, 202);
    accounts.push(s.body.email);
  }
  const unknown = Array.from({ length: 3 }, (_, i) => `lost${i}.${Date.now()}@nowhere.test`);
  const times = { real: [], unknown: [] };
  for (let i = 0; i < 9; i++) {
    for (const kind of i % 2 ? ['real', 'unknown'] : ['unknown', 'real']) {
      const email = kind === 'real' ? accounts[i % 3] : unknown[i % 3];
      const started = performance.now();
      const r = await forgot(email);
      times[kind].push(performance.now() - started);
      assert.equal(r.status, 202, r.text);
      assert.deepEqual(r.json, { ok: true });
      assert.equal([].concat(r.headers['set-cookie'] || []).length, 0);
    }
  }
  const fmt = (xs) => `mean ${mean(xs).toFixed(0)} ms, median ${median(xs).toFixed(0)} ms`;
  assert.ok(Math.abs(mean(times.real) - mean(times.unknown)) < 50 && Math.abs(median(times.real) - median(times.unknown)) < 50,
    `account ${fmt(times.real)}; no account ${fmt(times.unknown)}`);
  // The 4th request in an hour is refused the same way for both.
  const a = await forgot(accounts[0]);
  const b = await forgot(unknown[0]);
  assert.equal(a.status, 429);
  assert.equal(b.status, 429);
  sameBody(a, b);
  // Only real accounts get the email and the log row.
  for (const e of accounts) {
    await waitTagged(t, e, 'password_reset', { after: 2 });
    const { tenant_id: tenantId } = await tenantOf(su, e);
    assert.equal((await logRows(su, tenantId)).filter((r) => r.event === 'authn.password_reset_requested').length, 3);
  }
  await settle(500);
  for (const e of unknown) assert.equal((await tagged(t, e, 'password_reset')).length, 0);
});

test('auth.reset_single_use_and_expiry', async () => {
  const acct = await signUpVerified(t);
  const { user_id: userId } = await tenantOf(su, acct.email);
  assert.equal((await forgot(acct.email)).status, 202);
  const mail = await waitTagged(t, acct.email, 'password_reset');
  assert.match(mail.text, /30 minutes/);
  const token = linkToken(mail);
  // The new password must pass the rules (the link still works afterwards).
  const weak = await reset(token, 'short one');
  assert.equal(weak.status, 400);
  assert.ok(weak.json.fields.newPassword);
  const r = await reset(token);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  const again = await reset(token, 'another long password for the shop');
  assert.equal(again.status, 400, 'the link works once');
  assert.equal(again.json.message, BAD_LINK);
  assert.equal((await signIn(t, acct.email, PASSWORD)).res.status, 401, 'the old password is gone');
  assert.equal((await signIn(t, acct.email, NEW_PASSWORD)).res.status, 200);
  // A link older than 30 minutes is refused.
  assert.equal((await forgot(acct.email)).status, 202);
  const old = linkToken(await waitTagged(t, acct.email, 'password_reset', { after: 1 }));
  await fixture(su, "UPDATE crm.password_reset_tokens SET expires_at = now() - interval '1 second' WHERE user_id = $1", [userId]);
  const late = await reset(old, 'yet another long password for the shop');
  assert.equal(late.status, 400);
  assert.equal(late.json.message, BAD_LINK);
  // A changed link is refused and does not use up the real one.
  assert.equal((await forgot(acct.email)).status, 202);
  const fresh = linkToken(await waitTagged(t, acct.email, 'password_reset', { after: 2 }));
  const flipped = fresh.slice(0, -2) + (fresh.at(-2) === 'A' ? 'B' : 'A') + fresh.at(-1);
  assert.equal((await reset(flipped, 'one more long password for the shop')).status, 400);
  assert.equal((await reset('x'.repeat(86), 'one more long password for the shop')).status, 400);
  assert.equal((await reset(fresh, 'one more long password for the shop')).status, 200);
});

// Finding WEB-05: a new password chosen through the emailed link follows the same rules as everywhere else, including
// "not your name or your business's name"; a refused one leaves the link working. And a reset ends the waits that
// strangers' wrong passwords started, so the new password works at once.
test('auth.reset_refuses_names', async () => {
  const acct = await signUpVerified(t, { businessName: 'Sunrise Patisserie', ownerName: 'Lena Brook' });
  for (let i = 0; i < 5; i++) assert.equal((await signIn(t, acct.email, BAD)).res.status, 401);
  assert.equal((await signIn(t, acct.email, PASSWORD)).res.status, 429, 'strangers wait now');
  assert.equal((await forgot(acct.email)).status, 202);
  const token = linkToken(await waitTagged(t, acct.email, 'password_reset'));
  for (const pw of ['Sunrise Patisserie 2026 rocks!!', 'my patisserie opens at seven sharp', 'lena brook bakes bread at dawn']) {
    const r = await reset(token, pw);
    assert.equal(r.status, 400, pw);
    assert.equal(r.json.fields.newPassword, PASSWORD_PROBLEMS.contains_name, pw);
  }
  assert.equal((await signIn(t, acct.email, 'lena brook bakes bread at dawn')).res.status, 429, 'nothing was changed');
  const ok = await reset(token);
  assert.equal(ok.status, 200, ok.text);
  const back = await signIn(t, acct.email, NEW_PASSWORD);
  assert.equal(back.res.status, 200, back.res.text);
});

test('auth.reset_ends_all_access', async () => {
  const acct = await signUpVerified(t);
  const { tenant_id: tenantId, user_id: userId } = await tenantOf(su, acct.email);
  const elsewhere = await signIn(t, acct.email, PASSWORD);
  assert.equal(elsewhere.res.status, 200);
  assert.equal((await session(t, acct.token)).status, 200);
  assert.equal((await session(t, elsewhere.token)).status, 200);
  assert.equal((await forgot(acct.email)).status, 202);
  const token = linkToken(await waitTagged(t, acct.email, 'password_reset'));
  assert.equal((await reset(token)).status, 200);
  assert.equal((await session(t, acct.token)).status, 401, 'this browser is signed out');
  assert.equal((await session(t, elsewhere.token)).status, 401, 'the other browser is signed out');
  for (const table of ['sessions', 'trusted_devices', 'email_codes', 'step_up_grants']) {
    assert.equal(Number((await one(`SELECT count(*) AS n FROM crm.${table} WHERE user_id = $1`, [userId])).n), 0, table);
  }
  assert.equal(Number((await one('SELECT count(*) AS n FROM crm.password_reset_tokens WHERE user_id = $1 AND used_at IS NULL', [userId])).n), 0);
  // The new-device notice for the second sign-in is a security notice too, and the mail sender may deliver the two in
  // either order: wait for the one about the password.
  let notice = null;
  for (const until = Date.now() + 8000; !notice && Date.now() < until; await settle(50)) {
    notice = (await tagged(t, acct.email, 'security_notice')).find((m) => /password/i.test(m.subject)) || null;
  }
  assert.ok(notice, 'the security notice about the new password');
  assert.match(notice.subject, /password/i);
  assert.ok((await logRows(su, tenantId)).some((r) => r.event === 'authn.password_reset' && r.outcome === 'success'));
  assert.equal((await signIn(t, acct.email, NEW_PASSWORD)).res.status, 200);
});

test('auth.email_change_notifies_old', async () => {
  const acct = await signUpVerified(t);
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  const newEmail = `ann.new.${Date.now()}@harbour.test`;
  const r = await t.request('POST', '/api/me/email', { json: { newEmail }, cookie: cookieHeader(acct.token), csrf: acct.csrf, headers: fromIp(nextIp()) });
  assert.equal(r.status, 202, r.text);
  assert.match(r.json.sentTo, /^a•••@harbour\.test$/);
  // The old address hears about it at once, with the new address masked.
  const notice = await waitTagged(t, acct.email, 'security_notice');
  assert.match(notice.text, /a•••@harbour\.test/);
  assert.ok(!notice.text.includes(newEmail), 'the new address is masked');
  const link = await waitTagged(t, newEmail, 'security_notice');
  const token = linkToken(link);
  assert.match(link.text, /\/email-change#t=/);
  // Confirming switches the address and signs the person out everywhere.
  const c = await t.request('POST', '/api/auth/email-change/confirm', { json: { token }, headers: fromIp(nextIp()) });
  assert.equal(c.status, 200, c.text);
  assert.equal((await session(t, acct.token)).status, 401);
  assert.equal((await signIn(t, acct.email, PASSWORD)).res.status, 401, 'the old address no longer signs in');
  assert.equal((await signIn(t, newEmail, PASSWORD)).res.status, 200);
  const again = await t.request('POST', '/api/auth/email-change/confirm', { json: { token }, headers: fromIp(nextIp()) });
  assert.equal(again.status, 400, 'the link works once');
  const events = (await logRows(su, tenantId)).map((x) => x.event);
  assert.ok(events.includes('authn.email_change_requested') && events.includes('authn.email_changed'));
  // Without a fresh code the change is refused.
  const other = await signUpVerified(t);
  await fixture(su, "UPDATE crm.sessions SET settings_fresh_until = now() - interval '1 second' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [other.token]);
  const stale = await t.request('POST', '/api/me/email', { json: { newEmail: `x.${Date.now()}@harbour.test` }, cookie: cookieHeader(other.token), csrf: other.csrf, headers: fromIp(nextIp()) });
  assert.equal(stale.status, 403);
  assert.equal(stale.json.error, 'step_up_required');
});

test('auth.new_device_email', async () => {
  const acct = await signUpVerified(t);
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  // The device that signed up is known: no notice.
  const same = await signIn(t, acct.email, PASSWORD, { device: acct.device });
  assert.equal(same.res.status, 200);
  await settle();
  assert.equal((await tagged(t, acct.email, 'security_notice')).length, 0);
  // A new device: the notice, and a device cookie of its own.
  const fresh = await signIn(t, acct.email, PASSWORD);
  assert.equal(fresh.res.status, 200);
  assert.ok(fresh.device && fresh.device !== acct.device);
  const notice = await waitTagged(t, acct.email, 'security_notice');
  assert.match(notice.subject, /^New sign-in to your Ocean Grill account$/);
  assert.ok((await logRows(su, tenantId)).some((r) => r.event === 'authn.new_device'));
  // That device again: no second notice.
  assert.equal((await signIn(t, acct.email, PASSWORD, { device: fresh.device })).res.status, 200);
  await settle();
  assert.equal((await tagged(t, acct.email, 'security_notice')).length, 1);
});
