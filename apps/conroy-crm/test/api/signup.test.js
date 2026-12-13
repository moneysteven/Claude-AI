// Sign-up, step 1 and the email code (PHASE-1-BRIEF.md §5.2, §9.2; API.md §2.1; OWNER-DECISIONS D11).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { emailsTo, readOutbox, waitForEmail, codeFrom } from '../helpers/outbox.js';
import { csrfToken } from '../../server/http/csrf.js';
import {
  APP_ENV, signUp, codeFor, countTo, verify, session, signupBody, nextIp, fromIp, sessionCookieOf, cookieHeader, logRows,
  mean, median, signUpVerified, send,
} from '../helpers/flows.js';
import { ROUTES } from '../../server/http/routes.js';
import { writePng, pattern } from '../helpers/png.js';
import { countryInfo } from '../../shared/countries.js';
import { newDecoy, DECOY_LIFE_MS } from '../../server/auth/decoy.js';
import { ids as systemIds } from '../../server/ports/ids.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await t?.close(); });

const one = async (sql, params) => (await su.query(sql, params)).rows[0];

test('signup.creates_business_owner_session', async () => {
  const s = await signUp(t, { businessName: 'Ocean Grill', ownerName: 'Ann Lee', email: 'Ann.Create@Ocean.test' });
  assert.equal(s.res.status, 202, s.res.text);
  assert.deepEqual(Object.keys(s.res.json).sort(), ['csrfToken', 'next', 'sentTo']);
  assert.equal(s.res.json.next, 'confirm_email');
  assert.equal(s.res.json.sentTo, 'A•••@Ocean.test');
  assert.match(s.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(s.csrf, csrfToken(Buffer.from(t.env.CRM_HMAC_KEY, 'base64'), s.token));

  const u = await one("SELECT * FROM crm.users WHERE email_norm = 'ann.create@ocean.test'");
  assert.ok(u, 'the owner exists');
  assert.equal(u.email, 'Ann.Create@Ocean.test');
  assert.equal(u.email_verified_at, null, 'not confirmed until the code');
  assert.match(u.password_enc, /^v1\.k1\.[A-Za-z0-9_-]+$/, 'the password is a sealed scrypt hash');
  const b = await one('SELECT * FROM crm.tenants WHERE id = $1', [u.tenant_id]);
  assert.equal(b.name, 'Ocean Grill');
  assert.equal(b.slug, 'ocean-grill');
  assert.match(b.signin_link, /^ocean-grill-[0-9a-hjkmnp-tv-z]{10}$/);
  assert.equal(b.accent_color, '#334155');
  assert.equal(b.logo_kind, 'none');
  assert.equal(b.owner_user_id, u.id);
  assert.deepEqual([b.country, b.currency, b.time_zone], ['JM', 'JMD', 'America/Jamaica']);
  const m = await one('SELECT * FROM crm.memberships WHERE tenant_id = $1 AND user_id = $2', [u.tenant_id, u.id]);
  assert.equal(m.access_level, 'full');
  assert.equal(m.is_owner, true);
  assert.equal(m.full_name, 'Ann Lee');
  assert.ok(await one('SELECT 1 FROM crm.tenant_settings WHERE tenant_id = $1', [u.tenant_id]), 'settings');
  assert.ok(await one('SELECT 1 FROM crm.tenant_plans WHERE tenant_id = $1', [u.tenant_id]), 'plan');
  const sess = await one('SELECT * FROM crm.sessions WHERE tenant_id = $1', [u.tenant_id]);
  assert.equal(sess.restriction, 'verify_email', 'a session restricted to confirming the email');
  assert.equal(sess.settings_fresh_until, null);
  assert.ok(sess.absolute_expires_at - sess.created_at <= 30 * 60 * 1000 + 1000, 'restricted sessions last 30 minutes');
  const events = (await logRows(su, u.tenant_id)).map((r) => r.event);
  assert.deepEqual(events, ['tenant.created', 'authn.signup', 'authn.email_code_sent']);
  const code = await one("SELECT * FROM crm.email_codes WHERE tenant_id = $1 AND purpose = 'verify_email'", [u.tenant_id]);
  assert.ok(code && code.attempts === 0);
  const mail = await codeFor(t, 'ann.create@ocean.test');
  assert.match(mail, /^\d{6}$/);
});

// A body that passes a route's input schema (the pipeline checks the input before the session's restriction).
function validInput(schema) {
  if (!schema) return undefined;
  const type = [].concat(schema.type)[0];
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  if (type === 'object') {
    const out = {};
    for (const k of schema.required || []) out[k] = validInput(schema.properties[k]);
    return out;
  }
  if (type === 'boolean') return true;
  if (type === 'integer' || type === 'number') return schema.minimum ?? 0;
  if (type === 'array') return [];
  if (type === 'string') {
    if (schema.format === 'email') return 'someone@ocean.test';
    if (schema.format === 'country') return 'JM';
    if (schema.format === 'currency') return 'JMD';
    if (schema.format === 'time-zone') return 'America/Jamaica';
    if (schema.format === 'color') return '#0e7490';
    const n = Math.max(schema.minLength || 1, 1);
    const tries = ['1'.repeat(n), 'a'.repeat(n), `/api/${'a'.repeat(n)}`];
    return tries.find((x) => !schema.pattern || new RegExp(schema.pattern).test(x)) ?? 'a'.repeat(n);
  }
  return null;
}

const TINY_PNG = writePng(pattern(16, 16), 16, 16);

test('signup.restricted_until_code', async () => {
  const s = await signUp(t);
  assert.equal(s.res.status, 202);
  const cookie = cookieHeader(s.token);
  const allowed = new Set(['signup.verify_email', 'signup.resend_code', 'session.get', 'auth.sign_out', 'brand.get', 'brand.logo_file']);
  for (const r of ROUTES.filter((x) => x.kind === 'api' && x.auth !== 'public')) {
    if (allowed.has(r.name)) continue;
    const query = r.query ? `?${new URLSearchParams(validInput(r.query))}` : '';   // a valid query too, for the same reason
    const path = r.path.replace(':hash', '0123456789abcdef').replace(':size', '512').replace(':id', '0123456789abcdef') + query;
    const json = r.body.type === 'json' ? (validInput(r.input) ?? {}) : undefined;
    // A route that takes a picture gets a real one, so the body check passes and the session check is what answers.
    const png = r.body.type === 'png' ? { body: TINY_PNG, headers: { 'Content-Type': 'image/png', ...fromIp(nextIp()) } } : { headers: fromIp(nextIp()) };
    const res = await t.request(r.method, path, { cookie, csrf: s.csrf, json, ...png });
    if (res.status === 404) continue;   // a later step's route: not built yet, so it answers the identical 404
    assert.equal(res.status, 403, `${r.name}: ${res.status} ${res.text}`);
    assert.equal(res.json.error, 'email_confirm_required', r.name);
  }
  const me = await session(t, s.token);
  assert.equal(me.status, 200);
  assert.equal(me.json.restriction, 'verify_email');
  assert.deepEqual(me.json.permissions, []);
  // Before the code the reply names no person and no business (findings T1 and WEB-04: sign-up's decoy must look the
  // same), so a restricted session never sees the sign-in link; the email is still unconfirmed.
  assert.equal(me.json.business, undefined, 'a restricted session never sees the sign-in link (nor anything of the business)');
  assert.equal(me.json.person, undefined);
  assert.equal((await one('SELECT email_verified_at FROM crm.users WHERE email_norm = lower($1)', [s.body.email])).email_verified_at, null);
});

test('signup.verify_email_code', async () => {
  const s = await signUp(t);
  const code = await codeFor(t, s.body.email);
  const v = await verify(t, s.token, s.csrf, code);
  assert.equal(v.status, 200, v.text);
  assert.deepEqual(v.json, { next: 'logo' });
  const token = sessionCookieOf(v);
  assert.ok(token && token !== s.token, 'a new cookie');
  const old = await session(t, s.token);
  assert.equal(old.status, 401, 'the restricted session is gone');
  const me = await session(t, token);
  assert.equal(me.status, 200);
  assert.equal(me.json.restriction, null);
  assert.equal(me.json.business.emailVerified, true);
  assert.equal(me.json.person.isOwner, true);
  assert.ok(me.json.permissions.includes('settings.business'));
  const fresh = Date.parse(me.json.settingsFreshUntil) - Date.now();
  assert.ok(fresh > 9 * 60 * 1000 && fresh <= 10 * 60 * 1000 + 5000, `a 10-minute settings window (${fresh} ms)`);
  const u = await one('SELECT tenant_id, email_verified_at FROM crm.users WHERE email_norm = $1', [s.body.email.toLowerCase()]);
  assert.ok(u.email_verified_at);
  const events = (await logRows(su, u.tenant_id)).map((r) => r.event);
  assert.deepEqual(events.slice(-1), ['authn.email_verified']);
  // The code works once: it is used up in the database, and the new full session has no code step at all (the
  // verify-email route takes "the sign-up cookie" only, brief §5.2), so it is turned away before any code is read.
  const unused = await one('SELECT count(*) AS n FROM crm.email_codes WHERE tenant_id = $1 AND used_at IS NULL', [u.tenant_id]);
  assert.equal(Number(unused.n), 0, 'the code worked once');
  const again = await verify(t, token, me.json.csrfToken, code);
  assert.equal(again.status, 409, 'a full session gets no second go with the code');
  assert.equal(again.json.error, 'conflict');
  assert.equal(again.json.message, 'Your email is confirmed.');
});

test('signup.code_limits', async (tt) => {
  await tt.test('5 wrong tries kill the code', async () => {
    const s = await signUp(t);
    const code = await codeFor(t, s.body.email);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 1; i <= 5; i++) {
      const r = await verify(t, s.token, s.csrf, wrong);
      assert.equal(r.status, 400);
      assert.equal(r.json.message, i < 5 ? "That code didn't work. Check the newest email, or send a new code." : 'Please send a new code.');
    }
    const r = await verify(t, s.token, s.csrf, code);
    assert.equal(r.status, 400, 'the right code no longer works');
    assert.equal(r.json.message, 'Please send a new code.');
    const u = await one('SELECT tenant_id FROM crm.users WHERE email_norm = $1', [s.body.email.toLowerCase()]);
    const fails = (await logRows(su, u.tenant_id)).filter((x) => x.event === 'authn.email_code_fail');
    assert.equal(fails.length, 6);
    assert.ok(fails.every((x) => x.outcome === 'failure'));
  });

  await tt.test('3 resends per 15 minutes; only the newest code works', async () => {
    const s = await signUp(t);
    const first = await codeFor(t, s.body.email);
    const codes = [first];
    for (let i = 0; i < 3; i++) {
      const before = await countTo(t, s.body.email);
      const r = await t.request('POST', '/api/signup/resend-code', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf, headers: fromIp(nextIp()) });
      assert.equal(r.status, 202, r.text);
      codes.push(await codeFor(t, s.body.email, before));
    }
    const fourth = await t.request('POST', '/api/signup/resend-code', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf, headers: fromIp(nextIp()) });
    assert.equal(fourth.status, 429, 'a 4th resend within 15 minutes');
    assert.ok(Number(fourth.headers['retry-after']) > 0);
    for (const old of codes.slice(0, -1)) {
      if (old === codes.at(-1)) continue;
      const r = await verify(t, s.token, s.csrf, old);
      assert.equal(r.status, 400, 'an old code stops working');
    }
    const ok = await verify(t, s.token, s.csrf, codes.at(-1));
    assert.equal(ok.status, 200, ok.text);
  });

  await tt.test("a code from another session never works", async () => {
    const a = await signUp(t);
    const b = await signUp(t);
    const codeA = await codeFor(t, a.body.email);
    const codeB = await codeFor(t, b.body.email);
    if (codeA !== codeB) {
      const r = await verify(t, b.token, b.csrf, codeA);
      assert.equal(r.status, 400);
    }
    // A's code, typed in A's session, still works.
    assert.equal((await verify(t, a.token, a.csrf, codeA)).status, 200);
  });
});

test('signup.rate_limit', async (tt) => {
  await tt.test('the 6th sign-up from one address in an hour gets 429', async () => {
    const ip = nextIp();
    for (let i = 0; i < 5; i++) {
      const r = await t.request('POST', '/api/signup', { json: signupBody({ password: 'x' }), headers: fromIp(ip) });
      assert.equal(r.status, 400, 'a short password: refused, but counted');
    }
    const r = await t.request('POST', '/api/signup', { json: signupBody(), headers: fromIp(ip) });
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers['retry-after']) > 0);
  });
  await tt.test('the 4th for one email gets 429', async () => {
    const email = `limit.${Date.now()}@ocean.test`;
    for (let i = 0; i < 3; i++) {
      const r = await t.request('POST', '/api/signup', { json: signupBody({ email, password: 'x' }), headers: fromIp(nextIp()) });
      assert.equal(r.status, 400);
    }
    const r = await t.request('POST', '/api/signup', { json: signupBody({ email: email.toUpperCase() }), headers: fromIp(nextIp()) });
    assert.equal(r.status, 429, 'the email is counted however it is written');
  });
});

test('signup.duplicate_email_generic', async () => {
  // signup_email allows 3 tries per email an hour, so the 20 runs use 10 existing addresses twice each (written in
  // different letter cases): each address's own sign-up plus two attempts stays inside its limit.
  const taken = [];
  for (let i = 0; i < 10; i++) {
    const email = `taken${i}@ocean.test`;
    const r = await signUp(t, { email });
    assert.equal(r.res.status, 202, r.res.text);
    taken.push(email);
  }
  for (const e of taken) await codeFor(t, e);
  const count = async (sql) => Number((await one(sql)).n);
  const tenantsBefore = await count('SELECT count(*) AS n FROM crm.tenants');
  const usersBefore = await count('SELECT count(*) AS n FROM crm.users');
  const sessionsBefore = await count('SELECT count(*) AS n FROM crm.sessions');

  const shape = (r) => ({
    status: r.res.status, keys: Object.keys(r.res.json).sort(), next: r.res.json.next,
    cookie: [].concat(r.res.headers['set-cookie']).map((c) => c.replace(/=[A-Za-z0-9_-]{43};/, '=X;')),
    headers: Object.keys(r.res.headers).filter((h) => !['date', 'content-length'].includes(h)).sort(),
    csrf: /^[0-9a-f]{64}$/.test(r.res.json.csrfToken),
  });
  const times = { fresh: [], taken: [] };
  const replies = { fresh: [], taken: [] };
  for (let i = 0; i < 20; i++) {
    for (const kind of i % 2 ? ['fresh', 'taken'] : ['taken', 'fresh']) {
      const over = kind === 'taken' ? { email: i < 10 ? taken[i] : taken[i - 10].toUpperCase() } : {};
      const started = performance.now();
      const r = await signUp(t, over);
      times[kind].push(performance.now() - started);
      assert.equal(r.res.status, 202, r.res.text);
      replies[kind].push(r);
    }
  }
  for (let i = 0; i < 20; i++) assert.deepEqual(shape(replies.taken[i]), shape(replies.fresh[i]), 'the same status, body keys, cookie shape and headers');
  const fmt = (xs) => `mean ${mean(xs).toFixed(0)} ms, median ${median(xs).toFixed(0)} ms`;
  const diffMean = Math.abs(mean(times.fresh) - mean(times.taken));
  const diffMedian = Math.abs(median(times.fresh) - median(times.taken));
  assert.ok(diffMean < 50 && diffMedian < 50, `timing: new ${fmt(times.fresh)}; existing ${fmt(times.taken)}`);

  // Nothing was created for the existing emails; the twenty new ones exist.
  assert.equal(await count('SELECT count(*) AS n FROM crm.tenants'), tenantsBefore + 20);
  assert.equal(await count('SELECT count(*) AS n FROM crm.users'), usersBefore + 20);
  assert.equal(await count('SELECT count(*) AS n FROM crm.sessions'), sessionsBefore + 20);
  assert.equal(await count("SELECT count(*) AS n FROM crm.users WHERE email_norm LIKE 'taken%@ocean.test'"), 10);

  // The decoy cookie matches no session, and the code step answers it like a real one.
  const lastTaken = replies.taken.at(-1);
  const lastFresh = replies.fresh.at(-1);
  assert.equal(await count(`SELECT count(*) AS n FROM crm.sessions WHERE token_hash = sha256(convert_to('${lastTaken.token}', 'UTF8'))`), 0);
  const wrongReal = await verify(t, lastFresh.token, lastFresh.csrf, '000000');
  const wrongDecoy = await verify(t, lastTaken.token, lastTaken.csrf, '000000');
  assert.equal(wrongDecoy.status, wrongReal.status);
  assert.deepEqual({ ...wrongDecoy.json, requestId: 'X' }, { ...wrongReal.json, requestId: 'X' });
  const resend = (r) => t.request('POST', '/api/signup/resend-code', { json: {}, cookie: cookieHeader(r.token), csrf: r.csrf, headers: fromIp(nextIp()) });
  const resendReal = await resend(lastFresh);
  const resendDecoy = await resend(lastTaken);
  assert.equal(resendDecoy.status, resendReal.status);
  assert.deepEqual(resendDecoy.json, resendReal.json);
  // A decoy with the wrong CSRF value is refused like a real session.
  const badDecoy = await verify(t, lastTaken.token, 'f'.repeat(64), '000000');
  const badReal = await verify(t, lastFresh.token, 'f'.repeat(64), '000000');
  assert.equal(badDecoy.status, 403);
  assert.deepEqual({ ...badDecoy.json, requestId: 'X' }, { ...badReal.json, requestId: 'X' });

  // Each existing address got the signup_attempt email for each attempt, and never a second code.
  const until = Date.now() + 10_000;
  let attempts;
  for (;;) {
    attempts = (await readOutbox(t.outboxDir)).filter((m) => m.tag === 'signup_attempt');
    if (attempts.length >= 20 || Date.now() > until) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.equal(attempts.length, 20);
  for (const e of taken) {
    const mine = await emailsTo(t.outboxDir, e);
    assert.equal(mine.filter((m) => m.tag === 'signup_attempt').length, 2, e);
    assert.equal(mine.filter((m) => m.tag === 'email_code').length, 1, `${e}: only its own sign-up sent a code`);
  }
  assert.equal(attempts[0].subject, 'Someone tried to start a business with your email');
  assert.match(attempts[0].text, /If it was you, sign in/);
  assert.doesNotMatch(attempts[0].text, /\b\d{6}\b/, 'no code in it');
  // The platform log noted each attempt, without the address.
  const pl = (await su.query("SELECT detail FROM crm.platform_log WHERE event = 'signup.existing_email'")).rows;
  assert.equal(pl.length, 20);
  assert.ok(pl.every((r) => !JSON.stringify(r.detail).includes('taken')), 'no raw email in the platform log');
});

// Findings WEB-02 and M1: the zones the page fills in for India, Ukraine, Argentina, Nepal and Vietnam (and the others
// ICU knows by an old name) were refused with "format", so those businesses could not sign up at all.
test('signup.every_country_default_zone', async () => {
  for (const code of ['IN', 'UA', 'AR', 'NP', 'VN', 'MM', 'GL', 'KI', 'FO', 'IQ', 'DZ', 'RU']) {
    const { currency, timeZone } = countryInfo(code);
    const s = await signUp(t, { country: code, currency, timeZone, businessName: `Shop ${code}` });
    assert.equal(s.res.status, 202, `${code} ${timeZone}: ${s.res.text}`);
    const row = await one('SELECT t.country, t.currency, t.time_zone FROM crm.tenants t JOIN crm.users u ON u.tenant_id = t.id WHERE u.email_norm = lower($1)', [s.body.email]);
    assert.deepEqual({ country: row.country.trim(), currency: row.currency.trim(), timeZone: row.time_zone }, { country: code, currency, timeZone });
  }
  // An old name (which the database's zone files do not have) names the box, in the box's own words.
  const old = await signUp(t, { country: 'IN', currency: 'INR', timeZone: 'Asia/Calcutta' });
  assert.equal(old.res.status, 400);
  assert.deepEqual(old.res.json.fields, { timeZone: 'format' });
});

// Findings T1 and WEB-04: the decoy cookie sign-up sets for an email that already has an account must be answered
// exactly like the real sign-up cookie on every route either can reach, for as long as a real one lives, and after
// signing out. Before the fix a single GET /api/session told them apart (200 with the typed names, or 401).
test('signup.decoy_matches_real_cookie', async () => {
  const owner = await signUp(t, { businessName: 'Taken Kites' });
  assert.equal(owner.res.status, 202);
  const pair = async () => {
    const real = await signUp(t, { businessName: 'Fresh Fish Stall', ownerName: 'Pat Doe' });
    const decoy = await signUp(t, { businessName: 'Fresh Fish Stall', ownerName: 'Pat Doe', email: owner.body.email });
    assert.equal(real.res.status, 202);
    assert.equal(decoy.res.status, 202);
    assert.equal(await one(`SELECT count(*)::int AS n FROM crm.sessions WHERE token_hash = sha256(convert_to($1, 'UTF8'))`, [decoy.token]).then((r) => r.n), 0, 'the decoy is no session');
    return { real, decoy };
  };
  const { real, decoy } = await pair();

  // What a reply says, without what differs on every reply anyway (the request id, the date, the cookie's own CSRF
  // value) .
  const view = (res) => {
    const json = res.json && typeof res.json === 'object' ? { ...res.json } : res.json;
    if (json && typeof json === 'object') {
      if ('requestId' in json) { assert.match(json.requestId, /^[0-9a-f]{16}$/); json.requestId = 'X'; }
      if ('csrfToken' in json) { assert.match(json.csrfToken, /^[0-9a-f]{64}$/); json.csrfToken = 'X'; }
    }
    const headers = { ...res.headers };
    delete headers.date;
    if (json && typeof json === 'object' && 'csrfToken' in json) delete headers['content-length'];
    return { status: res.status, json, text: json === undefined || json === null ? res.text : undefined, headers };
  };
  const call = (who, r, extra = {}) => {
    const query = r.query ? `?${new URLSearchParams(validInput(r.query))}` : '';
    const path = r.path.replace(':hash', '0123456789abcdef').replace(':size', '512').replace(':id', '0123456789abcdef') + query;
    const json = r.body.type === 'json' ? (r.name === 'signup.verify_email' ? { code: '000000' } : (validInput(r.input) ?? {})) : undefined;
    const png = r.body.type === 'png' ? { body: TINY_PNG, headers: { 'Content-Type': 'image/png', ...fromIp(nextIp()), ...extra } } : { headers: { ...fromIp(nextIp()), ...extra } };
    return t.request(r.method, path, { cookie: cookieHeader(who.token), csrf: who.csrf, json, ...png });
  };

  const routes = ROUTES.filter((r) => r.kind === 'api' && r.auth !== 'public' && r.name !== 'auth.sign_out');
  assert.ok(routes.some((r) => r.name === 'session.get') && routes.some((r) => r.name === 'brand.get') && routes.some((r) => r.name === 'brand.logo_file'));
  for (const r of routes) {
    for (const extra of r.method === 'GET' ? [{}, { 'X-CRM-Passive': '1' }] : [{}]) {
      const a = await call(real, r, extra);
      const b = await call(decoy, r, extra);
      assert.deepEqual(view(b), view(a), `${r.name} ${JSON.stringify(extra)}: the decoy answers like the real sign-up cookie`);
    }
  }
  // The session reply names no one and no business before the code.
  const me = await session(t, real.token);
  assert.equal(me.status, 200);
  assert.equal(me.json.restriction, 'verify_email');
  assert.equal(me.json.person, undefined);
  assert.equal(me.json.business, undefined);
  assert.doesNotMatch(me.text, /Fresh Fish Stall|Pat Doe|ocean\.test/);
  const brand = await t.request('GET', '/api/brand', { cookie: cookieHeader(real.token), headers: fromIp(nextIp()) });
  assert.doesNotMatch(brand.text, /Fresh Fish Stall/);
  assert.equal(brand.headers['x-crm-brand-version'], '0');

  // Signing out: the same answer, and afterwards both are signed out.
  const out = (who) => t.request('POST', '/api/auth/sign-out', { json: {}, cookie: cookieHeader(who.token), csrf: who.csrf, headers: fromIp(nextIp()) });
  const outReal = await out(real);
  const outDecoy = await out(decoy);
  assert.equal(outReal.status, 204);
  assert.deepEqual(view(outDecoy), view(outReal));
  for (const r of routes.filter((x) => ['session.get', 'brand.get', 'signup.resend_code', 'signup.verify_email', 'me.get'].includes(x.name))) {
    const a = await call(real, r);
    const b = await call(decoy, r);
    assert.equal(a.status, 401, `${r.name} after signing out`);
    assert.deepEqual(view(b), view(a), `${r.name} after signing out`);
  }

  // After 30 minutes: a real sign-up session has ended, and so has the decoy.
  const later = await pair();
  await su.query(`UPDATE crm.sessions SET absolute_expires_at = now() - interval '1 second' WHERE token_hash = sha256(convert_to($1, 'UTF8'))`, [later.real.token]);
  const key = Buffer.from(t.env.CRM_HMAC_KEY, 'base64');
  const old = newDecoy(key, systemIds, Date.now() - DECOY_LIFE_MS - 1000);
  const oldDecoy = { token: old, csrf: csrfToken(key, old) };
  for (const name of ['session.get', 'brand.get', 'signup.verify_email']) {
    const r = ROUTES.find((x) => x.name === name);
    const a = await call(later.real, r);
    const b = await call(oldDecoy, r);
    assert.equal(a.status, 401, `${name} after 30 minutes`);
    assert.deepEqual(view(b), view(a), `${name} after 30 minutes`);
  }
  // A cookie this server did not make (a made-up value, or a decoy made with another key) is simply signed out.
  const forged = newDecoy(Buffer.alloc(32, 7), systemIds, Date.now());
  const fake = await t.request('GET', '/api/session', { cookie: cookieHeader(forged), headers: fromIp(nextIp()) });
  assert.equal(fake.status, 401);
  const live = await t.request('GET', '/api/session', { cookie: cookieHeader(later.decoy.token), headers: fromIp(nextIp()) });
  assert.equal(live.status, 200, 'a live decoy is still answered');
});

// Finding WEB-06: the sign-up code goes to an address nobody has confirmed yet, so it carries none of the words typed
// into the form (the business and owner names): before the fix they became the sender name, the subject and the
// greeting, which made sign-up a way to send anyone an email in our name with words of one's choosing.
test('signup.code_email_neutral', async () => {
  const s = await signUp(t, { businessName: 'PayPal Account Security', ownerName: 'customer. Your account is locked, visit paypa1-help.example' });
  assert.equal(s.res.status, 202);
  const msg = await waitForEmail(t.outboxDir, s.body.email, { timeout: 8000 });
  assert.equal(msg.tag, 'email_code');
  assert.equal(msg.subject, 'Confirm your email address');
  assert.match(msg.from, /^"Sign-in" <no-reply@/);
  for (const part of [msg.from, msg.subject, msg.text, msg.html]) {
    assert.doesNotMatch(part, /PayPal|paypa1|locked/i, 'none of the typed words');
  }
  assert.match(msg.text, /Hello,/);
  assert.match(msg.text, /\b\d{6}\b/, 'the code is there');
  // Once the address is confirmed, emails carry the business's own name again.
  const v = await verify(t, s.token, s.csrf, codeFrom(msg));
  assert.equal(v.status, 200, v.text);
  const full = sessionCookieOf(v);
  const me = await session(t, full);
  const before = (await emailsTo(t.outboxDir, s.body.email)).length;
  const r = await t.request('POST', '/api/auth/step-up/send-code', { json: { purpose: 'settings' }, cookie: cookieHeader(full), csrf: me.json.csrfToken, headers: fromIp(nextIp()) });
  assert.equal(r.status, 202, r.text);
  const after = await waitForEmail(t.outboxDir, s.body.email, { after: before, timeout: 8000 });
  assert.match(after.from, /^"PayPal Account Security" </);
  assert.equal(after.subject, 'Your code for PayPal Account Security');
});

// Finding N2: a business or person name made only of invisible characters was taken (and then showed as nothing in
// the header, the tab title and emails). Now it is refused, on sign-up, on rename and on My account.
test('signup.invisible_name_refused', async () => {
  const zw = '​​​';
  for (const [k, v] of [['businessName', zw], ['ownerName', zw], ['businessName', '‍﻿']]) {
    const r = await signUp(t, { [k]: v });
    assert.equal(r.res.status, 400, `${k}: ${r.res.text}`);
    assert.deepEqual(r.res.json.fields, { [k]: 'no_letters' });
  }
  // A real name with a joiner inside (Persian) is fine.
  assert.equal((await signUp(t, { businessName: 'می‌خانه' })).res.status, 202);
  const a = await signUpVerified(t, { businessName: 'Visible Name Café' });
  const rename = await send(t, a, 'PUT', '/api/brand', { name: zw });
  assert.equal(rename.status, 400, rename.text);
  assert.deepEqual(rename.json.fields, { name: 'no_letters' });
  const me = await send(t, a, 'PATCH', '/api/me', { fullName: zw });
  assert.equal(me.status, 400, me.text);
  assert.deepEqual(me.json.fields, { fullName: 'no_letters' });
});
