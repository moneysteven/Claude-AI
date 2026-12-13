// api.matrix_every_route_every_level and secrets.leak_crawl (PHASE-1-BRIEF.md §5, §7.10, §9.2).
//
//   api.matrix_every_route_every_level   Every phase-1 route in the route table, called as each of the four callers
//       phase 1 has: no cookie, a restricted session (signed up, still waiting for its email code), the owner, and a
//       second business's owner. Each gets the status its declaration promises (auth, permission, step-up), checked
//       route by route against the table below; a route added to the table without a row here fails the test. The
//       second owner is always given the first business's ids (its logo hash, its session id, its sign-in link), so
//       "not yours" must look exactly like "missing", and none of the second owner's signed-in calls may change
//       anything of the first business. The access levels join this matrix in phase 3.
//
//   secrets.leak_crawl   The server runs with distinctive fake secrets (data key, HMAC key, statement key, mail webhook
//       secret, database passwords; each begins with a LEAK-CANARY marker and is made for this run only). Every
//       static file, every route's answer as every caller (successes and refusals), the live-events stream, the
//       emails and the server's own log lines are searched for them in every encoding the code uses (base64,
//       base64url, hex, the raw bytes, URL encoding), whole and by their first and last 16 characters, and for the
//       HKDF subkeys made from the data key. Answers are also searched for the people's passwords, their sealed
//       password hashes, session tokens (outside the Set-Cookie that hands a caller its own) and the stored hashes of
//       tokens and codes. Nothing may be found. A planted copy is found, so the search itself is proved to work.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, hkdfSync } from 'node:crypto';
import { startApp } from '../helpers/app.js';
import { testDatabase } from '../helpers/cluster.js';
import { readOutbox } from '../helpers/outbox.js';
import { uploadLogo, openStream } from '../helpers/brand.js';
import { writePng, pattern } from '../helpers/png.js';
import { ROUTES } from '../../server/http/routes.js';
import { PURPOSES } from '../../server/crypto/keyring.js';
import { MESSAGES } from '../../server/http/errors.js';
import {
  APP_ENV, PASSWORD, signUp, signUpVerified, signIn, session, codeFor, cookieHeader, nextIp, fromIp, tenantOf,
  stepUpCode, sessionCookieOf,
} from '../helpers/flows.js';

// ---- Distinctive fake secrets for this run ---------------------------------------------------------------------------
// A fixed marker, then random bytes (so the boot's randomness check accepts them). Nothing real, nothing kept.
const marked = (label, total) => {
  const head = Buffer.from(`LEAK-CANARY-${label}-`, 'latin1');
  return Buffer.concat([head, randomBytes(total - head.length)]);
};
const CANARY = {
  dataKey: marked('dk', 32),
  hmacKey: marked('hmac', 48),
  assertKey: marked('assert', 48),
  webhookSecret: `LEAK-CANARY-webhook-${randomBytes(18).toString('hex')}`,
  webPassword: `LEAK-CANARY-db-web-${randomBytes(12).toString('hex')}`,
  jobsPassword: `LEAK-CANARY-db-jobs-${randomBytes(12).toString('hex')}`,
};
const SUBKEY_SALT = Buffer.from('conroy-crm keyring v1', 'utf8');   // server/crypto/keyring.js
const SUBKEYS = PURPOSES.map((p) => [p, Buffer.from(hkdfSync('sha256', CANARY.dataKey, SUBKEY_SALT, Buffer.from(p, 'utf8'), 32))]);
const withPassword = (url, pw) => { const u = new URL(url); u.password = pw; return u.href; };

const LEVELS = ['none', 'restricted', 'owner', 'other_owner'];
const IMG = { Accept: 'image/png' };
const HTML = { Accept: 'text/html' };

let db, t, su, build;
// The callers of the walk under way: A (the owner), B (a second business's owner), R (a restricted session).
let cur = null;
const recorded = [];        // every answer the matrix saw: { where, res }
const tokensSeen = new Set();
const passwordsUsed = new Set([PASSWORD]);

before(async () => {
  db = await testDatabase({ key: CANARY.assertKey });
  t = await startApp({
    db,
    env: {
      ...APP_ENV,
      CRM_DATA_KEYS: `k1:${CANARY.dataKey.toString('base64')}`,
      CRM_DATA_KEY_ID: 'k1',
      CRM_HMAC_KEY: CANARY.hmacKey.toString('base64'),
      MAIL_WEBHOOK_SECRET: CANARY.webhookSecret,
      DATABASE_URL: withPassword(db.url('crm_app'), CANARY.webPassword),
      JOBS_DATABASE_URL: withPassword(db.url('crm_jobs'), CANARY.jobsPassword),
    },
  });
  su = await t.db.connect('postgres');
  build = t.app.deps.staticFiles.build;
});

// Two businesses with different logos, and a restricted session. → { A, B, R }
let seeds = 0;
async function newCallers() {
  const out = {};
  for (const [k, businessName, ownerName] of [['A', 'Harbour Lights Cafe', 'Ann Lee'], ['B', 'Kingston Kites', 'Dev Shah']]) {
    const who = await signUpVerified(t, { businessName, ownerName });
    who.tenantId = (await tenantOf(su, who.email)).tenant_id;
    const up = await uploadLogo(t, who, writePng(pattern(120, 60, { seed: 100 + ++seeds }), 120, 60));
    assert.equal(up.status, 200, up.text);
    out[k] = who;
  }
  assert.notEqual((await one('SELECT logo_hash FROM crm.tenants WHERE id = $1', [out.A.tenantId])).logo_hash,
    (await one('SELECT logo_hash FROM crm.tenants WHERE id = $1', [out.B.tenantId])).logo_hash, 'two different logos');
  out.R = await restricted();
  return out;
}
after(async () => { await su?.end(); await t?.close(); await db?.close(); });

// A session still waiting for its email code (its own new business).
async function restricted() {
  const s = await signUp(t, { businessName: 'Spanish Town Tailors', ownerName: 'Rae Brown' });
  assert.equal(s.res.status, 202, s.res.text);
  return { token: s.token, csrf: s.csrf, email: s.body.email };
}
// A fresh full session of an owner (for a call that uses its session up).
async function freshSignIn(owner) {
  const r = await signIn(t, owner.email, PASSWORD, { device: owner.device });
  assert.equal(r.res.status, 200, r.res.text);
  return { ...owner, token: r.token, csrf: (await session(t, r.token)).json.csrfToken };
}
// A new business whose owner has just typed the sign-up code (settings window open): for calls that end the owner's
// other sessions or change the password, so the main callers stay signed in.
let throwaways = 0;
async function throwawayOwner() {
  throwaways++;
  return signUpVerified(t, { businessName: `Ocho Rios Bakery ${throwaways}`, ownerName: 'Lee Chin' });
}
// Keeps a caller's 10-minute settings window open for the step-up routes (the sign-up code opened it).
async function ensureFresh(who) {
  const s = await session(t, who.token);
  assert.equal(s.status, 200, s.text);
  if (s.json.settingsFreshUntil && Date.parse(s.json.settingsFreshUntil) - Date.now() > 120_000) return;
  const code = await stepUpCode(t, who);
  const r = await call(who, 'POST', '/api/auth/step-up', { json: { purpose: 'settings', code } });
  assert.equal(r.status, 200, r.text);
}

const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const aBrand = () => one('SELECT signin_link, logo_hash FROM crm.tenants WHERE id = $1', [cur.A.tenantId]);
// A's current logo hash (a logo is put back if an earlier call removed it).
async function aLogo() {
  let b = await aBrand();
  if (!b.logo_hash) {
    assert.equal((await uploadLogo(t, cur.A, writePng(pattern(120, 60, { seed: 100 + ++seeds }), 120, 60))).status, 200);
    b = await aBrand();
  }
  return b;
}
const refOf = async (token) => (await one("SELECT encode(substring(token_hash FROM 1 FOR 8), 'hex') AS r FROM crm.sessions WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [token]))?.r;
// Everything of A's that a call of B's could touch.
const aState = async () => JSON.stringify(await one(`SELECT t.name, t.accent_color, t.logo_hash, t.logo_kind, t.signin_link, t.brand_version,
    t.country, t.currency, t.time_zone, m.full_name, m.phone, u.email, u.password_enc,
    (SELECT count(*) FROM crm.sessions s WHERE s.tenant_id = t.id) AS sessions,
    (SELECT count(*) FROM crm.files f WHERE f.tenant_id = t.id) AS files
  FROM crm.tenants t JOIN crm.memberships m ON m.tenant_id = t.id AND m.is_owner JOIN crm.users u ON u.tenant_id = t.id AND u.id = m.user_id
  WHERE t.id = $1`, [cur.A.tenantId]));

function noteTokens(res) {
  for (const c of [].concat(res.headers['set-cookie'] || [])) {
    const m = /^__Host-crm_(?:s|dev)=([^;]+)/.exec(c);
    if (m && m[1]) tokensSeen.add(m[1]);
  }
}

// One request as `who` ({} for no cookie), from its own address. opts: { json, body, headers, stream }
async function call(who, method, path, { json, body, headers = {}, stream = false } = {}) {
  if (stream) {
    const s = await openStream(t, who.token, { headers });
    let res;
    if (s.status === 200) {
      await s.next('hello', 5000);
      s.close();
      res = { status: s.status, headers: s.headers, text: s.raw(), body: Buffer.from(s.raw(), 'utf8') };
    } else {
      await s.closed;
      res = { status: s.status, headers: s.headers, text: s.raw(), body: Buffer.from(s.raw(), 'utf8') };
      try { res.json = JSON.parse(res.text); } catch { /* not JSON */ }
    }
    return res;
  }
  const res = await t.request(method, path, {
    json, body, cookie: who.token ? cookieHeader(who.token) : undefined, csrf: who.csrf, headers: { ...fromIp(nextIp()), ...headers },
  });
  noteTokens(res);
  return res;
}

// ---- The matrix ---------------------------------------------------------------------------------------------------
// What a route answers each caller. A number is the status; [status, error] also checks the error code. The defaults
// follow the route's declared auth; a row overrides a level where the route's own rules decide.
const SIGNED_OUT = [401, 'signed_out'];
const CONFIRM_FIRST = [403, 'email_confirm_required'];
function defaults(route, ok) {
  switch (route.auth) {
    case 'public': return { none: ok, restricted: ok, owner: ok, other_owner: ok };
    case 'session':
    case 'passive': return { none: SIGNED_OUT, restricted: CONFIRM_FIRST, owner: ok, other_owner: ok };
    case 'restricted:any': return { none: SIGNED_OUT, restricted: ok, owner: ok, other_owner: ok };
    // "The sign-up cookie": a full session's email is already confirmed.
    case 'restricted:verify_email': return { none: SIGNED_OUT, restricted: ok, owner: [409, 'conflict'], other_owner: [409, 'conflict'] };
    default: throw new Error(`no default for auth ${route.auth}`);
  }
}

const pageRow = (path) => ({ ok: 200, req: async () => ({ method: 'GET', path, headers: HTML }) });
const tz = ['America/Toronto', 'America/Jamaica', 'Europe/London', 'America/New_York'];
let tzi = 0;
const png = () => writePng(pattern(80, 40, { seed: 3 }), 80, 40);
const pngHeaders = (p) => ({ 'Content-Type': 'image/png', 'X-CRM-Original-Type': 'image/png', 'X-CRM-Original-Bytes': String(p.length) });

// req(level, who) → { method, path, json?, body?, headers?, stream? }. who: the caller for that level (it may be
// replaced by `use`, which returns a fresh caller for a level whose call uses its session up).
const ROWS = {
  'page.home_root': pageRow('/'),
  'page.home': pageRow('/home'),
  'page.settings_business': pageRow('/settings/business'),
  'page.account': pageRow('/account'),
  'page.help': pageRow('/help'),
  'page.sign_up': pageRow('/sign-up'),
  'page.sign_in': pageRow('/sign-in'),
  'page.reset': pageRow('/reset'),
  'page.email_change': pageRow('/email-change'),
  'page.branded_sign_in': { ok: 200, req: async () => ({ method: 'GET', path: `/s/${(await aBrand()).signin_link}`, headers: HTML }) },
  'public.signin_logo': { ok: 200, req: async () => { const b = await aLogo(); return { method: 'GET', path: `/s/${b.signin_link}/logo-${b.logo_hash}-192.png`, headers: IMG }; } },
  'public.signin_icon': { ok: 200, req: async () => { const b = await aLogo(); return { method: 'GET', path: `/s/${b.signin_link}/icon-${b.logo_hash}-64.png`, headers: IMG }; } },
  'static.files': { ok: 200, req: async () => ({ method: 'GET', path: `/v/${build}/css/base.css` }) },
  health: { ok: 200, req: async () => ({ method: 'GET', path: '/healthz' }) },
  'webhook.mail': {
    ok: 200,
    req: async () => ({
      method: 'POST', path: '/webhooks/mail',
      headers: { Authorization: `Basic ${Buffer.from(`provider:${CANARY.webhookSecret}`).toString('base64')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ RecordType: 'Bounce', Type: 'HardBounce', Email: `bounced.${randomBytes(4).toString('hex')}@nowhere.test` }),
    }),
  },
  'signup.create': {
    ok: 202,
    req: async () => ({
      method: 'POST', path: '/api/signup',
      json: { businessName: 'Port Antonio Prints', ownerName: 'Kim Ng', email: `kim.${randomBytes(5).toString('hex')}@prints.test`, password: 'green turtles nap under the old pier', country: 'JM', currency: 'JMD', timeZone: 'America/Jamaica', acceptTerms: true },
    }),
  },
  'signup.verify_email': {
    ok: 200,
    // The restricted level types its real code (a fresh sign-up, since the right code replaces the session).
    use: { restricted: restricted },
    req: async (level, who) => ({ method: 'POST', path: '/api/signup/verify-email', json: { code: level === 'restricted' ? await codeFor(t, who.email) : '123456' } }),
  },
  'signup.resend_code': { ok: 202, req: async () => ({ method: 'POST', path: '/api/signup/resend-code', json: {} }) },
  'session.get': { ok: 200, req: async () => ({ method: 'GET', path: '/api/session' }) },
  'auth.sign_in': { ok: 200, req: async () => ({ method: 'POST', path: '/api/auth/sign-in', json: { email: cur.A.email, password: PASSWORD } }) },
  'auth.sign_out': {
    ok: 204,
    use: { restricted: restricted, owner: () => freshSignIn(cur.A), other_owner: () => freshSignIn(cur.B) },
    req: async () => ({ method: 'POST', path: '/api/auth/sign-out', json: {} }),
  },
  'auth.step_up_send_code': { ok: 202, req: async () => ({ method: 'POST', path: '/api/auth/step-up/send-code', json: { purpose: 'settings' } }) },
  'auth.step_up': {
    ok: 200,
    req: async (level, who) => ({ method: 'POST', path: '/api/auth/step-up', json: { purpose: 'settings', code: level === 'owner' || level === 'other_owner' ? await stepUpCode(t, who) : '123456' } }),
  },
  'auth.forgot': { ok: 202, req: async (level) => ({ method: 'POST', path: '/api/auth/forgot', json: { email: level === 'owner' ? cur.A.email : `nobody.${level}@harbour.test` } }) },
  'auth.reset': { ok: [400, 'invalid_input'], req: async () => ({ method: 'POST', path: '/api/auth/reset', json: { token: randomBytes(64).toString('base64url'), newPassword: 'green turtles nap under the old pier' } }) },
  'auth.email_change_confirm': { ok: [400, 'invalid_input'], req: async () => ({ method: 'POST', path: '/api/auth/email-change/confirm', json: { token: randomBytes(64).toString('base64url') } }) },
  'brand.public': { ok: 200, req: async () => ({ method: 'GET', path: `/api/public/brand/${(await aBrand()).signin_link}` }) },
  'brand.get': { ok: 200, req: async () => ({ method: 'GET', path: '/api/brand' }) },
  'brand.logo_file': {
    ok: 200,
    // A's logo: only A's own session sees it. The restricted session (another business) and B get the same 404.
    expect: { restricted: [404, 'not_found'], other_owner: [404, 'not_found'] },
    req: async () => ({ method: 'GET', path: `/api/brand/logo-${(await aLogo()).logo_hash}-192.png`, headers: IMG }),
  },
  'brand.manifest': { ok: 200, req: async () => ({ method: 'GET', path: '/api/brand/manifest.webmanifest' }) },
  'brand.logo_upload': { ok: 200, stepUp: true, req: async () => { const p = png(); return { method: 'POST', path: '/api/brand/logo', body: p, headers: pngHeaders(p) }; } },
  'brand.update': { ok: 200, stepUp: true, req: async () => ({ method: 'PUT', path: '/api/brand', json: { accentColor: '#0f766e', accentSource: 'chosen' } }) },
  'brand.logo_remove': { ok: 200, stepUp: true, req: async () => ({ method: 'DELETE', path: '/api/brand/logo', json: {} }) },
  'brand.rotate_link': { ok: 200, stepUp: true, req: async () => ({ method: 'POST', path: '/api/brand/signin-link/rotate', json: {} }) },
  'settings.business_get': { ok: 200, req: async () => ({ method: 'GET', path: '/api/settings/business' }) },
  'settings.business_put': { ok: 200, stepUp: true, req: async () => ({ method: 'PUT', path: '/api/settings/business', json: { timeZone: tz[tzi++ % tz.length] } }) },
  'events.stream': { ok: 200, req: async () => ({ method: 'GET', path: '/api/events', stream: true }) },
  'me.get': { ok: 200, req: async () => ({ method: 'GET', path: '/api/me' }) },
  'me.update': { ok: 200, req: async () => ({ method: 'PATCH', path: '/api/me', json: { phone: '876 555 0100' } }) },
  'me.password': {
    ok: 200,
    stepUp: true,
    use: { owner: throwawayOwner, other_owner: throwawayOwner },
    req: async () => {
      const next = `kites fly over the harbour ${randomBytes(3).toString('hex')}`;
      passwordsUsed.add(next);
      return { method: 'POST', path: '/api/me/password', json: { currentPassword: PASSWORD, newPassword: next } };
    },
  },
  'me.email': { ok: 202, stepUp: true, req: async () => ({ method: 'POST', path: '/api/me/email', json: { newEmail: `moved.${randomBytes(5).toString('hex')}@harbour.test` } }) },
  'me.sessions': { ok: 200, req: async () => ({ method: 'GET', path: '/api/me/sessions' }) },
  'me.session_end': {
    ok: 204,
    // The owner ends another of A's own devices; B, given A's own session id, gets the same 404 as a made-up id.
    expect: { other_owner: [404, 'not_found'] },
    req: async (level) => {
      let id;
      if (level === 'owner') id = await refOf((await freshSignIn(cur.A)).token);
      else id = await refOf(cur.A.token);
      return { method: 'DELETE', path: `/api/me/sessions/${id}`, json: {} };
    },
  },
  'me.sessions_end_others': { ok: 204, use: { owner: throwawayOwner, other_owner: throwawayOwner }, req: async () => ({ method: 'DELETE', path: '/api/me/sessions', json: {} }) },
  'help.guide': { ok: 200, req: async () => ({ method: 'GET', path: '/api/help/guide' }) },
  'help.search': { ok: 200, req: async () => ({ method: 'GET', path: '/api/help/search?q=logo' }) },
  'csp.report': {
    ok: 204,
    req: async () => ({
      method: 'POST', path: '/api/csp-report', headers: { 'Content-Type': 'application/csp-report' },
      body: JSON.stringify({ 'csp-report': { 'document-uri': `${t.origin}/home`, 'violated-directive': 'img-src', 'blocked-uri': 'https://elsewhere.test/x.png' } }),
    }),
  },
};

const caller = (level) => ({ none: {}, restricted: cur.R, owner: cur.A, other_owner: cur.B })[level];
const asPair = (e) => (Array.isArray(e) ? e : [e, null]);

// Walks every route as every caller. check: assert each answer. → [{ where, res }]
async function walk({ check }) {
  const out = [];
  for (const route of ROUTES) {
    const row = ROWS[route.name];
    if (check) assert.ok(row, `the matrix has no row for ${route.name}: add one`);
    if (!row) continue;
    const expect = { ...defaults(route, row.ok), ...(row.expect || {}) };
    for (const level of LEVELS) {
      let who = caller(level);
      if (row.use?.[level]) who = await row.use[level]();
      if (row.stepUp && (level === 'owner' || level === 'other_owner')) await ensureFresh(who);
      const rq = await row.req(level, who);
      const before = level === 'other_owner' && route.auth !== 'public' ? await aState() : null;
      const res = await call(who, rq.method, rq.path, rq);
      const where = `${route.name} as ${level}`;
      out.push({ where, res });
      if (!check) continue;
      const [status, error] = asPair(expect[level]);
      const preview = /^image\//.test(res.headers['content-type'] || '') ? '[a picture]' : String(res.text).slice(0, 200);
      assert.equal(res.status, status, `${where}: ${res.status} ${preview}`);
      if (error) {
        assert.equal(res.json?.error, error, `${where}: error code`);
        assert.equal(res.json?.requestId?.length > 0, true, `${where}: request id`);
      }
      if (status === 401) assert.equal(res.json.message, MESSAGES.signed_out, where);
      if (before !== null) assert.equal(await aState(), before, `${where}: the call changed something of the first business`);
    }
  }
  return out;
}

test('api.matrix_every_route_every_level', async () => {
  const names = new Set(ROUTES.map((r) => r.name));
  assert.deepEqual(Object.keys(ROWS).filter((n) => !names.has(n)), [], 'rows for routes that no longer exist');
  cur = await newCallers();
  const answers = await walk({ check: true });
  recorded.push(...answers);
  assert.equal(answers.length, ROUTES.length * LEVELS.length);
  // The first business's main caller is still signed in and its brand is its own after everything B did.
  assert.equal((await session(t, cur.A.token)).status, 200);
  assert.equal((await session(t, cur.A.token)).json.business.name, 'Harbour Lights Cafe');
});

// ---- The leak crawl ------------------------------------------------------------------------------------------------
// Each secret in the forms the code could write it. With windows (the default), any 16 characters of a form count as
// a find, so a secret cut short or sliced from the middle is still caught. Searched whole only: the passwords (the
// password hint's example sentence starts like the test password) and stored hashes (a session's opaque id in My
// account is the first 8 bytes of its token hash).
const WINDOW = 16;
function forms(value) {
  const out = new Set();
  if (Buffer.isBuffer(value)) {
    const b64 = value.toString('base64');
    for (const f of [b64, b64.replace(/=+$/, ''), value.toString('base64url'), value.toString('hex'), value.toString('hex').toUpperCase()]) out.add(f);
    out.add(value.toString('latin1'));   // the raw bytes (answers are searched as latin1, byte for byte)
  } else {
    for (const f of [value, encodeURIComponent(value), Buffer.from(value, 'utf8').toString('base64').replace(/=+$/, '')]) out.add(f);
  }
  return [...out].filter((f) => f.length >= WINDOW);
}
const needle = (what, value, { windows = true } = {}) => forms(value).map((text) => ({ what, text, windows }));
const whole = { windows: false };

function configNeedles() {
  return [
    ...needle('CRM_DATA_KEYS', CANARY.dataKey), ...needle('CRM_HMAC_KEY', CANARY.hmacKey), ...needle('CRM_DB_ASSERT_KEY', CANARY.assertKey),
    ...needle('MAIL_WEBHOOK_SECRET', CANARY.webhookSecret), ...needle('DATABASE_URL password', CANARY.webPassword),
    ...needle('JOBS_DATABASE_URL password', CANARY.jobsPassword),
    ...SUBKEYS.flatMap(([p, k]) => needle(`data subkey ${p}`, k)),
    { what: 'the canary marker', text: 'LEAK-CANARY', windows: false },
  ];
}
async function personalNeedles() {
  const out = [];
  for (const p of passwordsUsed) out.push(...needle('a password', p, whole));
  for (const tok of tokensSeen) out.push(...needle('a session or device token', tok));
  for (const r of (await su.query('SELECT password_enc FROM crm.users WHERE password_enc IS NOT NULL')).rows) out.push(...needle('a sealed password hash', r.password_enc));
  for (const r of (await su.query('SELECT token_hash FROM crm.sessions')).rows) out.push(...needle('a session token hash', r.token_hash, whole));
  for (const r of (await su.query('SELECT code_hmac FROM crm.email_codes')).rows) out.push(...needle('an email code hash', r.code_hmac, whole));
  for (const r of (await su.query('SELECT token_hash FROM crm.password_reset_tokens')).rows) out.push(...needle('a reset link hash', r.token_hash, whole));
  return out;
}

// haystacks: [{ where, text }] (latin1 text); → ["where: what"]. One pass per haystack for the windows (every 16
// characters of it looked up in a set), plus a plain search for the needles searched whole.
function search(haystacks, needles) {
  const grams = new Map();
  const plain = [];
  for (const n of needles) {
    if (!n.windows) { plain.push(n); continue; }
    for (let i = 0; i + WINDOW <= n.text.length; i++) grams.set(n.text.slice(i, i + WINDOW), n.what);
  }
  const hits = new Set();
  for (const h of haystacks) {
    const text = h.text;
    for (let i = 0; i + WINDOW <= text.length; i++) {
      const what = grams.get(text.slice(i, i + WINDOW));
      if (what) { hits.add(`${h.where}: ${what}`); break; }
    }
    for (const n of plain) if (text.includes(n.text)) hits.add(`${h.where}: ${n.what}`);
  }
  return [...hits];
}
const asText = (res) => (Buffer.isBuffer(res.body) ? res.body.toString('latin1') : String(res.text ?? ''));
function haystacksOf(where, res) {
  const headers = { ...res.headers };
  const setCookie = [].concat(headers['set-cookie'] || []).join('\n');
  delete headers['set-cookie'];
  return {
    answer: [{ where: `${where} (body)`, text: asText(res) }, { where: `${where} (headers)`, text: JSON.stringify(headers) }],
    cookies: [{ where: `${where} (Set-Cookie)`, text: setCookie }],
  };
}

// An API route's path with the first business's ids filled in (no side effects).
async function fillPath(route) {
  const b = await aBrand();
  let p = route.path.replace(':link', b.signin_link).replace(':hash', b.logo_hash || '0123456789abcdef').replace(':size', '192')
    .replace(':id', '0123456789abcdef');
  if (route.query) p += '?q=logo';
  return p;
}

test('secrets.leak_crawl', async () => {
  // Its own walk of every route as every caller (new callers, so it does not depend on the matrix having finished),
  // plus every answer the matrix saw.
  cur = await newCallers();
  const answers = await walk({ check: false });
  answers.push(...recorded);
  const extra = [];
  const get = async (who, path, headers = {}) => { const res = await call(who, 'GET', path, { headers }); extra.push({ where: `GET ${path} as ${who.level}`, res }); return res; };

  // The live-events stream, with a brand change delivered on it.
  await ensureFresh(cur.A);
  const stream = await openStream(t, cur.A.token);
  assert.equal(stream.status, 200);
  await stream.next('hello', 5000);
  assert.equal((await call(cur.A, 'PUT', '/api/brand', { json: { accentColor: '#1d4ed8', accentSource: 'chosen' } })).status, 200);
  await stream.next('brand', 5000);
  stream.close();
  extra.push({ where: 'the live-events stream', res: { headers: stream.headers, text: stream.raw() } });

  // Every static file, the shell of every page and the 404 page, as every caller.
  const files = [...t.app.deps.staticFiles.files.keys()];
  assert.ok(files.length >= 30, `${files.length} static files`);
  const pages = ROUTES.filter((r) => r.kind === 'page' && !r.path.includes(':')).map((r) => r.path);
  for (const level of LEVELS) {
    const who = { ...caller(level), level };
    for (const f of files) assert.equal((await get(who, `/v/${build}/${f}`)).status, 200, f);
    for (const p of pages) await get(who, p, HTML);
    await get(who, '/no-such-page', HTML);
    await get(who, '/api/no-such-route');
    await get(who, `/v/${build}/../server/config.js`);
    await get(who, `/v/${build}/../.env.example`);
  }

  // Refusals of every kind, from every API route: a broken body, an unknown field, the wrong type, a bad CSRF value,
  // a query nobody declared.
  for (const route of ROUTES.filter((r) => r.kind === 'api')) {
    const path = await fillPath(route);
    for (const level of LEVELS) {
      const who = caller(level);
      const cookie = who.token ? cookieHeader(who.token) : undefined;
      const variants = route.method === 'GET'
        ? [{ path: `${path}${path.includes('?') ? '&' : '?'}debug=1` }]
        : [
          { body: '{"broken": ', headers: { 'Content-Type': 'application/json' } },
          { body: JSON.stringify({ unexpected: 'field', password: PASSWORD }), headers: { 'Content-Type': 'application/json' } },
          { body: 'a=b', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
          { body: '{}', headers: { 'Content-Type': 'application/json' }, csrf: 'not-the-token' },
        ];
      for (const v of variants) {
        const res = await t.request(route.method, v.path || path, { body: v.body, headers: { ...fromIp(nextIp()), ...(v.headers || {}) }, cookie, csrf: v.csrf ?? who.csrf });
        noteTokens(res);
        assert.ok(res.status < 500, `${route.name} as ${level}: ${res.status} ${res.text.slice(0, 120)}`);
        extra.push({ where: `${route.name} refused as ${level}`, res });
      }
    }
  }

  const all = [...answers, ...extra];
  const config = configNeedles();
  const personal = await personalNeedles();
  assert.ok(tokensSeen.size >= 10, `${tokensSeen.size} tokens collected`);

  // The search works: planted copies are found, and a token handed out is seen in the Set-Cookie that carried it.
  assert.ok(search([{ where: 'planted', text: `x${CANARY.hmacKey.toString('hex')}y` }], config).length > 0);
  assert.ok(search([{ where: 'planted', text: `x${SUBKEYS[0][1].toString('base64url').slice(9, 27)}y` }], config).length > 0, 'a slice from the middle');
  assert.ok(search([{ where: 'planted', text: CANARY.dataKey.toString('latin1') }], config).length > 0);
  assert.ok(search([{ where: 'planted', text: `{"note":"${PASSWORD}"}` }], personal).length > 0);
  const handedOut = answers.find((x) => x.where === 'auth.sign_in as none');
  assert.ok(handedOut && search(haystacksOf('control', handedOut.res).cookies, personal).length > 0, 'a token in its own Set-Cookie');

  const hits = [];
  for (const { where, res } of all) {
    const h = haystacksOf(where, res);
    hits.push(...search([...h.answer, ...h.cookies], config));
    hits.push(...search(h.answer, personal));
  }
  // The emails (they carry codes and links by design, never a key) and the server's own log lines (never a key, a
  // password or a token).
  const emails = await readOutbox(t.outboxDir);
  assert.ok(emails.length >= 10, `${emails.length} emails`);
  hits.push(...search(emails.map((m, i) => ({ where: `email ${i} (${m.tag})`, text: Buffer.from(JSON.stringify(m), 'utf8').toString('latin1') })), config));
  assert.ok(t.logs.length > 100, `${t.logs.length} log lines`);
  const logText = [{ where: 'the server log', text: Buffer.from(t.logs.map((l) => JSON.stringify(l)).join('\n'), 'utf8').toString('latin1') }];
  hits.push(...search(logText, [...config, ...personal]));
  assert.deepEqual([...new Set(hits)], [], 'secrets found');

  // What was crawled: every route as every caller, and every static file as every caller.
  const seen = new Set(answers.map((x) => x.where));
  for (const r of ROUTES) for (const level of LEVELS) assert.ok(seen.has(`${r.name} as ${level}`), `${r.name} as ${level} was crawled`);
  for (const level of LEVELS) for (const f of files) assert.ok(extra.some((x) => x.where === `GET /v/${build}/${f} as ${level}`), f);
});
