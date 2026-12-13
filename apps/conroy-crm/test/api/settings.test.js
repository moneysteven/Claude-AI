// Business settings and My account (PHASE-1-BRIEF.md §1.3, §1.5, §5.2, §9.2; API.md §2.3; UI.md §14, §17).
//   settings.business_change_logs   country, currency and time zone changes log old → new, and show live for everyone
//                                   in that business (and nobody else)
// and, beyond the brief's list: your own details, your signed-in devices, and the guide's routes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import {
  APP_ENV, PASSWORD, signUp, signUpVerified, signIn, session, csrfOf, send, endSettingsWindow, tenantOf, addPerson,
  logRows, settle, cookieHeader, nextIp, fromIp,
} from '../helpers/flows.js';
import { openStream } from '../helpers/brand.js';
import { WORDS } from '../../shared/plain-words.js';
import { COUNTRIES, countryInfo } from '../../shared/countries.js';
import { allZones } from '../../shared/timezones.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const get = (who, path) => t.request('GET', path, { cookie: cookieHeader(who.token), headers: fromIp(nextIp()) });
const signedIn = async (email, password = PASSWORD) => {
  const r = await signIn(t, email, password);
  assert.equal(r.res.status, 200, r.res.text);
  return { token: r.token, csrf: await csrfOf(t, r.token), email };
};

test('settings.business_change_logs', async () => {
  const a = await signUpVerified(t, { businessName: 'Coral Cafe' });          // the code window is open after sign-up
  const b = await signUpVerified(t, { businessName: 'Pine Barbers' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const tb = (await tenantOf(su, b.email)).tenant_id;
  const a2 = await signedIn(a.email);                                           // the owner's second device

  const start = await get(a, '/api/settings/business');
  assert.equal(start.status, 200);
  assert.deepEqual(start.json, {
    name: 'Coral Cafe', country: 'JM', currency: 'JMD', currencyLocked: false, timeZone: 'America/Jamaica', locale: start.json.locale,
    reminderHour: start.json.reminderHour, remindersOn: start.json.remindersOn,
  });

  const sa2 = await openStream(t, a2.token);
  const sb = await openStream(t, b.token);
  await sa2.next('hello');
  await sb.next('hello');

  const changed = await send(t, a, 'PUT', '/api/settings/business', { country: 'CA', currency: 'CAD', timeZone: 'America/Toronto' });
  assert.equal(changed.status, 200, changed.text);
  assert.equal(changed.json.settings.country, 'CA');
  assert.equal(changed.json.settings.currency, 'CAD');
  assert.equal(changed.json.settings.timeZone, 'America/Toronto');

  // Logged once, old → new, by the owner, about the business.
  let rows = (await logRows(su, ta)).filter((r) => r.event === 'settings.business_changed');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].detail, {
    country: { from: 'JM', to: 'CA' }, currency: { from: 'JMD', to: 'CAD' }, timeZone: { from: 'America/Jamaica', to: 'America/Toronto' },
  });
  assert.equal(rows[0].outcome, 'success');
  assert.equal(rows[0].actor_user_id, (await tenantOf(su, a.email)).user_id);

  // Live: the owner's other device hears it and reads the new settings with its session; the other business hears
  // nothing.
  const ev = await sa2.next('settings', 3000);
  assert.deepEqual(ev.data, {}, 'no settings in the event itself');
  const s2 = await session(t, a2.token);
  assert.equal(s2.json.business.currency, 'CAD');
  assert.equal(s2.json.business.timeZone, 'America/Toronto');
  assert.equal(s2.json.business.country, 'CA');
  await settle(600);
  assert.deepEqual(sb.events.map((e) => e.event), ['hello']);
  assert.equal((await session(t, b.token)).json.business.currency, 'JMD');

  // The same values again: nothing changed, nothing logged, nothing announced.
  assert.equal((await send(t, a, 'PUT', '/api/settings/business', { country: 'CA', currency: 'CAD', timeZone: 'America/Toronto' })).status, 200);
  // One field: only that field is logged. The reminder choice is logged too.
  const hour = start.json.reminderHour === 9 ? 10 : 9;
  assert.equal((await send(t, a, 'PUT', '/api/settings/business', { timeZone: 'America/Vancouver', reminderHour: hour, remindersOn: !start.json.remindersOn })).status, 200);
  await sa2.next('settings', 3000);
  rows = (await logRows(su, ta)).filter((r) => r.event === 'settings.business_changed');
  assert.equal(rows.length, 2);
  assert.equal(rows[1].detail.timeZone.to, 'America/Vancouver');
  assert.equal(rows[1].detail.country, undefined);
  assert.deepEqual(rows[1].detail.reminderHour, { from: start.json.reminderHour, to: hour });
  assert.deepEqual(rows[1].detail.remindersOn, { from: start.json.remindersOn, to: !start.json.remindersOn });
  assert.equal(sa2.events.filter((e) => e.event === 'settings').length, 2, 'the unchanged save announced nothing');

  // Refused: an unknown country, currency or time zone; nothing logged.
  for (const body of [{ country: 'ZZ' }, { currency: 'XXXX' }, { currency: 'cad' }, { timeZone: 'Mars/Base' }, { reminderHour: 24 }, { name: 'Other' }]) {
    const r = await send(t, a, 'PUT', '/api/settings/business', body);
    assert.equal(r.status, 400, `${JSON.stringify(body)}: ${r.text}`);
  }
  assert.equal((await logRows(su, ta)).filter((r) => r.event === 'settings.business_changed').length, 2);

  // Someone without the "business" permission cannot read or change them.
  const rep = await addPerson(t, ta, { fullName: 'Rae Hill', level: 'sales_rep', password: 'rae sells kites on the windy beach' });
  const repIn = await signedIn(rep.email, rep.password);
  for (const r of [await get(repIn, '/api/settings/business'), await send(t, repIn, 'PUT', '/api/settings/business', { timeZone: 'UTC' })]) {
    assert.equal(r.status, 403);
    assert.equal(r.json.error, 'not_allowed');
  }
  // The other business is untouched.
  const { rows: [other] } = await su.query('SELECT country, currency, time_zone FROM crm.tenants WHERE id = $1', [tb]);
  assert.deepEqual({ ...other, country: other.country.trim(), currency: other.currency.trim() }, { country: 'JM', currency: 'JMD', time_zone: 'America/Jamaica' });
  sa2.close();
  sb.close();
});

// Findings M1 and S2: every country's own currency and time zone can be chosen in Settings, and every zone the page
// lists is one the database knows (pg_timezone_names), on Node 22 and 24.
test('settings.every_country_defaults', async () => {
  const a = await signUpVerified(t, { businessName: 'Globe Traders' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const codes = Object.keys(COUNTRIES);
  assert.equal(codes.length, 249);
  for (const code of codes) {
    const { currency, timeZone } = countryInfo(code);
    const r = await send(t, a, 'PUT', '/api/settings/business', { country: code, currency, timeZone });
    assert.equal(r.status, 200, `${code} ${currency} ${timeZone}: ${r.text}`);
    assert.equal(r.json.settings.timeZone, timeZone);
  }
  const { rows: [last] } = await su.query('SELECT country, time_zone FROM crm.tenants WHERE id = $1', [ta]);
  assert.equal(last.country.trim(), codes.at(-1));
  // Every zone the dropdown offers is one PostgreSQL knows.
  const known = new Set((await su.query('SELECT name FROM pg_catalog.pg_timezone_names')).rows.map((r) => r.name));
  const missing = allZones().filter((z) => !known.has(z));
  assert.deepEqual(missing, []);
  for (const zone of ['Europe/Kyiv', 'Pacific/Kanton', 'Asia/Kolkata']) {
    assert.equal((await send(t, a, 'PUT', '/api/settings/business', { timeZone: zone })).status, 200, zone);
  }
  // An old name gets the time-zone box highlighted.
  const old = await send(t, a, 'PUT', '/api/settings/business', { timeZone: 'Europe/Kiev' });
  assert.equal(old.status, 400);
  assert.deepEqual(old.json.fields, { timeZone: 'format' });
});

test('me.own_details', async () => {
  const a = await signUpVerified(t, { businessName: 'Lime Tree Spa', ownerName: 'Ann Lee' });
  const me = await get(a, '/api/me');
  assert.equal(me.status, 200);
  assert.deepEqual(Object.keys(me.json).sort(), ['dailyReminder', 'email', 'fullName', 'jobTitle', 'level', 'phone', 'recoveryCodesLeft', 'twoStepOn']);
  assert.equal(me.json.fullName, 'Ann Lee');
  assert.equal(me.json.email, a.email);
  assert.equal(me.json.level, 'full');
  assert.equal(me.json.twoStepOn, false);
  assert.equal(me.json.recoveryCodesLeft, null);

  // No code is needed for your own name and phone, even with the settings window closed.
  await endSettingsWindow(su, a.token);
  const r = await send(t, a, 'PATCH', '/api/me', { fullName: '  Ann   Lee-Smith ', phone: '+1 (876) 555-0100' });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.me.fullName, 'Ann Lee-Smith');
  assert.equal(r.json.me.phone, '+1 (876) 555-0100');
  assert.equal((await session(t, a.token)).json.person.fullName, 'Ann Lee-Smith');

  const bad = await send(t, a, 'PATCH', '/api/me', { phone: 'call me maybe' });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.fields.phone, WORDS.account.phoneProblem);
  for (const body of [{ fullName: '' }, { fullName: '    ' }, { email: 'x@y.test' }, { level: 'owner' }, { fullName: 'A'.repeat(81) }]) {
    assert.equal((await send(t, a, 'PATCH', '/api/me', body)).status, 400, JSON.stringify(body));
  }
  const cleared = await send(t, a, 'PATCH', '/api/me', { phone: '' });
  assert.equal(cleared.json.me.phone, null);
  assert.equal(cleared.json.me.fullName, 'Ann Lee-Smith');
});

test('me.signed_in_devices', async () => {
  const a = await signUpVerified(t, { businessName: 'Sage Laundry' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const phone = await signIn(t, a.email, PASSWORD);
  const laptop = await signIn(t, a.email, PASSWORD);
  const sam = await addPerson(t, ta, { password: 'sam keeps the boat keys by the door' });
  const samIn = await signIn(t, sam.email, sam.password);
  // A half-finished sign-up (another business) never shows.
  await signUp(t, {});

  const list = await get(a, '/api/me/sessions');
  assert.equal(list.status, 200);
  assert.equal(list.json.items.length, 3, 'my three devices, not Sam’s');
  assert.equal(list.json.items[0].current, true, 'this device first');
  assert.equal(list.json.items.filter((i) => i.current).length, 1);
  for (const i of list.json.items) {
    assert.match(i.id, /^[0-9a-f]{16}$/);
    assert.equal(i.approxPlace, null);
    assert.ok(!Number.isNaN(Date.parse(i.lastActive)));
    assert.equal(typeof i.device, 'string');
  }

  // This device cannot be ended here (Sign out does that), in plain words.
  const self = await send(t, a, 'DELETE', `/api/me/sessions/${list.json.items[0].id}`, {});
  assert.equal(self.status, 400);
  assert.equal(self.json.message, WORDS.account.thisDevice);

  // Sam's session is not mine: the same 404 as a made-up one.
  const samRef = (await su.query("SELECT encode(substring(token_hash FROM 1 FOR 8), 'hex') AS r FROM crm.sessions WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [samIn.token])).rows[0].r;
  const notMine = await send(t, a, 'DELETE', `/api/me/sessions/${samRef}`, {});
  const madeUp = await send(t, a, 'DELETE', '/api/me/sessions/0123456789abcdef', {});
  assert.equal(notMine.status, 404);
  assert.deepEqual({ ...notMine.json, requestId: 'X' }, { ...madeUp.json, requestId: 'X' });
  assert.equal((await session(t, samIn.token)).status, 200);

  // One other device, then all the others.
  const other = list.json.items.find((i) => !i.current);
  assert.equal((await send(t, a, 'DELETE', `/api/me/sessions/${other.id}`, {})).status, 204);
  const left = await get(a, '/api/me/sessions');
  assert.equal(left.json.items.length, 2);
  assert.ok(!left.json.items.some((i) => i.id === other.id));
  assert.equal((await send(t, a, 'DELETE', '/api/me/sessions', {})).status, 204);
  assert.equal((await session(t, phone.token)).status, 401);
  assert.equal((await session(t, laptop.token)).status, 401);
  assert.equal((await session(t, a.token)).status, 200, 'this device stays signed in');
  assert.equal((await session(t, samIn.token)).status, 200, "Sam's devices are untouched");
  assert.deepEqual((await get(a, '/api/me/sessions')).json.items.map((i) => i.current), [true]);
  const rows = (await logRows(su, ta)).filter((r) => r.event === 'session.ended_by_self');
  assert.deepEqual(rows.map((r) => r.detail.which), ['one', 'all_others']);
});

test('help.guide_and_search', async () => {
  const a = await signUpVerified(t, { businessName: 'Elm Street Deli' });
  const g = await get(a, '/api/help/guide');
  assert.equal(g.status, 200);
  assert.deepEqual(g.json.sections.map((s) => s.title), [
    'Getting started', 'Signing in', 'Your sign-in link', 'Changing your name, logo and colour', 'Your account and password',
    'Opening another account',
  ]);
  for (const s of g.json.sections) {
    assert.ok(s.blocks.length > 0, s.id);
    for (const b of s.blocks) assert.ok(['p', 'h3', 'steps', 'list', 'tip'].includes(b.type), `${s.id}: ${b.type}`);
  }

  const logo = await get(a, '/api/help/search?q=change%20my%20logo');
  assert.equal(logo.status, 200);
  assert.equal(logo.json.items[0].id, 'your-logo');
  assert.ok(logo.json.items[0].snippet.length > 0 && logo.json.items[0].snippet.length <= 200);
  assert.equal((await get(a, '/api/help/search?q=login')).json.items[0].id, 'signing-in', 'everyday words find the guide’s words');
  assert.deepEqual((await get(a, '/api/help/search?q=')).json.items, []);
  assert.deepEqual((await get(a, '/api/help/search?q=zzzzqqq')).json.items, []);
  assert.equal((await get(a, `/api/help/search?q=${'a'.repeat(101)}`)).status, 400);
  assert.equal((await get(a, '/api/help/search?q=a&q=b')).status, 400);
  assert.equal((await get(a, '/api/help/search')).status, 400);

  // Only a signed-in person with a confirmed email reads the guide through the API.
  assert.equal((await t.request('GET', '/api/help/guide', { headers: fromIp(nextIp()) })).status, 401);
  const half = await signUp(t, {});
  const r = await t.request('GET', '/api/help/guide', { cookie: cookieHeader(half.token), headers: fromIp(nextIp()) });
  assert.equal(r.status, 403);
  assert.equal(r.json.error, 'email_confirm_required');
});
