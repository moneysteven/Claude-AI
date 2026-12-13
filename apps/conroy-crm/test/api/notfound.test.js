// api.unknown_paths_identical_404 (PHASE-1-BRIEF.md §5, §9.2): every other path, method or id gets the same 404:
// the same status, headers and body (but for the request id), whether the path is unknown, a known path with the
// wrong method, a file outside public/, a traversal attempt or a declared route not built yet. A browser asking for
// a page gets the one 404 page instead, the same bytes every time.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { NOT_FOUND_CSP } from '../../server/http/static.js';
import { seed, A } from '../rls/seed.js';
import { HANDLERS } from '../../server/http/handlers.js';

let s, t, build;

before(async () => {
  s = await seed();   // two businesses with sign-in links
  t = await startApp({ db: s.db });
  build = t.app.deps.staticFiles.build;
});
after(async () => {
  await t?.close();
  await s?.db.close();
});

// Headers that differ between any two responses for reasons that reveal nothing.
const VARYING = new Set(['date', 'keep-alive', 'connection']);

function fingerprint(r) {
  const headers = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !VARYING.has(k)).sort());
  let body = r.text;
  if (r.json && typeof r.json.requestId === 'string') body = JSON.stringify({ ...r.json, requestId: 'X' });
  return JSON.stringify({ status: r.status, headers, body });
}

test('api.unknown_paths_identical_404', async (t2) => {
  const sessionish = '__Host-crm_s=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const reference = await t.request('GET', '/api/nothing-here');
  assert.equal(reference.status, 404);
  assert.deepEqual(reference.json && Object.keys(reference.json).sort(), ['error', 'message', 'requestId']);
  assert.equal(reference.json.error, 'not_found');
  const ref = fingerprint(reference);

  await t2.test('unknown paths, wrong methods, ids, files outside public/ and traversal: one JSON 404', async () => {
    const cases = [
      ['GET', '/nothing-here'], ['POST', '/nothing-here'], ['GET', '/api'], ['GET', '/api/'],
      ['GET', '/api/session/'], ['GET', '/API/SESSION'], ['GET', '/api/session/extra'], ['PUT', '/api/session'],
      ['DELETE', '/api/brand/logo/x'], ['PATCH', '/api/csp-report'], ['GET', '/api/csp-report'], ['OPTIONS', '/api/session'],
      ['HEAD', '/api/nothing-here'], ['TRACE', '/'], ['GET', '/api/customers'], ['GET', '/api/customers/1'],
      ['GET', '/api/me/sessions/not-a-session-id'], ['DELETE', '/api/me/sessions/0123456789abcdeg'],
      ['GET', '/api/public/brand/nobody-0123456789'], ['GET', '/api/public/brand/..%2f..%2fetc'],
      ['POST', '/healthz'], ['GET', '/healthz/'], ['GET', '/webhooks/mail'], ['POST', '/webhooks/mail'],
      ['GET', '/package.json'], ['GET', '/.env'], ['GET', '/server/config.js'], ['GET', '/docs/SPEC.md'],
      ['GET', '/node_modules/pg/package.json'], ['GET', '/public/index.html'], ['GET', '/index.html'], ['GET', '/404.html'],
      ['GET', '/shared/validate.js'], ['GET', '/css/base.css'],
      ['GET', `/v/${build}`], ['GET', `/v/${build}/`], ['GET', `/v/${build}/index.html`], ['GET', `/v/${build}/404.html`],
      ['GET', `/v/${build}/../server/config.js`], ['GET', `/v/${build}/%2e%2e/server/config.js`],
      ['GET', `/v/${build}/css/%2e%2e%2f%2e%2e%2fpackage.json`], ['GET', `/v/${build}/css/..%5c..%5cpackage.json`],
      ['GET', `/v/${build}/css/base.css%00.js`], ['GET', `/v/${build}/.hidden`], ['GET', `/v/${build}/css/missing.css`],
      ['GET', '/v/000000000000/css/base.css'], ['GET', `/v/${build.toUpperCase()}/css/base.css`], ['GET', '/v/../package.json'],
      ['GET', `/v/${build}/shared/../server/config.js`], ['GET', `/v/${build}/shared/missing.js`],
      ['GET', '/s/nobody-0123456789/logo-0123456789abcdef-512.png'], ['GET', '/s/nobody-0123456789/icon-0123456789abcdef-192.png'],
      ['GET', '/%'], ['GET', '//api//session'], ['GET', `/${'a'.repeat(3000)}`],
      // (A well-formed id that is not yours, with a real session, is in api.other_business_id_is_404.)
    ];
    for (const [method, path] of cases) {
      for (const cookie of [undefined, sessionish]) {
        const r = await t.request(method, path, { cookie });
        if (method === 'HEAD') {
          assert.equal(r.status, 404, `${method} ${path}`);
          continue;
        }
        assert.equal(fingerprint(r), ref, `${method} ${path}${cookie ? ' (with a cookie)' : ''}: ${r.status} ${r.text.slice(0, 120)}`);
      }
    }
  });

  // Every phase-1 route is built (step 8), so this app leaves a few handlers out to show what a declared route
  // without one answers: the same 404, with or without a query and a cookie.
  await t2.test('a declared route that is not built yet: the same JSON 404', async () => {
    const handlers = { ...HANDLERS };
    for (const name of ['settings.get', 'me.sessions', 'me.endSession', 'help.guide']) delete handlers[name];
    const t3 = await startApp({ db: s.db, overrides: { handlers } });
    try {
      const cases = [['GET', '/api/settings/business'], ['GET', '/api/me/sessions'], ['DELETE', '/api/me/sessions/0123456789abcdef'],
        ['GET', '/api/help/guide?tenantId=1']];
      for (const [method, path] of cases) {
        for (const cookie of [undefined, sessionish]) {
          const r = await t3.request(method, path, { cookie });
          assert.equal(fingerprint(r), ref, `${method} ${path}${cookie ? ' (with a cookie)' : ''}: ${r.status} ${r.text.slice(0, 120)}`);
        }
      }
    } finally {
      await t3.close();
    }
  });

  await t2.test('the request id is the only difference, and it is new each time', async () => {
    const a = await t.request('GET', '/api/nothing-here');
    const b = await t.request('GET', '/api/also-nothing');
    assert.notEqual(a.json.requestId, b.json.requestId);
    assert.equal(a.text.length, b.text.length);
    assert.equal(a.headers['content-length'], b.headers['content-length']);
  });

  await t2.test('a browser asking for a page gets the one 404 page, the same bytes every time', async () => {
    const page = (path) => t.request('GET', path, { site: null, headers: { Accept: 'text/html,application/xhtml+xml' } });
    const first = await page('/nothing-here');
    assert.equal(first.status, 404);
    assert.match(first.headers['content-type'], /^text\/html; charset=utf-8$/);
    assert.equal(first.headers['content-security-policy'], NOT_FOUND_CSP);
    assert.equal(first.headers['cache-control'], 'no-store');
    assert.match(first.text, /We couldn.t find that page/);
    assert.ok(!/<script/i.test(first.text));
    const pageRef = fingerprint(first);
    for (const path of ['/settings', '/home/', '/s/nobody-0123456789', '/s/NOT-A-LINK', '/s/', '/s/nobody-0123456789/',
      '/server/config.js', `/v/${build}/../package.json`, '/sign-in/extra', '/account/../../etc/passwd']) {
      const r = await page(path);
      assert.equal(fingerprint(r), pageRef, `${path}: ${r.status}`);
    }
    // Under /api/ a browser still gets JSON, and a page asked for with another method gets the JSON 404.
    assert.equal(fingerprint(await page('/api/nothing-here')), ref);
    assert.equal(fingerprint(await t.request('POST', '/nothing-here', { headers: { Accept: 'text/html' } })), ref);
  });

  await t2.test('an old sign-in link looks exactly like one that never existed', async () => {
    const page = (path) => t.request('GET', path, { site: null, headers: { Accept: 'text/html' } });
    const live = await page('/s/ocean-grill-k7qm3xrt9w');
    assert.equal(live.status, 200, 'the current link opens the branded sign-in page');
    assert.match(live.headers['content-security-policy'], /script-src 'nonce-/);
    // The link is changed (as Make a new link does); the old one is now the 404 page, byte for byte.
    await s.setup("UPDATE crm.tenants SET signin_link = 'ocean-grill-m2b9c4d7e8' WHERE id = $1", [A]);
    const old = await page('/s/ocean-grill-k7qm3xrt9w');
    const never = await page('/s/ocean-grill-zzzzzzzzzz');
    const malformed = await page('/s/Ocean_Grill');
    assert.equal(old.status, 404);
    assert.equal(fingerprint(old), fingerprint(never));
    assert.equal(fingerprint(old), fingerprint(malformed));
    assert.equal((await page('/s/ocean-grill-m2b9c4d7e8')).status, 200, 'the new link works');
    // Its public API answer is the same JSON 404 as any unknown path.
    assert.equal(fingerprint(await t.request('GET', '/api/public/brand/ocean-grill-k7qm3xrt9w')), ref);
  });
});
