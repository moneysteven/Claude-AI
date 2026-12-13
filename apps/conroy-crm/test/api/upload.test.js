// upload.svg_never_served and upload.response_headers (PHASE-1-BRIEF.md §7.8, §9.1): the two upload tests that need
// the real server (the other upload.* tests are in test/unit/upload.test.js). An SVG is never stored or served, only
// the PNG drawn from it; every logo file is answered with the safe headers.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startApp } from '../helpers/app.js';
import { APP_ENV, signUpVerified, cookieHeader, tenantOf, nextIp, fromIp } from '../helpers/flows.js';
import { uploadLogo, fixtureFile } from '../helpers/brand.js';
import { SIGNATURE } from '../../server/services/png.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const get = (path, s, headers = {}) => t.request('GET', path, { cookie: s ? cookieHeader(s.token) : undefined, headers: { ...fromIp(nextIp()), ...headers } });

async function allFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true, recursive: true })) if (e.isFile()) out.push(join(e.parentPath || e.path, e.name));
  return out;
}

test('upload.svg_never_served', async () => {
  const s = await signUpVerified(t, { businessName: 'Plum Cafe' });
  const tenant = (await tenantOf(su, s.email)).tenant_id;
  const svg = fixtureFile('logo.svg');
  assert.ok(svg.includes('<script>') && svg.includes('<!ENTITY'), 'the fixture has a script and an outside entity');

  // The SVG itself, however it is labelled, is refused: only a PNG body is taken.
  for (const ct of ['image/svg+xml', 'image/svg+xml; charset=utf-8', 'text/xml', 'application/octet-stream', 'text/html']) {
    const r = await t.request('POST', '/api/brand/logo', { body: svg, headers: { 'Content-Type': ct, 'X-CRM-Original-Type': 'image/svg+xml', 'X-CRM-Original-Bytes': String(svg.length) }, cookie: cookieHeader(s.token), csrf: s.csrf });
    assert.equal(r.status, 415, ct);
  }
  // Labelled as a PNG, it is still not a PNG.
  const asPng = await uploadLogo(t, s, svg, { originalType: 'image/svg+xml' });
  assert.equal(asPng.status, 400);
  assert.equal(asPng.json.error, 'invalid_input');
  assert.equal(asPng.json.message, "This isn't a picture we can use. Please choose a PNG, JPG or SVG picture.");
  // An SVG wrapped in a valid PNG (after IEND, and in a text chunk) comes out as a plain picture.
  const poly = Buffer.concat([fixtureFile('polyglot.png'), svg]);
  assert.equal((await uploadLogo(t, s, poly, { originalType: 'image/svg+xml' })).status, 200);
  // What the browser really sends for an SVG: the PNG it drew. Accepted; the log notes the original was an SVG.
  const ok = await uploadLogo(t, s, fixtureFile('logo.png'), { originalType: 'image/svg+xml', originalBytes: svg.length });
  assert.equal(ok.status, 200, ok.text);

  // Nothing stored is anything but a PNG, and nothing stored holds markup.
  const files = await allFiles(t.storeDir);
  assert.ok(files.length >= 5);
  for (const f of files) {
    const bytes = await readFile(f);
    if (f.includes('#')) continue;   // the store's own side files (content type)
    assert.ok(f.endsWith('.png'), f);
    assert.ok(bytes.subarray(0, 8).equals(SIGNATURE), `${f} is a PNG`);
    for (const bad of ['<svg', '<script', '<!ENTITY', '<html']) assert.ok(!bytes.includes(bad), `${f}: ${bad}`);
  }
  const { rows } = await su.query('SELECT DISTINCT content_type FROM crm.files WHERE tenant_id = $1', [tenant]);
  assert.deepEqual(rows.map((r) => r.content_type), ['image/png']);

  // No address serves an SVG: the logo routes take .png only, and every logo answer is image/png.
  const link = (await su.query('SELECT signin_link FROM crm.tenants WHERE id = $1', [tenant])).rows[0].signin_link;
  const hash = ok.json.logoHash;
  for (const path of [`/api/brand/logo-${hash}-512.svg`, `/s/${link}/logo-${hash}-512.svg`, `/s/${link}/logo.svg`, '/api/brand/logo.svg']) {
    const r = await get(path, s);
    assert.equal(r.status, 404, path);
    assert.ok(!/svg/.test(r.headers['content-type'] || ''), path);
  }
  for (const path of [`/api/brand/logo-${hash}-512.png`, `/s/${link}/logo-${hash}-512.png`, `/s/${link}/icon-${hash}-64.png`]) {
    const r = await get(path, s);
    assert.equal(r.status, 200, path);
    assert.equal(r.headers['content-type'], 'image/png');
    assert.ok(r.body.subarray(0, 8).equals(SIGNATURE));
    assert.ok(!r.body.includes('<svg'));
  }
});

test('upload.response_headers', async () => {
  const s = await signUpVerified(t, { businessName: 'Header Hill Farm' });
  const tenant = (await tenantOf(su, s.email)).tenant_id;
  const up = await uploadLogo(t, s, fixtureFile('logo.png'));
  assert.equal(up.status, 200);
  // The upload's own answer: JSON with every usual safety header, never stored by a cache.
  assert.match(up.headers['content-type'], /^application\/json/);
  assert.equal(up.headers['cache-control'], 'no-store');
  assert.equal(up.headers['x-content-type-options'], 'nosniff');
  const hash = up.json.logoHash;
  const link = (await su.query('SELECT signin_link FROM crm.tenants WHERE id = $1', [tenant])).rows[0].signin_link;

  const answers = [
    [`/api/brand/logo-${hash}-512.png`, s, 'no-store'],
    [`/api/brand/logo-${hash}-32.png`, s, 'no-store'],
    [`/s/${link}/logo-${hash}-512.png`, null, 'private, max-age=86400'],
    [`/s/${link}/icon-${hash}-64.png`, null, 'private, max-age=86400'],
    [`/s/${link}/icon-${hash}-32.png`, null, 'private, max-age=86400'],
  ];
  for (const [path, who, cache] of answers) {
    const r = await get(path, who);
    assert.equal(r.status, 200, path);
    const hd = r.headers;
    assert.equal(hd['content-type'], 'image/png', path);
    assert.equal(hd['x-content-type-options'], 'nosniff', path);
    assert.equal(hd['content-security-policy'], "sandbox; default-src 'none'", path);
    assert.equal(hd['content-disposition'], 'inline; filename="logo.png"', path);
    assert.equal(hd['cache-control'], cache, path);
    assert.equal(hd['cross-origin-resource-policy'], 'same-origin', path);
    assert.equal(hd['strict-transport-security']?.startsWith('max-age='), true, path);
    assert.equal(hd['access-control-allow-origin'], undefined, path);
    assert.equal(hd['set-cookie'], undefined, path);
    assert.equal(Number(hd['content-length']), r.body.length, path);
    assert.ok(!/public/.test(hd['cache-control']), `${path}: never a shared cache`);
  }
  // A missing file is the same safe 404 as anything else.
  const miss = await get(`/s/${link}/logo-0000000000000000-512.png`);
  assert.equal(miss.status, 404);
  assert.equal(miss.headers['x-content-type-options'], 'nosniff');
  assert.equal(miss.headers['cache-control'], 'no-store');
});
