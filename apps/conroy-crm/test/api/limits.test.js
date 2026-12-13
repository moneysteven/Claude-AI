// limits.body_caps (PHASE-1-BRIEF.md §7.6, §7.8, §9.2; ARCHITECTURE.md §2 step 6): every route reads at most its cap,
// refuses a larger body as soon as it knows (before reading it when Content-Length says so), refuses the wrong
// content type, and refuses JSON that is not strict UTF-8, nests deeper than 20 levels or names __proto__.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Readable } from 'node:stream';
import { startApp } from '../helpers/app.js';
import { HANDLERS } from '../../server/http/handlers.js';
import { ROUTES } from '../../server/http/routes.js';
import { readBody, parseJson } from '../../server/http/body.js';

const KB = 1024;
const MB = 1024 * KB;
let t;
let ipCounter = 1;
const seen = [];

// Stand-in handlers for routes later steps build, so their caps can be tried now (the caps come from routes.js).
const handlers = {
  ...HANDLERS,
  'auth.signIn': (rq) => { seen.push(rq.input); return { next: 'done' }; },
  'brand.uploadLogo': () => ({ logoHash: '0123456789abcdef', suggestedAccent: '#334155', onAccent: '#ffffff' }),
};

before(async () => {
  // Each request comes from its own address (through one trusted proxy hop), so address buckets never interfere.
  t = await startApp({ env: { TRUST_PROXY_HOPS: '1' }, overrides: { handlers } });
});
after(async () => { await t?.close(); });

// Sends a request with full control of headers and body chunks; resolves with the response even if the server stops
// reading the body and closes the connection while we are still writing.
function send(method, path, { headers = {}, chunks = [], gapMs = 0, holdOpen = false } = {}) {
  const u = new URL(t.url);
  const h = { 'Sec-Fetch-Site': 'same-origin', 'X-Forwarded-For': `10.9.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`, ...headers };
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const req = http.request({ host: '127.0.0.1', port: u.port, method, path, headers: h }, (res) => {
      const body = [];
      res.on('data', (c) => body.push(c));
      res.on('end', () => {
        const text = Buffer.concat(body).toString('utf8');
        let json; try { json = JSON.parse(text); } catch { json = undefined; }
        resolve({ status: res.statusCode, headers: res.headers, text, json, ms: Date.now() - started });
      });
    });
    req.on('error', (e) => { if (!['EPIPE', 'ECONNRESET'].includes(e.code)) reject(e); });
    req.setTimeout(15_000, () => req.destroy(new Error('timed out')));
    req.flushHeaders();
    (async () => {
      for (const c of chunks) {
        if (req.destroyed) return;
        req.write(c);
        if (gapMs) await new Promise((r) => setTimeout(r, gapMs));
      }
      if (!holdOpen && !req.destroyed) req.end();
    })().catch(() => {});
  });
}

const signIn = (body, headers = {}) => {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  return send('POST', '/api/auth/sign-in', { headers: { 'Content-Type': 'application/json', 'Content-Length': String(buf.length), ...headers }, chunks: [buf] });
};
const report = (body, headers = {}) => {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  return send('POST', '/api/csp-report', { headers: { 'Content-Type': 'application/csp-report', 'Content-Length': String(buf.length), ...headers }, chunks: [buf] });
};
const nested = (depth) => '['.repeat(depth) + ']'.repeat(depth);

function refused(r, status, error, label) {
  assert.equal(r.status, status, `${label}: ${r.status} ${r.text.slice(0, 200)}`);
  assert.equal(r.json?.error, error, label);
  assert.deepEqual(Object.keys(r.json).sort(), ['error', 'message', 'requestId'], label);
}

test('limits.body_caps', async (t2) => {
  const SIGN_IN_CAP = ROUTES.find((r) => r.name === 'auth.sign_in').body.cap;
  assert.equal(SIGN_IN_CAP, 8 * KB);

  await t2.test('a body exactly at the cap is read; one byte more is refused', async () => {
    const core = JSON.stringify({ email: 'pat@example.test', password: 'correct horse battery staple' });
    const atCap = core.slice(0, -1) + ' '.repeat(SIGN_IN_CAP - core.length) + '}';
    assert.equal(Buffer.byteLength(atCap), SIGN_IN_CAP);
    const ok = await signIn(atCap);
    assert.equal(ok.status, 200, ok.text);
    assert.equal(seen.at(-1).email, 'pat@example.test');
    const over = await signIn(`${atCap} `);
    refused(over, 413, 'too_large', 'one byte over');
    assert.equal(over.headers.connection, 'close', 'the connection is closed after a refused body');
  });

  await t2.test('Content-Length over the cap is refused before the body is sent', async () => {
    const r = await send('POST', '/api/auth/sign-in', {
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(50 * MB) }, chunks: [], holdOpen: true,
    });
    refused(r, 413, 'too_large', 'declared 50 MB');
    assert.ok(r.ms < 5000, 'answered without waiting for the body');
    const png = await send('POST', '/api/brand/logo', {
      headers: { 'Content-Type': 'image/png', 'Content-Length': String(6 * MB + 1) }, chunks: [], holdOpen: true,
    });
    refused(png, 413, 'too_large', 'PNG one byte over 6 MB');
  });

  await t2.test('a chunked body is cut off as soon as it passes the cap', async () => {
    const piece = Buffer.alloc(4 * KB, 0x20);
    const r = await send('POST', '/api/auth/sign-in', {
      headers: { 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' },
      chunks: [Buffer.from('{"email":"pat@example.test"'), ...Array.from({ length: 2000 }, () => piece)], gapMs: 1,
    });
    refused(r, 413, 'too_large', 'chunked');
    assert.ok(r.ms < 5000, 'stopped early, not after 8 MB');
  });

  await t2.test('the logo route takes a PNG of up to 6 MB and nothing else', async () => {
    // 6 MB exactly passes the cap and reaches the session check (no cookie: 401), proving the cap is not lower.
    const big = Buffer.alloc(6 * MB, 0);
    const r = await send('POST', '/api/brand/logo', { headers: { 'Content-Type': 'image/png', 'Content-Length': String(big.length) }, chunks: [big] });
    refused(r, 401, 'signed_out', '6 MB PNG without a session');
    const wrong = await send('POST', '/api/brand/logo', { headers: { 'Content-Type': 'application/json', 'Content-Length': '2' }, chunks: ['{}'] });
    refused(wrong, 415, 'unsupported_type', 'JSON to the logo route');
  });

  await t2.test('the wrong content type is refused', async () => {
    const body = JSON.stringify({ email: 'pat@example.test', password: 'correct horse battery staple' });
    refused(await signIn(body, { 'Content-Type': 'text/plain' }), 415, 'unsupported_type', 'text/plain');
    refused(await signIn('email=pat%40example.test&password=x', { 'Content-Type': 'application/x-www-form-urlencoded' }), 415, 'unsupported_type', 'form post');
    refused(await signIn(body, { 'Content-Type': 'multipart/form-data; boundary=x' }), 415, 'unsupported_type', 'multipart');
    refused(await signIn(body, { 'Content-Type': 'application/json; charset=latin1' }), 415, 'unsupported_type', 'other charset');
    refused(await report('{}', { 'Content-Type': 'text/html' }), 415, 'unsupported_type', 'CSP report as HTML');
    const noType = await send('POST', '/api/auth/sign-in', { headers: { 'Content-Length': String(body.length) }, chunks: [body] });
    refused(noType, 415, 'unsupported_type', 'a JSON body without a type');
  });

  await t2.test('JSON that is not strict UTF-8, names __proto__ or nests deeper than 20 is refused', async () => {
    refused(await report(Buffer.from([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xff, 0xfe, 0x22, 0x7d])), 400, 'invalid_input', 'bad UTF-8');
    refused(await report(Buffer.from('{"a":"\xed\xa0\x80"}', 'latin1')), 400, 'invalid_input', 'UTF-8 surrogate');
    refused(await report('{"__proto__": {"polluted": true}}'), 400, 'invalid_input', '__proto__');
    refused(await report('{"a": {"constructor": {"prototype": {}}}}'), 400, 'invalid_input', 'constructor');
    refused(await report(`{"a": ${nested(20)}}`), 400, 'invalid_input', '21 levels');
    refused(await report('{"a": '), 400, 'invalid_input', 'cut off');
    refused(await report('{"a": 1} {"b": 2}'), 400, 'invalid_input', 'two values');
    assert.equal(({}).polluted, undefined, 'nothing reached Object.prototype');
    assert.equal((await report(`{"a": ${nested(15)}}`)).status, 204, '16 levels are fine');
    // Unknown fields are refused on routes with an input schema.
    const unknown = await signIn(JSON.stringify({ email: 'pat@example.test', password: 'x', tenantId: '1' }));
    assert.equal(unknown.status, 400);
    assert.equal(unknown.json.error, 'invalid_input');
    assert.deepEqual(Object.keys(unknown.json.fields), ['tenantId'], 'the box named, nothing echoed');
  });

  await t2.test('a request to a route that takes no body is refused if it sends one', async () => {
    const r = await send('GET', '/healthz', { headers: { 'Content-Length': '5' }, chunks: ['hello'] });
    refused(r, 413, 'too_large', 'GET with a body');
    const page = await send('GET', '/sign-in', { headers: { 'Transfer-Encoding': 'chunked' }, chunks: ['x'] });
    refused(page, 413, 'too_large', 'page with a chunked body');
  });

  await t2.test('headers over 16 KB and malformed lengths are refused by the server itself', async () => {
    const r = await send('GET', '/healthz', { headers: { 'X-Big': 'a'.repeat(17 * KB) } });
    assert.equal(r.status, 431);
    assert.equal(r.json.error, 'too_large');
    assert.equal(r.headers['x-content-type-options'], 'nosniff');
    const bad = await send('POST', '/api/auth/sign-in', { headers: { 'Content-Type': 'application/json', 'Content-Length': '12abc' }, chunks: ['{}'] });
    assert.equal(bad.status, 400);
  });

  await t2.test('the reader on its own: caps, types and parsing', async () => {
    const fake = (headers, bytes) => Object.assign(Readable.from(bytes === undefined ? [] : [Buffer.from(bytes)]), { headers });
    assert.deepEqual(await readBody(fake({ 'content-type': 'application/json', 'content-length': '7' }, '{"a":1}'), { type: 'json', cap: 7 }), { a: 1 });
    await assert.rejects(readBody(fake({ 'content-type': 'application/json', 'content-length': '7' }, '{"a":1}'), { type: 'json', cap: 6 }), { code: 'too_large' });
    await assert.rejects(readBody(fake({ 'content-type': 'application/json', 'transfer-encoding': 'chunked' }, '{"a":12}'), { type: 'json', cap: 7 }), { code: 'too_large' });
    await assert.rejects(readBody(fake({ 'content-length': '-1', 'content-type': 'application/json' }, ''), { type: 'json', cap: 10 }), { code: 'too_large' });
    assert.deepEqual(await readBody(fake({}, undefined), { type: 'json', cap: 10 }), {}, 'an empty JSON body is {}');
    assert.equal(await readBody(fake({}, undefined), { type: 'none', cap: 0 }), undefined);
    const png = await readBody(fake({ 'content-type': 'image/png', 'content-length': '4' }, Buffer.from([0x89, 0x50, 0x4e, 0x47])), { type: 'png', cap: 6 * MB });
    assert.ok(Buffer.isBuffer(png) && png.length === 4);
    assert.deepEqual(parseJson(Buffer.from(`﻿{"a":1}`)), { a: 1 }, 'a byte-order mark is allowed');
    assert.doesNotThrow(() => parseJson(Buffer.from(nested(20))), '20 levels are fine');
    assert.doesNotThrow(() => parseJson(Buffer.from(`${'{"a":'.repeat(19)}{"b":"x"}${'}'.repeat(19)}`)), '20 levels of objects with a value inside');
    assert.throws(() => parseJson(Buffer.from(nested(21))), { code: 'invalid_input' }, '21 levels are refused');
    // Every declared cap is within the limits the brief allows: JSON at most 100 KB, the logo PNG 6 MB, CSP reports 16 KB.
    for (const r of ROUTES) {
      if (r.body.type === 'json') assert.ok(r.body.cap <= 100 * KB, r.name);
      if (r.body.type === 'png') assert.equal(r.body.cap, 6 * MB, r.name);
      if (r.body.type === 'csp-report') assert.equal(r.body.cap, 16 * KB, r.name);
      if (r.body.type === 'raw') assert.ok(r.body.cap <= 64 * KB, r.name);
    }
  });
});

// Finding WEB-07: cookies that are no session count against their address. Before the fix, 700 made-up cookies from
// one address all got 401, each added a rate-counter row and each opened a database transaction.
test('limits.made_up_cookies_per_ip', async () => {
  const { randomBytes } = await import('node:crypto');
  const su = await t.db.connect('postgres');
  try {
    const rows = async () => Number((await su.query('SELECT count(*) AS n FROM crm.rate_counters')).rows[0].n);
    const before = await rows();
    const ip = '10.77.0.1';
    const statuses = {};
    for (let i = 0; i < 135; i++) {
      const r = await send('GET', '/api/brand', { headers: { 'X-Forwarded-For': ip, Cookie: `__Host-crm_s=${randomBytes(32).toString('base64url')}` } });
      statuses[r.status] = (statuses[r.status] || 0) + 1;
      if (r.status === 429) assert.equal(r.json.error, 'too_many');
    }
    assert.deepEqual(statuses, { 401: 120, 429: 15 }, 'the 121st made-up cookie in a minute is refused');
    const added = (await rows()) - before;
    assert.ok(added <= 125, `${added} rate-counter rows for 135 made-up cookies`);
    // Another address is not affected, and neither are requests without a cookie.
    assert.equal((await send('GET', '/api/brand', { headers: { 'X-Forwarded-For': '10.77.0.2', Cookie: `__Host-crm_s=${randomBytes(32).toString('base64url')}` } })).status, 401);
    assert.equal((await send('GET', '/api/brand', { headers: { 'X-Forwarded-For': ip } })).status, 401);
  } finally {
    await su.end();
  }
});
