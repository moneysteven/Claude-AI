// headers.* (PHASE-1-BRIEF.md §7.6, §9.2): the security headers on every response, errors and refusals included; the
// HTML shell's per-response nonce CSP with Trusted Types; no-store on HTML and API answers.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { startApp } from '../helpers/app.js';
import { HANDLERS } from '../../server/http/handlers.js';
import { BASE_HEADERS, LOCKED_CSP, htmlCsp } from '../../server/http/headers.js';
import { NOT_FOUND_CSP } from '../../server/http/static.js';

let t, build;

// A signed-in route with a stand-in handler, so the session refusals (401) can be seen before step 3 builds it.
const handlers = { ...HANDLERS, 'session.get': () => ({}) };

before(async () => {
  t = await startApp({ overrides: { handlers } });
  build = t.app.deps.staticFiles.build;
});
after(async () => { await t?.close(); });

const PAGES = ['/', '/home', '/settings/business', '/account', '/help', '/sign-up', '/sign-in', '/reset', '/email-change'];
const cspReport = (extra = {}) => ({ 'csp-report': { 'document-uri': `${t.origin}/home`, 'violated-directive': 'script-src', 'blocked-uri': 'https://evil.example/x.js', ...extra } });
const postReport = (body, headers = {}, site = 'same-origin') => t.request('POST', '/api/csp-report', {
  body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'Content-Type': 'application/csp-report', ...headers }, site,
});

// Sends raw bytes and returns the parsed status line and headers of whatever comes back.
function rawSocket(text) {
  const u = new URL(t.url);
  return new Promise((resolve, reject) => {
    const sock = net.connect(Number(u.port), '127.0.0.1');
    const chunks = [];
    sock.on('data', (c) => chunks.push(c));
    sock.on('error', (e) => (chunks.length ? null : reject(e)));
    sock.on('close', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const [head, ...rest] = raw.split('\r\n\r\n');
      const [statusLine, ...lines] = head.split('\r\n');
      const headers = {};
      for (const l of lines) { const i = l.indexOf(':'); headers[l.slice(0, i).toLowerCase()] = l.slice(i + 1).trim(); }
      resolve({ status: Number(statusLine.split(' ')[1]), headers, text: rest.join('\r\n\r\n') });
    });
    sock.setTimeout(10_000, () => sock.destroy());
    sock.end(text);
  });
}

function checkBase(r, label) {
  for (const [k, v] of Object.entries(BASE_HEADERS)) {
    assert.equal(r.headers[k.toLowerCase()], v, `${label}: ${k}`);
  }
  assert.equal(r.headers['strict-transport-security'], 'max-age=63072000; includeSubDomains; preload', label);
  assert.match(r.headers['permissions-policy'], /(^|, )camera=\(self\)(,|$)/, label);
  for (const feature of ['geolocation', 'microphone', 'payment', 'usb']) {
    assert.match(r.headers['permissions-policy'], new RegExp(`(^|, )${feature}=\\(\\)(,|$)`), `${label}: ${feature} denied`);
  }
  assert.ok(r.headers['content-security-policy'], `${label}: a CSP`);
  assert.match(String(r.headers['x-crm-brand-version']), /^\d+$/, `${label}: X-CRM-Brand-Version`);
  for (const h of Object.keys(r.headers)) {
    assert.ok(!h.startsWith('access-control-'), `${label}: CORS header ${h}`);
  }
  assert.equal(r.headers['x-powered-by'], undefined, label);
  assert.equal(r.headers.server, undefined, label);
}

test('headers.present_on_every_response', async () => {
  const seen = new Map();
  const add = (label, r, status) => { assert.equal(r.status, status, `${label}: status ${r.status} ${r.text.slice(0, 200)}`); seen.set(label, r); };

  add('health', await t.request('GET', '/healthz'), 200);
  add('shell', await t.request('GET', '/', { site: null, headers: { Accept: 'text/html' } }), 200);
  add('static file', await t.request('GET', `/v/${build}/css/base.css`, { site: null }), 200);
  add('csp report', await postReport(cspReport()), 204);
  add('bad json', await postReport('{"csp-report": '), 400);
  add('cross-site post', await postReport(cspReport(), {}, 'cross-site'), 403);
  add('wrong origin', await t.request('POST', '/api/csp-report', { site: null, headers: { Origin: 'https://evil.example', 'Content-Type': 'application/csp-report' }, body: '{}' }), 403);
  add('no session', await t.request('GET', '/api/session'), 401);
  const ended = await t.request('GET', '/api/session', { cookie: '__Host-crm_s=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' });
  add('unknown session', ended, 401);
  assert.match(String(ended.headers['set-cookie']), /__Host-crm_s=;/, 'an unknown cookie is cleared');
  add('unknown api path', await t.request('GET', '/api/nothing-here'), 404);
  add('unknown page', await t.request('GET', '/nothing-here', { site: null, headers: { Accept: 'text/html' } }), 404);
  add('unknown sign-in link', await t.request('GET', '/s/nobody-0123456789', { site: null, headers: { Accept: 'text/html' } }), 404);
  add('wrong build', await t.request('GET', '/v/000000000000/css/base.css', { site: null }), 404);
  add('too large', await postReport(JSON.stringify({ x: 'a'.repeat(20_000) })), 413);
  add('wrong type', await postReport(cspReport(), { 'Content-Type': 'text/plain' }), 415);
  add('headers over 16 KB', await rawSocket(`GET /healthz HTTP/1.1\r\nHost: localhost\r\nX-Big: ${'a'.repeat(17_000)}\r\n\r\n`), 431);
  add('broken request', await rawSocket('NOT A REQUEST\r\n\r\n'), 400);

  // The address bucket for CSP reports is 20 a minute: the next ones are refused, with the same headers.
  let r;
  for (let i = 0; i < 25; i++) {
    r = await postReport(cspReport());
    if (r.status === 429) break;
  }
  add('too many', r, 429);
  assert.match(String(r.headers['retry-after']), /^\d+$/);

  for (const [label, res] of seen) checkBase(res, label);
  // Error bodies carry a plain message and a request id only.
  for (const label of ['bad json', 'cross-site post', 'no session', 'unknown api path', 'too large', 'wrong type', 'headers over 16 KB', 'too many']) {
    const res = seen.get(label);
    const body = res.json || JSON.parse(res.text);
    assert.deepEqual(Object.keys(body).sort(), ['error', 'message', 'requestId'], label);
  }
});

test('headers.csp_nonce_and_trusted_types', async () => {
  const nonces = new Set();
  for (const path of PAGES) {
    const r = await t.request('GET', path, { site: null, headers: { Accept: 'text/html' } });
    assert.equal(r.status, 200, path);
    assert.match(r.headers['content-type'], /^text\/html; charset=utf-8$/);
    const csp = r.headers['content-security-policy'];
    const m = /script-src 'nonce-([A-Za-z0-9+/=]+)' 'strict-dynamic'/.exec(csp);
    assert.ok(m, `${path}: nonce in the CSP`);
    const nonce = m[1];
    assert.ok(Buffer.from(nonce, 'base64').length >= 16, 'the nonce has at least 128 random bits');
    assert.ok(!nonces.has(nonce), 'a new nonce on every response');
    nonces.add(nonce);
    assert.equal(csp, htmlCsp(nonce), `${path}: the exact policy`);
    for (const d of ["default-src 'none'", "style-src 'self'", "img-src 'self' data: blob:", "connect-src 'self'",
      "manifest-src 'self'", "font-src 'self'", "form-action 'self'", "frame-ancestors 'none'", "base-uri 'none'",
      "object-src 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'", 'report-uri /api/csp-report']) {
      assert.ok(csp.split('; ').includes(d), `${path}: ${d}`);
    }
    assert.ok(!/unsafe-inline|unsafe-eval|\*/.test(csp), `${path}: nothing unsafe`);
    // Every script tag carries this response's nonce, every script is a file (no inline code), and no element has
    // an inline event handler or inline style.
    const scripts = [...r.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    assert.ok(scripts.length >= 1, `${path}: the shell loads its script`);
    for (const [, attrs, inner] of scripts) {
      assert.match(attrs, new RegExp(`nonce="${nonce.replace(/[+/=]/g, (c) => `\\${c}`)}"`));
      assert.match(attrs, /src="\/v\/[0-9a-f]{12}\//);
      assert.equal(inner.trim(), '', 'no inline script');
    }
    assert.ok(!/\son[a-z]+\s*=/i.test(r.text), `${path}: no inline event handler`);
    assert.ok(!/\sstyle\s*=/i.test(r.text), `${path}: no inline style`);
    // No data in the shell: apart from the nonce, every page is the same bytes. The one exception is /sign-up, the
    // only page allowed to show the product name (PHASE-1-BRIEF.md §1, UI.md §2): its shell adds exactly one line,
    // <meta name="crm-product" content="<APP_NAME>">, which its small print reads. No other page carries it.
    const plain = (await t.request('GET', '/', { site: null })).text.replace(/nonce="[^"]+"/g, 'nonce="N"');
    const productLine = `<meta name="crm-product" content="${t.app.deps.config.appName}">\n`;
    const expected = path === '/sign-up' ? plain.replace('</head>', `${productLine}</head>`) : plain;
    assert.equal(r.text.replaceAll(nonce, 'N'), expected, path);
    if (path !== '/sign-up') assert.ok(!r.text.includes('crm-product'), `${path}: no product name`);
  }
  // Everything that is not the shell may run nothing.
  const json = await t.request('GET', '/api/nothing-here');
  assert.equal(json.headers['content-security-policy'], LOCKED_CSP);
  assert.match(LOCKED_CSP, /default-src 'none'/);
  assert.match(LOCKED_CSP, /sandbox/);
  const css = await t.request('GET', `/v/${build}/css/base.css`, { site: null });
  assert.equal(css.headers['content-security-policy'], LOCKED_CSP);
  const page404 = await t.request('GET', '/nothing-here', { site: null, headers: { Accept: 'text/html' } });
  assert.equal(page404.headers['content-security-policy'], NOT_FOUND_CSP);
  assert.ok(!/script-src/.test(NOT_FOUND_CSP) && /default-src 'none'/.test(NOT_FOUND_CSP), 'the 404 page may run nothing');
  assert.ok(!/<script/i.test(page404.text));
});

test('headers.no_store', async () => {
  const cases = [
    ['GET', '/', 200], ['GET', '/sign-in', 200], ['GET', '/healthz', 200], ['GET', '/api/session', 401],
    ['GET', '/api/nothing-here', 404], ['GET', '/nothing-here', 404], ['DELETE', '/', 404], ['GET', '/s/nobody-0123456789', 404],
  ];
  for (const [method, path, status] of cases) {
    const r = await t.request(method, path, { site: path.startsWith('/api/') ? 'same-origin' : null, headers: { Accept: 'text/html' } });
    assert.equal(r.status, status, `${method} ${path}`);
    assert.equal(r.headers['cache-control'], 'no-store', `${method} ${path}`);
  }
  const report = await postReport(cspReport({ 'document-uri': `${t.origin}/help` }));
  assert.ok([204, 429].includes(report.status));
  assert.equal(report.headers['cache-control'], 'no-store');
  // Files under /v/<build>/ are the one thing cached, forever: their address changes with every deploy.
  const css = await t.request('GET', `/v/${build}/css/base.css`, { site: null });
  assert.equal(css.headers['cache-control'], 'public, max-age=31536000, immutable');
  const js = await t.request('GET', `/v/${build}/js/main.js`, { site: null });
  assert.equal(js.status, 200);
  assert.equal(js.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(js.headers['cache-control'], 'public, max-age=31536000, immutable');
});
