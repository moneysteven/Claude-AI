// csrf.* (PHASE-1-BRIEF.md §7.3, §9.2): the origin gate on every /api call and the X-CRM-CSRF token on signed-in
// state changes, through the real pipeline with a real session (made by the database's own create_session in the
// seed). The route handlers used here are stand-ins (step 3 and later build the real ones); what is tested is that
// a refused request never reaches its handler. No CORS header is ever sent.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { seed, U } from '../rls/seed.js';
import { HANDLERS } from '../../server/http/handlers.js';
import { reply } from '../../server/http/server.js';
import { csrfToken } from '../../server/http/csrf.js';

let s, t, cookieAnn, cookieBob, tokenAnn, tokenBob;
const calls = [];
const handlers = {
  ...HANDLERS,
  'me.update': (rq) => { calls.push(['me.update', rq.ctx.userId]); return reply.empty(204); },
  'me.get': (rq) => { calls.push(['me.get', rq.ctx.userId]); return reply.empty(204); },
  'auth.forgot': () => { calls.push(['auth.forgot']); return { ok: true }; },
};

before(async () => {
  s = await seed();
  t = await startApp({ db: s.db, overrides: { handlers } });
  const key = t.app.config.secrets.hmacKey;
  cookieAnn = `__Host-crm_s=${s.tok.ann}`;
  cookieBob = `__Host-crm_s=${s.tok.bob}`;
  tokenAnn = csrfToken(key, s.tok.ann);
  tokenBob = csrfToken(key, s.tok.bob);
});
after(async () => {
  await t?.close();
  await s?.db.close();
});

const patchMe = (opts = {}) => t.request('PATCH', '/api/me', { json: { fullName: 'Ann' }, cookie: cookieAnn, csrf: tokenAnn, ...opts });

function refusedCsrf(r, label) {
  assert.equal(r.status, 403, `${label}: ${r.status} ${r.text}`);
  assert.equal(r.json.error, 'csrf', label);
  assert.equal(r.json.message, 'This request was refused to keep your account safe. Please reload the page and try again.');
}

test('csrf.cross_site_rejected', async () => {
  // The same request is accepted from the app's own pages ...
  calls.length = 0;
  assert.equal((await patchMe()).status, 204);
  assert.deepEqual(calls, [['me.update', U.ANN]], 'the handler ran as Ann');
  calls.length = 0;
  // ... and refused from anywhere else, whatever else it carries, for reads as well as changes.
  for (const site of ['cross-site', 'same-site', 'none', 'garbage']) {
    refusedCsrf(await patchMe({ site }), `PATCH from ${site}`);
    refusedCsrf(await t.request('GET', '/api/me', { cookie: cookieAnn, site }), `GET from ${site}`);
    refusedCsrf(await t.request('POST', '/api/auth/forgot', { json: { email: 'ann@ocean.test' }, site }), `public POST from ${site}`);
  }
  assert.deepEqual(calls, [], 'no refused request reached a handler');
});

test('csrf.wrong_origin_rejected', async () => {
  calls.length = 0;
  for (const origin of ['https://evil.example', 'null', `${t.origin}.evil.example`, t.origin.replace('http:', 'https:'), `${t.origin}/`]) {
    refusedCsrf(await patchMe({ site: null, headers: { Origin: origin } }), `Origin ${origin}`);
    refusedCsrf(await patchMe({ headers: { Origin: origin } }), `same-origin fetch metadata but Origin ${origin}`);
  }
  // A state change with neither Sec-Fetch-Site nor Origin is refused; a read without them (an old browser) is not.
  refusedCsrf(await patchMe({ site: null }), 'no Sec-Fetch-Site and no Origin');
  refusedCsrf(await t.request('POST', '/api/auth/forgot', { json: { email: 'ann@ocean.test' }, site: null }), 'public POST with neither');
  assert.deepEqual(calls, []);
  assert.equal((await t.request('GET', '/api/me', { cookie: cookieAnn, site: null })).status, 204);
  // The right Origin alone is enough for the gate (browsers that do not send fetch metadata).
  assert.equal((await patchMe({ site: null, headers: { Origin: t.origin } })).status, 204);
  // A public POST must also be JSON, so an HTML form can never send one.
  const form = await t.request('POST', '/api/auth/forgot', { body: 'email=ann%40ocean.test', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal(form.status, 415);
});

test('csrf.missing_token_rejected', async () => {
  calls.length = 0;
  refusedCsrf(await patchMe({ csrf: undefined }), 'no token');
  refusedCsrf(await patchMe({ csrf: '' }), 'empty token');
  refusedCsrf(await patchMe({ csrf: tokenAnn.slice(0, -1) }), 'short token');
  refusedCsrf(await patchMe({ csrf: `${tokenAnn.slice(0, -1)}${tokenAnn.endsWith('0') ? '1' : '0'}` }), 'one character changed');
  refusedCsrf(await patchMe({ csrf: tokenAnn.toUpperCase() }), 'different case');
  refusedCsrf(await patchMe({ csrf: tokenBob }), 'another session\'s token');
  refusedCsrf(await patchMe({ cookie: cookieBob }), 'token of another session for this cookie');
  assert.deepEqual(calls, [], 'no refused request reached a handler');
  // The token is HMAC(CRM_HMAC_KEY, "csrf|" + SHA-256 of the cookie): one per session, the same on every call.
  assert.equal((await patchMe()).status, 204);
  assert.equal((await patchMe({ cookie: cookieBob, csrf: tokenBob })).status, 204);
  assert.match(tokenAnn, /^[0-9a-f]{64}$/);
  assert.notEqual(tokenAnn, tokenBob);
  // Reads do not need it.
  assert.equal((await t.request('GET', '/api/me', { cookie: cookieAnn })).status, 204);
  // Without a session the answer is "signed out", not a CSRF refusal, so nothing about tokens is revealed.
  const out = await t.request('PATCH', '/api/me', { json: { fullName: 'Ann' } });
  assert.equal(out.status, 401);
});

test('csrf.no_cors_headers', async () => {
  const evil = 'https://evil.example';
  const responses = [
    await t.request('OPTIONS', '/api/me', { site: null, headers: { Origin: evil, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'x-crm-csrf, content-type' } }),
    await t.request('OPTIONS', '/api/auth/forgot', { site: null, headers: { Origin: evil, 'Access-Control-Request-Method': 'POST' } }),
    await t.request('GET', '/api/me', { cookie: cookieAnn, site: 'cross-site', headers: { Origin: evil } }),
    await t.request('GET', '/api/me', { cookie: cookieAnn }),
    await t.request('GET', '/healthz', { site: null, headers: { Origin: evil } }),
    await t.request('GET', '/', { site: null, headers: { Origin: evil } }),
    await t.request('POST', '/api/csp-report', { site: null, headers: { Origin: evil, 'Content-Type': 'application/csp-report' }, body: '{}' }),
  ];
  assert.equal(responses[0].status, 404, 'a preflight is just an unknown method');
  for (const r of responses) {
    for (const h of Object.keys(r.headers)) assert.ok(!h.startsWith('access-control-'), `${h} sent`);
    assert.notEqual(r.headers.vary, 'Origin');
  }
});
