// The security log, as the routes write it (PHASE-1-BRIEF.md §5, §9.2 log.writes_signup_signin_and_settings; API.md
// §8). Every event of the routes built so far (sign-up, sign-in, sessions, forgot and reset, email and password
// change) plus the events the pipeline writes (idle and 12-hour ends, paused, CSRF refusals, access refusals) is
// written once its action happens, with the right outcome, and no row holds a password, code, token or email address.
// Build step 5 added the code-for-settings and branding events, and authz.denied from a full session; build step 7
// the business settings change and the ends of your own other sessions (My account). Every phase-1 route is built now,
// so every event of PHASE-1-BRIEF.md §5 is checked.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { ROUTES } from '../../server/http/routes.js';
import { HANDLERS } from '../../server/http/handlers.js';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createAnchorJob } from '../../server/audit/anchor.js';
import { verifyAllChains } from '../../server/audit/verify.js';
import { systemClock } from '../../server/ports/clock.js';
import {
  APP_ENV, PASSWORD, signUp, verify, codeFor, countTo, signIn, session, nextIp, fromIp, cookieHeader, sessionCookieOf,
  fixture, tenantOf, addPerson, linkToken, waitTagged, signUpVerified, tagged,
} from '../helpers/flows.js';
import { codeFrom } from '../helpers/outbox.js';
import { writePng, pattern } from '../helpers/png.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await t?.close(); });

const NEW_PASSWORD = 'green turtles nap under the old pier';
const OTHER_PASSWORD = 'seven pelicans fish by the harbour wall';
const post = (path, json, { token, csrf } = {}) => t.request('POST', path, { json, cookie: token ? cookieHeader(token) : undefined, csrf, headers: fromIp(nextIp()) });

test('log.writes_signup_signin_and_settings', async () => {
  const secrets = [PASSWORD, NEW_PASSWORD, OTHER_PASSWORD];
  const email = `log.${Date.now()}@ocean.test`;
  const newEmail = `log.new.${Date.now()}@harbour.test`;

  // Sign-up, a wrong code, a new code, the right code.
  const s = await signUp(t, { email });
  assert.equal(s.res.status, 202);
  const first = await codeFor(t, email);
  secrets.push(s.token, s.csrf, first);
  const { tenant_id: tenantId } = await tenantOf(su, email);
  assert.equal((await verify(t, s.token, s.csrf, first === '123456' ? '654321' : '123456')).status, 400);
  // A restricted session asking for a full-session route is refused. Before full sign-in the log takes only authn.*
  // rows, so this refusal leaves none (checked below).
  const refused = await post('/api/me/password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, s);
  assert.equal(refused.status, 403);
  assert.equal(refused.json.error, 'email_confirm_required');
  const n = await countTo(t, email);
  assert.equal((await post('/api/signup/resend-code', {}, s)).status, 202);
  const code = await codeFor(t, email, n);
  secrets.push(code);
  const v = await verify(t, s.token, s.csrf, code);
  assert.equal(v.status, 200);
  const token = sessionCookieOf(v);
  const device = sessionCookieOf(v, '__Host-crm_dev');
  const me = await session(t, token);
  secrets.push(token, device, me.json.csrfToken);

  // A state change without the CSRF value: refused and logged.
  assert.equal((await post('/api/auth/sign-out', {}, { token })).status, 403);

  // Sign-in: wrong passwords, a wait, then a new device; sign-out.
  for (let i = 0; i < 5; i++) assert.equal((await signIn(t, email, 'not the password for this one')).res.status, 401);
  assert.equal((await signIn(t, email, PASSWORD)).res.status, 429);
  const mine = await signIn(t, email, PASSWORD, { device });
  assert.equal(mine.res.status, 200);
  const fresh = await signIn(t, email, PASSWORD);
  assert.equal(fresh.res.status, 200);
  secrets.push(mine.token, fresh.token, fresh.device);
  const freshCsrf = (await session(t, fresh.token)).json.csrfToken;
  assert.equal((await post('/api/auth/sign-out', {}, { token: fresh.token, csrf: freshCsrf })).status, 204);

  // Idle and 12-hour ends.
  await fixture(su, "UPDATE crm.sessions SET last_activity_at = now() - interval '31 minutes' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [mine.token]);
  assert.equal((await session(t, mine.token)).status, 401);
  const again = await signIn(t, email, PASSWORD, { device });
  secrets.push(again.token);
  await fixture(su, "UPDATE crm.sessions SET absolute_expires_at = now() - interval '1 second' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [again.token]);
  assert.equal((await session(t, again.token)).status, 401);

  // Password change inside the code's 10-minute window (a new token), then an email change.
  const changed = await post('/api/me/password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }, { token, csrf: me.json.csrfToken });
  assert.equal(changed.status, 200, changed.text);
  const token2 = sessionCookieOf(changed);
  const csrf2 = (await session(t, token2)).json.csrfToken;
  secrets.push(token2, csrf2);
  assert.equal((await post('/api/me/email', { newEmail }, { token: token2, csrf: csrf2 })).status, 202);
  const changeToken = linkToken(await waitTagged(t, newEmail, 'security_notice'));
  secrets.push(changeToken);
  assert.equal((await post('/api/auth/email-change/confirm', { token: changeToken })).status, 200);

  // Forgot and reset (at the new address).
  assert.equal((await post('/api/auth/forgot', { email: newEmail })).status, 202);
  const resetToken = linkToken(await waitTagged(t, newEmail, 'password_reset'));
  secrets.push(resetToken);
  assert.equal((await post('/api/auth/reset', { token: resetToken, newPassword: OTHER_PASSWORD })).status, 200);

  // A paused person's session ends at its next request.
  const sam = await addPerson(t, tenantId, { password: 'sam keeps the boat keys by the door' });
  secrets.push(sam.password);
  const samIn = await signIn(t, sam.email, sam.password);
  assert.equal(samIn.res.status, 200);
  secrets.push(samIn.token);
  await fixture(su, "UPDATE crm.memberships SET status = 'paused', paused_at = now(), paused_reason = 'owner' WHERE user_id = $1", [sam.userId]);
  assert.equal((await session(t, samIn.token)).status, 423);

  // Branding (build step 5): a 6-digit code for settings (one wrong try, then the right one), then a colour, a logo,
  // its removal and a new sign-in link. Five wrong codes end a session. Someone without the "business" permission
  // is refused, and that refusal is logged (authz.denied, from a full session).
  const owner = await signIn(t, newEmail, OTHER_PASSWORD, { device });
  assert.equal(owner.res.status, 200);
  const ownerCsrf = (await session(t, owner.token)).json.csrfToken;
  secrets.push(owner.token, ownerCsrf);
  const as = { token: owner.token, csrf: ownerCsrf };
  const put = (json, who = as) => t.request('PUT', '/api/brand', { json, cookie: cookieHeader(who.token), csrf: who.csrf, headers: fromIp(nextIp()) });
  await fixture(su, "UPDATE crm.sessions SET settings_fresh_until = now() - interval '1 minute' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [owner.token]);
  const needCode = await put({ accentColor: '#b45309' });
  assert.equal(needCode.status, 403);
  assert.equal(needCode.json.error, 'step_up_required');
  const codesBefore = (await tagged(t, newEmail, 'email_code')).length;
  assert.equal((await post('/api/auth/step-up/send-code', { purpose: 'settings' }, as)).status, 202);
  const upCode = codeFrom(await waitTagged(t, newEmail, 'email_code', { after: codesBefore }));
  secrets.push(upCode);
  assert.equal((await post('/api/auth/step-up', { purpose: 'settings', code: upCode === '123456' ? '654321' : '123456' }, as)).status, 400);
  assert.equal((await post('/api/auth/step-up', { purpose: 'settings', code: upCode }, as)).status, 200);
  assert.equal((await put({ accentColor: '#b45309' })).status, 200);
  const logo = await t.request('POST', '/api/brand/logo', {
    body: writePng(pattern(64, 32), 64, 32), cookie: cookieHeader(owner.token), csrf: ownerCsrf,
    headers: { 'Content-Type': 'image/png', 'X-CRM-Original-Type': 'image/png', 'X-CRM-Original-Bytes': '5000', ...fromIp(nextIp()) },
  });
  assert.equal(logo.status, 200, logo.text);
  assert.equal((await t.request('DELETE', '/api/brand/logo', { cookie: cookieHeader(owner.token), csrf: ownerCsrf, headers: fromIp(nextIp()) })).status, 200);
  assert.equal((await post('/api/brand/signin-link/rotate', {}, as)).status, 200);
  // Business settings (build step 7): a new time zone and currency, inside the same 10-minute window.
  const placed = await t.request('PUT', '/api/settings/business', {
    json: { timeZone: 'America/Toronto', currency: 'CAD' }, cookie: cookieHeader(owner.token), csrf: ownerCsrf, headers: fromIp(nextIp()),
  });
  assert.equal(placed.status, 200, placed.text);

  const second = await signIn(t, newEmail, OTHER_PASSWORD, { device });
  const secondCsrf = (await session(t, second.token)).json.csrfToken;
  secrets.push(second.token, secondCsrf);
  const before5 = (await tagged(t, newEmail, 'email_code')).length;
  assert.equal((await post('/api/auth/step-up/send-code', { purpose: 'settings' }, { token: second.token, csrf: secondCsrf })).status, 202);
  const lockCode = codeFrom(await waitTagged(t, newEmail, 'email_code', { after: before5 }));
  secrets.push(lockCode);
  const wrong = lockCode === '111111' ? '222222' : '111111';
  let last;
  for (let i = 0; i < 5; i++) last = await post('/api/auth/step-up', { purpose: 'settings', code: wrong }, { token: second.token, csrf: secondCsrf });
  assert.equal(last.status, 401);
  assert.equal(last.json.error, 'signed_out');
  assert.equal((await session(t, second.token)).status, 401, 'five wrong codes end that session');

  // My account (build step 7): sign out one other device, then all the others.
  const tablet = await signIn(t, newEmail, OTHER_PASSWORD, { device });
  const laptop = await signIn(t, newEmail, OTHER_PASSWORD, { device });
  secrets.push(tablet.token, laptop.token);
  const mineNow = await t.request('GET', '/api/me/sessions', { cookie: cookieHeader(owner.token), headers: fromIp(nextIp()) });
  assert.equal(mineNow.status, 200);
  const others = mineNow.json.items.filter((i) => !i.current);
  assert.equal(others.length, 2);
  const endOne = await t.request('DELETE', `/api/me/sessions/${others[0].id}`, { json: {}, cookie: cookieHeader(owner.token), csrf: ownerCsrf, headers: fromIp(nextIp()) });
  assert.equal(endOne.status, 204, endOne.text);
  const endRest = await t.request('DELETE', '/api/me/sessions', { json: {}, cookie: cookieHeader(owner.token), csrf: ownerCsrf, headers: fromIp(nextIp()) });
  assert.equal(endRest.status, 204, endRest.text);
  assert.equal((await session(t, tablet.token)).status, 401);
  assert.equal((await session(t, laptop.token)).status, 401);
  assert.equal((await session(t, owner.token)).status, 200, 'this device stays signed in');

  const rep = await addPerson(t, tenantId, { fullName: 'Rae Hill', level: 'sales_rep', password: 'rae sells kites on the windy beach' });
  secrets.push(rep.password);
  const repIn = await signIn(t, rep.email, rep.password);
  const repCsrf = (await session(t, repIn.token)).json.csrfToken;
  secrets.push(repIn.token, repCsrf);
  const denied = await put({ accentColor: '#15803d' }, { token: repIn.token, csrf: repCsrf });
  assert.equal(denied.status, 403);
  assert.equal(denied.json.error, 'not_allowed');

  // What the log holds.
  const { rows } = await su.query(`SELECT event, outcome, actor_user_id, actor_level, actor_label, target_type, target_id, target_label,
      host(ip) AS ip, user_agent, session_ref, request_id, detail FROM crm_log.security_log WHERE tenant_id = $1 ORDER BY seq`, [tenantId]);
  const outcomes = new Map();
  for (const r of rows) outcomes.set(r.event, [...(outcomes.get(r.event) || []), r.outcome]);

  // Every event the built routes declare, and the pipeline's own.
  const built = ROUTES.filter((r) => typeof HANDLERS[r.handler] === 'function');
  const declared = new Set(built.flatMap((r) => r.audit));
  for (const e of ['authn.timeout', 'authn.session_ended', 'csrf.rejected', 'authz.denied']) declared.add(e);
  for (const e of declared) assert.ok(outcomes.has(e), `${e} was written`);

  const expected = {
    'tenant.created': ['success'], 'authn.signup': ['success'], 'authn.email_code_sent': ['success'],
    'authn.email_code_fail': ['failure'], 'authn.email_verified': ['success'],
    'csrf.rejected': ['denied'], 'authn.login_fail': ['failure'], 'authn.login_locked': ['denied'],
    'authn.login_success': ['success'], 'authn.new_device': ['success'], 'authn.logout': ['success'],
    'authn.timeout': ['success'], 'authn.password_changed': ['success'], 'authn.email_change_requested': ['success'],
    'authn.email_changed': ['success'], 'authn.password_reset_requested': ['success'], 'authn.password_reset': ['success'],
    'authn.session_ended': ['success'],
    'authn.step_up_fail': ['failure'], 'authn.step_up_success': ['success'], 'authn.step_up_locked': ['denied'],
    'settings.brand_changed': ['success'], 'settings.signin_link_rotated': ['success'], 'authz.denied': ['denied'],
    'settings.business_changed': ['success'], 'session.ended_by_self': ['success'],
  };
  for (const [e, want] of Object.entries(expected)) {
    assert.deepEqual([...new Set(outcomes.get(e))], want, `${e}: outcome`);
  }
  assert.equal(outcomes.get('authn.login_fail').length, 5);
  // The only refusal by permission is the sales rep's: nothing from the restricted session but authn.* rows.
  assert.deepEqual(rows.filter((r) => r.event === 'authz.denied').map((r) => [r.actor_user_id, r.actor_level]), [[rep.userId, 'sales_rep']]);
  assert.equal(outcomes.get('authn.email_code_sent').length, 4, 'two for sign-up, two for settings');
  assert.equal(outcomes.get('authn.step_up_fail').length, 5, 'one wrong try, then four before the fifth ends the session');
  assert.deepEqual(rows.filter((r) => r.event === 'settings.brand_changed').map((r) => r.detail.change), ['brand', 'logo', 'logo_removed']);
  assert.deepEqual(rows.filter((r) => r.event === 'authn.timeout').map((r) => r.detail.reason).sort(), ['expired', 'timed_out']);
  assert.deepEqual(rows.filter((r) => r.event === 'settings.business_changed').map((r) => r.detail), [{
    timeZone: { from: 'America/Jamaica', to: 'America/Toronto' }, currency: { from: 'JMD', to: 'CAD' },
  }]);
  assert.deepEqual(rows.filter((r) => r.event === 'session.ended_by_self').map((r) => [r.detail.which, r.detail.sessions]),
    [['one', undefined], ['all_others', 1]]);

  // Nothing secret: no password, code, cookie, CSRF value or link token, and no email address.
  const text = JSON.stringify(rows);
  for (const x of secrets) assert.ok(!text.includes(x), `the log holds a secret (${String(x).slice(0, 4)}…)`);
  for (const x of [email, newEmail, sam.email, email.split('@')[0], newEmail.split('@')[0]]) assert.ok(!text.toLowerCase().includes(x.toLowerCase()), 'no email address');
  assert.ok(rows.every((r) => r.session_ref === null || /^[0-9a-f]{16}$/.test(r.session_ref)));
});

// tools/verify-log.mjs (PHASE-1-BRIEF.md §7.9): every chain checked against its latest outside anchor; a changed row
// is found, and the tool says so with exit code 1 and ids only.
test('log.verify_tool_checks_every_chain', async () => {
  const acct = await signUpVerified(t, { businessName: 'Lucea Fish Fry' });
  const { tenant_id: tenantId } = await tenantOf(su, acct.email);
  const { deps } = t.app;
  await createAnchorJob({ pool: deps.pools.jobs, anchors: deps.anchors, clock: systemClock }).run();
  const runTool = () => spawnSync(process.execPath, [fileURLToPath(new URL('../../tools/verify-log.mjs', import.meta.url))], { env: { ...t.env }, encoding: 'utf8', timeout: 30_000 });

  let all = await verifyAllChains(deps);
  let mine = all.find((r) => r.tenantId === tenantId);
  assert.equal(mine.status, 'intact');
  assert.equal(mine.anchorSeq, mine.head, 'anchored at its head');
  assert.ok(all.every((r) => r.status === 'intact'), JSON.stringify(all));
  // New rows after the anchor are fine.
  assert.equal((await signIn(t, acct.email, PASSWORD)).res.status, 200);
  mine = (await verifyAllChains(deps)).find((r) => r.tenantId === tenantId);
  assert.equal(mine.status, 'intact');
  assert.ok(mine.head > mine.anchorSeq);
  let out = runTool();
  assert.equal(out.status, 0, out.stderr + out.stdout);
  assert.match(out.stdout, new RegExp(`${tenantId}  intact`));

  // A row changed behind the database's back (triggers off, as only a superuser can): the chain is broken there.
  await fixture(su, "UPDATE crm_log.security_log SET outcome = 'failure' WHERE tenant_id = $1 AND seq = 2", [tenantId]);
  all = await verifyAllChains(deps);
  mine = all.find((r) => r.tenantId === tenantId);
  assert.deepEqual([mine.status, Number(mine.seq)], ['broken', 2]);
  assert.ok(all.filter((r) => r.tenantId !== tenantId).every((r) => r.status === 'intact'), 'the other businesses are untouched');
  out = runTool();
  assert.equal(out.status, 1, out.stderr + out.stdout);
  assert.match(out.stdout, new RegExp(`${tenantId}  broken  head \\d+  anchor \\d+  first problem at 2`));
  assert.match(out.stdout, /1 not intact/);
  assert.ok(!out.stdout.includes('@') && !out.stdout.includes('Lucea'), 'ids only, no log content');
});
