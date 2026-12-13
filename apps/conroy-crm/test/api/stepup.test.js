// stepup.* (PHASE-1-BRIEF.md §5.2, §7.4, §9.2; API.md §0; UI.md §3.7): settings changes and downloads need the
// emailed 6-digit code. A code (and only a code) opens a 10-minute settings window for that session; a download code
// gives one grant for one route and one set of filters, for 2 minutes. A sign-in never opens the window, and a
// password is never accepted in place of the code. The database refuses the change too when the app forgets to ask.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { ROUTES } from '../../server/http/routes.js';
import { HANDLERS } from '../../server/http/handlers.js';
import { reply } from '../../server/http/server.js';
import { s } from '../../shared/validate.js';
import {
  APP_ENV, PASSWORD, signUpVerified, signIn, session, csrfOf, send, stepUpCode, endSettingsWindow, fixture, tenantOf,
  tagged, logRows,
} from '../helpers/flows.js';
import { uploadLogo } from '../helpers/brand.js';
import { writePng, pattern } from '../helpers/png.js';

// A download route for this test only (phase 2 adds the real ones): declared like any route, with stepUp 'download'.
const download = (name, path) => ({
  name, kind: 'api', method: 'POST', path, auth: 'session', perm: null, stepUp: 'download',
  body: { type: 'json', cap: 8 * 1024 }, query: null,
  input: s.obj({ grantId: s.str(1, 64), filters: { type: 'object', additionalProperties: true } }, ['grantId']),
  output: null, rate: ['session_global'], audit: [], handler: 'test.download',
});
const TEST_ROUTES = [...ROUTES, download('test.download_csv', '/api/downloads/test.csv'), download('test.download_other', '/api/downloads/other.csv')];
const TEST_HANDLERS = { ...HANDLERS, 'test.download': (rq) => reply.json(200, { ok: true, grant: rq.grantId }) };

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV, overrides: { routes: TEST_ROUTES, handlers: TEST_HANDLERS } });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const dbNow = async () => (await su.query('SELECT now() AS n')).rows[0].n.getTime();
const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const signedIn = async (acct) => {
  const r = await signIn(t, acct.email, PASSWORD);
  assert.equal(r.res.status, 200, r.res.text);
  return { token: r.token, csrf: await csrfOf(t, r.token), email: acct.email };
};

// A valid request for each route that needs the code (the input is checked before the session, so it must pass).
const SAMPLES = {
  'brand.update': ['PUT', '/api/brand', { accentColor: '#1d4ed8' }],
  'brand.logo_remove': ['DELETE', '/api/brand/logo', {}],
  'brand.rotate_link': ['POST', '/api/brand/signin-link/rotate', {}],
  'settings.business_put': ['PUT', '/api/settings/business', { timeZone: 'America/Toronto' }],
  'me.password': ['POST', '/api/me/password', { currentPassword: PASSWORD, newPassword: 'green turtles nap under the old pier' }],
  'me.email': ['POST', '/api/me/email', { newEmail: `moved.${Date.now()}@harbour.test` }],
};
const logoPng = () => writePng(pattern(64, 32), 64, 32);
async function attempt(who, name) {
  if (name === 'brand.logo_upload') return uploadLogo(t, who, logoPng());
  const [method, path, json] = SAMPLES[name];
  return send(t, who, method, path, json);
}

test('stepup.required_routes', async () => {
  const owner = await signUpVerified(t, { businessName: 'Cedar Bakery' });
  const tenantId = (await tenantOf(su, owner.email)).tenant_id;
  await endSettingsWindow(su, owner.token);
  const before = await one('SELECT name, accent_color, signin_link, time_zone, brand_version FROM crm.tenants WHERE id = $1', [tenantId]);

  const needing = ROUTES.filter((r) => r.stepUp === 'settings');
  assert.ok(needing.length >= 7);
  for (const r of needing) {
    assert.ok(r.name === 'brand.logo_upload' || SAMPLES[r.name], `a sample request for ${r.name}`);
    const res = await attempt(owner, r.name);
    assert.equal(res.status, 403, `${r.name}: ${res.status} ${res.text}`);
    assert.equal(res.json.error, 'step_up_required', r.name);
  }
  // Every route that needs a download grant refuses without one, with a made-up one, and with someone else's id.
  for (const path of ['/api/downloads/test.csv', '/api/downloads/other.csv']) {
    for (const body of [{ grantId: 'none' }, { grantId: '00000000-0000-4000-8000-000000000000' }]) {
      const res = await send(t, owner, 'POST', path, body);
      assert.equal(res.status, 403, `${path}: ${res.text}`);
      assert.equal(res.json.error, 'step_up_required');
    }
  }
  const after1 = await one('SELECT name, accent_color, signin_link, time_zone, brand_version FROM crm.tenants WHERE id = $1', [tenantId]);
  assert.deepEqual(after1, before, 'nothing changed');

  // The second lock: an app that forgot to ask (these routes declared without step-up) is still refused by the
  // database's guards on the business, its settings and its logo files.
  const forgetful = ROUTES.map((r) => (['brand.update', 'brand.logo_upload', 'brand.rotate_link', 'settings.business_put'].includes(r.name) ? { ...r, stepUp: 'none' } : r));
  const t2 = await startApp({ env: APP_ENV, db: t.db, overrides: { routes: forgetful } });
  try {
    const there = { ...owner, csrf: await csrfOf(t2, owner.token) };   // each app has its own CSRF key
    for (const name of ['brand.update', 'brand.logo_upload', 'brand.rotate_link', 'settings.business_put']) {
      const res = name === 'brand.logo_upload' ? await uploadLogo(t2, there, logoPng()) : await send(t2, there, ...SAMPLES[name]);
      assert.equal(res.status, 403, `${name} (database guard): ${res.status} ${res.text}`);
      assert.equal(res.json.error, 'step_up_required');
    }
  } finally {
    await t2.close();
  }
  assert.deepEqual(await one('SELECT name, accent_color, signin_link, time_zone, brand_version FROM crm.tenants WHERE id = $1', [tenantId]), before);
});

test('stepup.signin_not_fresh', async () => {
  // Sign-up's code opens the window (the logo step needs it) ...
  const owner = await signUpVerified(t, { businessName: 'Maple Florist' });
  assert.ok(owner.me.settingsFreshUntil, 'the sign-up code opened the window');
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 200);
  // ... and when it ends, settings changes ask for a code.
  await endSettingsWindow(su, owner.token);
  assert.equal((await session(t, owner.token)).json.settingsFreshUntil, null);
  const r1 = await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Chicago' });
  assert.equal(r1.status, 403);
  assert.equal(r1.json.error, 'step_up_required');

  // Right after a sign-in (password correct, new device or not), the window is closed.
  for (const device of [undefined, owner.device]) {
    const r = await signIn(t, owner.email, PASSWORD, { device });
    assert.equal(r.res.status, 200);
    const who = { token: r.token, csrf: await csrfOf(t, r.token), email: owner.email };
    assert.equal((await session(t, r.token)).json.settingsFreshUntil, null, 'a sign-in does not open the window');
    for (const name of ['settings.business_put', 'brand.update', 'me.password', 'me.email']) {
      const res = await attempt(who, name);
      assert.equal(res.status, 403, `${name} right after sign-in: ${res.text}`);
      assert.equal(res.json.error, 'step_up_required');
    }
  }
});

test('stepup.settings_window_from_code_only', async () => {
  const owner = await signUpVerified(t, { businessName: 'Willow Tailors' });
  const tenantId = (await tenantOf(su, owner.email)).tenant_id;

  // A download code gives a grant, not the settings window (another device of the same person).
  const other = await signedIn(owner);
  const dl = await stepUpCode(t, other, { purpose: 'download' });
  const grant = await send(t, other, 'POST', '/api/auth/step-up', { purpose: 'download', code: dl, route: '/api/downloads/test.csv' });
  assert.equal(grant.status, 200, grant.text);
  assert.ok(grant.json.grantId);
  assert.equal(grant.json.freshUntil, undefined);
  assert.equal((await send(t, other, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 403);

  // A settings code opens 10 minutes for this session only.
  await endSettingsWindow(su, owner.token);
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 403);
  const code = await stepUpCode(t, owner);
  const ok = await send(t, owner, 'POST', '/api/auth/step-up', { purpose: 'settings', code });
  assert.equal(ok.status, 200, ok.text);
  const until = new Date(ok.json.freshUntil).getTime();
  const left = until - await dbNow();
  assert.ok(left > 9.5 * 60_000 && left <= 10 * 60_000 + 2000, `10 minutes (${Math.round(left / 1000)} s)`);
  assert.equal((await session(t, owner.token)).json.settingsFreshUntil, ok.json.freshUntil);
  assert.equal((await session(t, other.token)).json.settingsFreshUntil, null, "the other device's window stays closed");

  // Within the window: several changes, no new code.
  const codesBefore = (await tagged(t, owner.email, 'email_code')).length;
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 200);
  assert.equal((await send(t, owner, 'PUT', '/api/brand', { accentColor: '#0f766e' })).status, 200);
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { currency: 'CAD', country: 'CA' })).status, 200);
  assert.equal((await send(t, owner, 'PUT', '/api/brand', { name: 'Willow Tailoring' })).status, 200);
  assert.equal((await tagged(t, owner.email, 'email_code')).length, codesBefore, 'no new code was needed');

  // After 10 minutes: a new code.
  await endSettingsWindow(su, owner.token);
  const late = await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Chicago' });
  assert.equal(late.status, 403);
  assert.equal(late.json.error, 'step_up_required');
  const code2 = await stepUpCode(t, owner);
  assert.equal((await send(t, owner, 'POST', '/api/auth/step-up', { purpose: 'settings', code: code2 })).status, 200);
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Chicago' })).status, 200);
  // A used code does not open the window again.
  await endSettingsWindow(su, owner.token);
  const again = await send(t, owner, 'POST', '/api/auth/step-up', { purpose: 'settings', code: code2 });
  assert.equal(again.status, 400);
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 403);

  const rows = await logRows(su, tenantId);
  assert.ok(rows.filter((r) => r.event === 'authn.step_up_success').length >= 3);
});

// Five wrong codes in one session end it, whichever codes they were typed against: asking for a new code does not
// start the count again (a right code does).
test('stepup.wrong_codes_count_per_session', async () => {
  const owner = await signUpVerified(t, { businessName: 'Hazel Garage' });
  const tenantId = (await tenantOf(su, owner.email)).tenant_id;
  const wrongFor = (c) => (c === '111111' ? '222222' : '111111');

  // A right code clears the count.
  const a = await signedIn(owner);
  const c1 = await stepUpCode(t, a);
  for (let i = 0; i < 4; i++) assert.equal((await send(t, a, 'POST', '/api/auth/step-up', { purpose: 'settings', code: wrongFor(c1) })).status, 400);
  assert.equal((await send(t, a, 'POST', '/api/auth/step-up', { purpose: 'settings', code: c1 })).status, 200);
  const c2 = await stepUpCode(t, a);
  for (let i = 0; i < 4; i++) assert.equal((await send(t, a, 'POST', '/api/auth/step-up', { purpose: 'settings', code: wrongFor(c2) })).status, 400);
  assert.equal((await session(t, a.token)).status, 200, 'four wrong after a right code: still signed in');

  // Two wrong, a new code, three wrong: the session ends.
  const b = await signedIn(owner);
  const k1 = await stepUpCode(t, b);
  for (let i = 0; i < 2; i++) assert.equal((await send(t, b, 'POST', '/api/auth/step-up', { purpose: 'settings', code: wrongFor(k1) })).status, 400);
  const k2 = await stepUpCode(t, b);
  for (let i = 0; i < 2; i++) assert.equal((await send(t, b, 'POST', '/api/auth/step-up', { purpose: 'settings', code: wrongFor(k2) })).status, 400);
  const last = await send(t, b, 'POST', '/api/auth/step-up', { purpose: 'settings', code: wrongFor(k2) });
  assert.equal(last.status, 401);
  assert.equal(last.json.error, 'signed_out');
  assert.equal((await session(t, b.token)).status, 401);
  assert.equal((await session(t, a.token)).status, 200, 'only that session ends');
  const rows = await logRows(su, tenantId);
  assert.equal(rows.filter((r) => r.event === 'authn.step_up_locked').length, 1);
});

test('stepup.never_password', async () => {
  const owner = await signUpVerified(t, { businessName: 'Birch Opticians' });
  const tenantId = (await tenantOf(su, owner.email)).tenant_id;
  await endSettingsWindow(su, owner.token);
  const code = await stepUpCode(t, owner);
  for (const body of [
    { purpose: 'settings', password: PASSWORD },
    { purpose: 'settings', code, password: PASSWORD },
    { purpose: 'settings', code, currentPassword: PASSWORD },
    { purpose: 'settings', code: PASSWORD },
  ]) {
    const r = await send(t, owner, 'POST', '/api/auth/step-up', body);
    assert.equal(r.status, 400, `${Object.keys(body).join(', ')}: ${r.text}`);
    assert.equal(r.json.error, 'invalid_input');
  }
  assert.equal((await session(t, owner.token)).json.settingsFreshUntil, null, 'a password opened nothing');
  assert.equal((await send(t, owner, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 403);
  // Those requests never reached the code: it still works.
  assert.equal((await send(t, owner, 'POST', '/api/auth/step-up', { purpose: 'settings', code })).status, 200);
  const rows = await logRows(su, tenantId);
  assert.ok(!JSON.stringify(rows).includes(PASSWORD));
  assert.equal(rows.filter((r) => r.event === 'authn.step_up_fail').length, 0, 'refused before the code was checked');
});

test('stepup.grant_single_use_bound_to_route', async () => {
  const owner = await signUpVerified(t, { businessName: 'Aspen Hardware' });
  const tenantId = (await tenantOf(su, owner.email)).tenant_id;
  const a = await signedIn(owner);
  const b = await signedIn(owner);     // the same person on another device
  const filters = { from: '2026-01-01', to: '2026-01-31', who: ['ann', 'sam'] };

  // A route outside /api/downloads/ cannot have a grant.
  const c0 = await stepUpCode(t, a, { purpose: 'download' });
  const bad = await send(t, a, 'POST', '/api/auth/step-up', { purpose: 'download', code: c0, route: '/api/settings/business' });
  assert.equal(bad.status, 400);

  const g = await send(t, a, 'POST', '/api/auth/step-up', { purpose: 'download', code: c0, route: '/api/downloads/test.csv', filters });
  assert.equal(g.status, 200, g.text);
  const { grantId, expiresAt } = g.json;
  const life = new Date(expiresAt).getTime() - await dbNow();
  assert.ok(life > 110_000 && life <= 122_000, `2 minutes (${Math.round(life / 1000)} s)`);

  const use = (who, path, f = filters, id = grantId) => send(t, who, 'POST', path, { grantId: id, filters: f });
  const refused = async (res, why) => {
    assert.equal(res.status, 403, `${why}: ${res.text}`);
    assert.equal(res.json.error, 'step_up_required', why);
  };
  await refused(await use(a, '/api/downloads/test.csv', { ...filters, to: '2026-12-31' }), 'other filters');
  await refused(await use(a, '/api/downloads/test.csv', {}), 'no filters');
  await refused(await use(a, '/api/downloads/other.csv'), 'another route');
  await refused(await use(b, '/api/downloads/test.csv'), 'another session of the same person');
  // The same filters in another key order are the same filters; it works once.
  const first = await use(a, '/api/downloads/test.csv', { who: ['ann', 'sam'], to: '2026-01-31', from: '2026-01-01' });
  assert.equal(first.status, 200, first.text);
  assert.equal(first.json.grant, grantId);
  await refused(await use(a, '/api/downloads/test.csv'), 'used already');
  assert.equal((await one('SELECT count(*)::int AS n FROM crm.step_up_grants WHERE tenant_id = $1', [tenantId])).n, 0);

  // After 2 minutes it no longer works.
  const c1 = await stepUpCode(t, a, { purpose: 'download' });
  const g2 = await send(t, a, 'POST', '/api/auth/step-up', { purpose: 'download', code: c1, route: '/api/downloads/test.csv', filters });
  assert.equal(g2.status, 200);
  await fixture(su, "UPDATE crm.step_up_grants SET expires_at = now() - interval '1 second' WHERE id = $1", [g2.json.grantId]);
  await refused(await use(a, '/api/downloads/test.csv', filters, g2.json.grantId), 'expired');
  // The grant opened no settings window.
  assert.equal((await send(t, a, 'PUT', '/api/settings/business', { timeZone: 'America/Toronto' })).status, 403);
});
