// Nothing chooses a business, and "not yours" looks exactly like "missing" (PHASE-1-BRIEF.md §5, §7, §9.2; API.md §0).
//   api.no_route_accepts_tenant_id   no route declares a business or person id, and a body or query naming one is
//                                    refused (400) on every route, before anything happens
//   api.other_business_id_is_404     another business's session, logo or link answers the same 404 as a made-up one
//   api.errors_have_no_detail        an error answer is {error, message, fields?, requestId} with a message from the
//                                    fixed table: no stack, no SQL, no database detail, no echo of what was sent
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { ROUTES } from '../../server/http/routes.js';
import { HANDLERS } from '../../server/http/handlers.js';
import { MESSAGES } from '../../server/http/errors.js';
import { FORBIDDEN_FIELDS } from '../../server/http/schema.js';
import { BUCKETS } from '../../server/http/ratelimit.js';
import { APP_ENV, signUpVerified, signIn, session, send, tenantOf, cookieHeader, nextIp, fromIp, PASSWORD } from '../helpers/flows.js';
import { uploadLogo } from '../helpers/brand.js';
import { writePng, pattern } from '../helpers/png.js';

// Test-only routes whose handlers fail in the ways real code can.
const testRoute = (name, path) => ({
  name, kind: 'api', method: 'GET', path, auth: 'session', perm: null, stepUp: 'none', body: { type: 'none', cap: 0 },
  query: null, input: null, output: null, rate: ['session_global'], audit: [], handler: name,
});
const SECRETISH = 'password=hunter2 at /home/user/app/server/http/server.js:42 SELECT * FROM crm.users';
const TEST_ROUTES = [
  ...ROUTES,
  testRoute('test.throw', '/api/test/throw'),
  testRoute('test.sql', '/api/test/sql'),
  testRoute('test.unique', '/api/test/unique'),
  testRoute('test.too_long', '/api/test/too-long'),
  testRoute('test.guard', '/api/test/guard'),
];
const TEST_HANDLERS = {
  ...HANDLERS,
  'test.throw': () => { throw new Error(SECRETISH); },
  'test.sql': (rq) => rq.db.query('SELECT secret_column FROM crm.no_such_table WHERE email = $1', ['ann@ocean.test']),
  'test.unique': () => {
    const e = new Error('duplicate key value violates unique constraint "users_email_key"');
    Object.assign(e, { code: '23505', detail: 'Key (email_norm)=(ann@ocean.test) already exists.', constraint: 'users_email_key', table: 'users', schema: 'crm' });
    throw e;
  },
  'test.too_long': (rq) => rq.db.query("UPDATE crm.memberships SET phone = repeat('9', 400) WHERE tenant_id = $1 AND user_id = $2", [rq.ctx.tenantId, rq.ctx.userId]),
  'test.guard': (rq) => rq.db.query('TRUNCATE crm.tenants'),
};

let t, su, a, b, ta, tb, build;
before(async () => {
  t = await startApp({ env: APP_ENV, overrides: { routes: TEST_ROUTES, handlers: TEST_HANDLERS } });
  su = await t.db.connect('postgres');
  build = t.app.deps.staticFiles.build;
  a = await signUpVerified(t, { businessName: 'Harbour Lights Cafe' });
  b = await signUpVerified(t, { businessName: 'Kingston Kites' });
  ta = (await tenantOf(su, a.email)).tenant_id;
  tb = (await tenantOf(su, b.email)).tenant_id;
});
after(async () => { await su?.end(); await t?.close(); });

const VARYING = new Set(['date', 'keep-alive', 'connection']);
function fingerprint(r) {
  const headers = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !VARYING.has(k)).sort());
  let body = r.text;
  if (r.json && typeof r.json.requestId === 'string') body = JSON.stringify({ ...r.json, requestId: 'X' });
  return JSON.stringify({ status: r.status, headers, body });
}
const fillPath = (path) => path
  .replace(':link', a.me.business.signinLink).replace(':hash', '0123456789abcdef').replace(':size', '192')
  .replace(':build', build).replace(':id', '0123456789abcdef').replace('/*', '/css/base.css');

test('api.no_route_accepts_tenant_id', async () => {
  // No route declares one.
  const idName = /^(tenant|business|user|person|owner|account)_?id$/i;
  const names = (schema, out = []) => {
    if (!schema || typeof schema !== 'object') return out;
    for (const [k, v] of Object.entries(schema.properties || {})) { out.push(k); names(v, out); }
    if (schema.items) names(schema.items, out);
    return out;
  };
  for (const r of ROUTES) {
    for (const k of [...names(r.input), ...names(r.query)]) assert.ok(!idName.test(k), `${r.name} declares ${k}`);
  }

  const before1 = (await su.query('SELECT id, name, accent_color, time_zone, brand_version FROM crm.tenants WHERE id = ANY($1) ORDER BY id', [[ta, tb]])).rows;
  const bodies = [
    { tenantId: tb }, { businessId: tb }, { userId: tb }, { tenant_id: tb }, { business_id: tb }, { user_id: tb },
    { filters: { userId: tb } }, { list: [{ tenantId: tb }] },
  ];
  let checked = 0;
  // A route with a small per-session limit (3 new codes in 15 minutes, 3 email changes an hour...) counts these tries
  // too, so each try there comes from its own session: the answer must be the refusal, not "too many tries".
  const small = (r) => r.rate.some((k) => k !== 'session_global' && BUCKETS[k].key === 'session' && BUCKETS[k].limit < 50);
  const freshSession = async () => {
    const r = await signIn(t, a.email, PASSWORD, { device: a.device });
    assert.equal(r.res.status, 200);
    return { token: r.token, csrf: (await session(t, r.token)).json.csrfToken };
  };
  for (const r of ROUTES) {
    const path = fillPath(r.path);
    const public1 = r.auth === 'public';
    if (r.body.type === 'json') {
      for (const json of bodies) {
        const who = public1 ? {} : small(r) ? await freshSession() : a;
        const res = await t.request(r.method, path, { json, cookie: who.token ? cookieHeader(who.token) : undefined, csrf: who.csrf, headers: fromIp(nextIp()) });
        assert.equal(res.status, 400, `${r.name} ${JSON.stringify(json)}: ${res.status} ${res.text.slice(0, 160)}`);
        assert.equal(res.json.error, 'invalid_input');
        const field = Object.keys(res.json.fields)[0];
        assert.ok(FORBIDDEN_FIELDS.some((f) => field.split(/[.[]/).includes(f)), `${r.name}: refused for ${field}`);
        checked++;
      }
      // The same, next to fields the route does accept.
      if (r.name === 'settings.business_put' || r.name === 'brand.update' || r.name === 'me.update') {
        const ok = { 'settings.business_put': { timeZone: 'America/Toronto' }, 'brand.update': { name: 'Taken Over' }, 'me.update': { fullName: 'Taken Over' } }[r.name];
        const res = await send(t, a, r.method, path, { ...ok, tenantId: tb });
        assert.equal(res.status, 400, r.name);
      }
    }
    if (r.kind === 'api' && r.method === 'GET') {
      const who = public1 ? {} : a;
      for (const key of ['tenantId', 'businessId', 'userId']) {
        const res = await t.request('GET', `${path}${path.includes('?') ? '&' : '?'}${key}=${tb}`, { cookie: who.token ? cookieHeader(who.token) : undefined, headers: fromIp(nextIp()) });
        assert.equal(res.status, 400, `${r.name} ?${key}: ${res.status} ${res.text.slice(0, 120)}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 150, `${checked} requests refused`);
  const after1 = (await su.query('SELECT id, name, accent_color, time_zone, brand_version FROM crm.tenants WHERE id = ANY($1) ORDER BY id', [[ta, tb]])).rows;
  assert.deepEqual(after1, before1, 'neither business changed');
});

test('api.other_business_id_is_404', async () => {
  // B's logo, as A: the same 404 as a logo that never existed. As B, it is there.
  const up = await uploadLogo(t, b, writePng(pattern(96, 48), 96, 48));
  assert.equal(up.status, 200, up.text);
  const bHash = up.json.logoHash;
  const asB = await t.request('GET', `/api/brand/logo-${bHash}-192.png`, { cookie: cookieHeader(b.token), headers: fromIp(nextIp()) });
  assert.equal(asB.status, 200);
  const theirs = await t.request('GET', `/api/brand/logo-${bHash}-192.png`, { cookie: cookieHeader(a.token), headers: fromIp(nextIp()) });
  const none = await t.request('GET', '/api/brand/logo-0123456789abcdef-192.png', { cookie: cookieHeader(a.token), headers: fromIp(nextIp()) });
  assert.equal(theirs.status, 404);
  assert.equal(fingerprint(theirs), fingerprint(none));

  // B's logo through A's public sign-in link: the one 404 page, as for a made-up one.
  const aLink = a.me.business.signinLink;
  const bLink = b.me.business.signinLink;
  assert.equal((await t.request('GET', `/s/${bLink}/logo-${bHash}-192.png`, { headers: fromIp(nextIp()) })).status, 200);
  const mixed = await t.request('GET', `/s/${aLink}/logo-${bHash}-192.png`, { headers: fromIp(nextIp()) });
  const madeUp = await t.request('GET', `/s/${aLink}/logo-0123456789abcdef-192.png`, { headers: fromIp(nextIp()) });
  assert.equal(mixed.status, 404);
  assert.equal(fingerprint(mixed), fingerprint(madeUp));

  // B's session, ended by A: the same 404 as a made-up session; B stays signed in.
  const bRef = (await su.query("SELECT encode(substring(token_hash FROM 1 FOR 8), 'hex') AS r FROM crm.sessions WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [b.token])).rows[0].r;
  const endTheirs = await send(t, a, 'DELETE', `/api/me/sessions/${bRef}`, {});
  const endNone = await send(t, a, 'DELETE', '/api/me/sessions/0123456789abcdef', {});
  assert.equal(endTheirs.status, 404);
  assert.equal(fingerprint(endTheirs), fingerprint(endNone));
  assert.equal((await session(t, b.token)).status, 200);

  // Nothing of B's shows in A's lists.
  const mine = await t.request('GET', '/api/me/sessions', { cookie: cookieHeader(a.token), headers: fromIp(nextIp()) });
  assert.ok(!mine.json.items.some((i) => i.id === bRef));
  const brandA = await t.request('GET', '/api/brand', { cookie: cookieHeader(a.token), headers: fromIp(nextIp()) });
  assert.notEqual(brandA.json.logoHash, bHash);
  // A second sign-in of A's own owner never lands in B.
  const again = await signIn(t, a.email, PASSWORD);
  assert.equal((await session(t, again.token)).json.business.name, 'Harbour Lights Cafe');
});

test('api.errors_have_no_detail', async () => {
  const FORBIDDEN_TEXT = ['hunter2', '/home/', 'server.js', 'SELECT', 'select ', 'crm.', 'relation', 'no_such_table', 'secret_column',
    'ann@ocean.test', 'Key (', 'constraint', 'users_email_key', 'stack', 'Error:', ' at ', 'duplicate', 'violates', 'pg_', 'postgres'];
  const clean = (res, what) => {
    assert.match(res.headers['content-type'], /^application\/json; charset=utf-8$/, what);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers.server, undefined);
    const keys = Object.keys(res.json);
    assert.ok(keys.every((k) => ['error', 'message', 'fields', 'requestId'].includes(k)), `${what}: ${keys}`);
    assert.equal(res.json.requestId, res.json.requestId.replace(/[^0-9a-f]/g, ''), `${what}: request id`);
    for (const x of FORBIDDEN_TEXT) assert.ok(!res.text.includes(x), `${what}: the answer holds "${x}": ${res.text}`);
  };
  const call = (path) => t.request('GET', path, { cookie: cookieHeader(a.token), headers: fromIp(nextIp()) });

  // Code that throws, SQL that fails, a database refusal with its detail, a value too long, a guard.
  const cases = [
    ['/api/test/throw', 500, 'server_error'],
    ['/api/test/sql', 500, 'server_error'],
    ['/api/test/unique', 409, 'conflict'],
    ['/api/test/too-long', 400, 'invalid_input'],
    ['/api/test/guard', 403, null],
  ];
  for (const [path, status, code] of cases) {
    const res = await call(path);
    assert.equal(res.status, status, `${path}: ${res.text}`);
    if (code) assert.equal(res.json.error, code);
    assert.equal(res.json.message, MESSAGES[res.json.error], `${path}: the message comes from the fixed table`);
    assert.equal(res.json.fields, undefined, `${path}: no fields from the database`);
    clean(res, path);
  }
  // The operator's log has the detail, under the same request id; the person sees none of it.
  const boom = await call('/api/test/throw');
  assert.ok(t.logs.some((l) => JSON.stringify(l).includes(boom.json.requestId)), 'the log line carries the request id');

  // Requests the server refuses: no parser message, no echo of the value.
  const bad = [
    await t.request('POST', '/api/me/email', { body: '{"newEmail": "x@', headers: { 'Content-Type': 'application/json', ...fromIp(nextIp()) }, cookie: cookieHeader(a.token), csrf: a.csrf }),
    await send(t, a, 'POST', '/api/me/email', { newEmail: '<script>alert(1)</script>' }),
    await send(t, a, 'PATCH', '/api/me', { fullName: 'x'.repeat(500) }),
    await t.request('POST', '/api/me/email', { body: 'newEmail=x', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...fromIp(nextIp()) }, cookie: cookieHeader(a.token), csrf: a.csrf }),
    await t.request('GET', '/api/me', { headers: fromIp(nextIp()) }),
    await t.request('GET', '/api/me', { cookie: '__Host-crm_s=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', headers: fromIp(nextIp()) }),
    await t.request('POST', '/api/me/email', { json: { newEmail: 'z@harbour.test' }, cookie: cookieHeader(a.token), csrf: 'not-the-token', headers: fromIp(nextIp()) }),
  ];
  for (const res of bad) {
    assert.ok(res.status >= 400 && res.status < 500, `${res.status} ${res.text}`);
    assert.equal(res.json.message, MESSAGES[res.json.error]);
    clean(res, `${res.status} ${res.json.error}`);
    assert.ok(!res.text.includes('<script>') && !res.text.includes('xxxxxxxxxx') && !res.text.includes('Unexpected'), res.text);
  }
  assert.equal(bad[1].json.fields.newEmail, 'format', 'a reason code, not the value');
});
