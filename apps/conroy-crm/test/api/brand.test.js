// brand.* (PHASE-1-BRIEF.md §5.2, §7.8, §9.2; API.md §2.2): the logo upload stores five PNG sizes, the 2 MB limit is
// on the original file (not the PNG the browser made from it), saving the brand bumps its version and writes the log,
// and a new sign-in link stops the old one at once.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startApp } from '../helpers/app.js';
import { APP_ENV, signUpVerified, cookieHeader, fixture, logRows, tenantOf, nextIp, fromIp } from '../helpers/flows.js';
import { uploadLogo, putBrand, fixtureFile } from '../helpers/brand.js';
import { chunks, encodePng, readPng } from '../../server/services/png.js';
import { pngChunk } from '../helpers/png.js';
import { contrast } from '../../shared/accent.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const get = (path, s, extra = {}) => t.request('GET', path, { cookie: s ? cookieHeader(s.token) : undefined, headers: { ...fromIp(nextIp()), ...extra } });

test('brand.logo_upload_sizes', async () => {
  const s = await signUpVerified(t, { businessName: 'Teal Bay Kitchen' });
  const { tenant_id: tenant, user_id: userId } = await tenantOf(su, s.email);
  const before = await one('SELECT brand_version, accent_color FROM crm.tenants WHERE id = $1', [tenant]);
  assert.equal(before.accent_color, '#334155', 'slate before a logo');

  const png = fixtureFile('logo.png');
  const r = await uploadLogo(t, s, png);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(Object.keys(r.json).sort(), ['logoHash', 'onAccent', 'suggestedAccent']);
  const hash = r.json.logoHash;
  assert.match(hash, /^[0-9a-f]{16}$/);
  assert.match(r.json.suggestedAccent, /^#[0-9a-f]{6}$/);
  assert.ok(contrast(r.json.suggestedAccent, r.json.onAccent) >= 4.5);

  // Five sizes: files rows and stored files, all PNG, all this business's.
  const { rows: files } = await su.query('SELECT key, purpose, content_type, bytes, sha256, created_by, tenant_id FROM crm.files WHERE tenant_id = $1 ORDER BY bytes DESC', [tenant]);
  assert.equal(files.length, 5);
  const sizes = [];
  for (const f of files) {
    const m = new RegExp(`^t/${tenant}/logo/${hash}-(512|192|180|64|32)\\.png$`).exec(f.key);
    assert.ok(m, f.key);
    sizes.push(Number(m[1]));
    assert.equal(f.purpose, 'logo');
    assert.equal(f.content_type, 'image/png');
    assert.equal(f.created_by, userId);
    const stored = await readFile(join(t.storeDir, f.key));
    assert.equal(stored.length, f.bytes);
    assert.deepEqual(createHash('sha256').update(stored).digest(), f.sha256);
    assert.deepEqual(chunks(stored).map((c) => c.type), ['IHDR', 'IDAT', 'IEND']);
    const img = await readPng(stored);
    assert.equal(img.width, Number(m[1]));
    assert.equal(img.height, Number(m[1]));
  }
  assert.deepEqual(sizes.sort((a, b) => b - a), [512, 192, 180, 64, 32]);
  // The hash names the 512 px file.
  const big = await readFile(join(t.storeDir, `t/${tenant}/logo/${hash}-512.png`));
  assert.equal(createHash('sha256').update(big).digest('hex').slice(0, 16), hash);

  // The business now has that logo and the colour from it; the version moved and the log says so.
  const after1 = await one('SELECT logo_kind, logo_hash, accent_color, accent_source, brand_version FROM crm.tenants WHERE id = $1', [tenant]);
  assert.equal(after1.logo_kind, 'upload');
  assert.equal(after1.logo_hash, hash);
  assert.equal(after1.accent_color, r.json.suggestedAccent);
  assert.equal(after1.accent_source, 'logo');
  assert.ok(after1.brand_version > before.brand_version);
  const log = (await logRows(su, tenant)).filter((x) => x.event === 'settings.brand_changed');
  assert.equal(log.length, 1);
  assert.equal(log[0].detail.change, 'logo');
  assert.equal(log[0].detail.originalType, 'image/png');
  assert.equal(log[0].detail.originalBytes, png.length);
  assert.equal(log[0].detail.logo.to, hash);

  // Every size is served to the business, as a PNG; other sizes and other hashes are the same 404.
  for (const size of [512, 192, 180, 64, 32]) {
    const f = await get(`/api/brand/logo-${hash}-${size}.png`, s);
    assert.equal(f.status, 200);
    assert.equal(f.headers['content-type'], 'image/png');
    assert.equal((await readPng(f.body)).width, size);
  }
  const missing = await get(`/api/brand/logo-${hash}-100.png`, s);
  const other = await get('/api/brand/logo-0123456789abcdef-512.png', s);
  assert.equal(missing.status, 404);
  assert.equal(other.status, 404);
  assert.equal(other.json.error, 'not_found');
  assert.equal((await get(`/api/brand/logo-${hash}-512.png`)).status, 401, 'not without a session');

  // GET /api/brand shows it; the manifest points at the new icons.
  const b = await get('/api/brand', s);
  assert.equal(b.status, 200);
  assert.equal(b.json.logoHash, hash);
  assert.equal(b.json.logoKind, 'upload');
  assert.equal(b.json.accentColor, r.json.suggestedAccent);
  assert.equal(b.json.name, 'Teal Bay Kitchen');
  assert.equal(b.json.initials, 'TB');
  assert.equal(b.headers['x-crm-brand-version'], String(after1.brand_version));
  const man = await get('/api/brand/manifest.webmanifest', s);
  assert.equal(man.status, 200);
  assert.match(man.headers['content-type'], /^application\/manifest\+json/);
  const mj = JSON.parse(man.text);
  assert.equal(mj.name, 'Teal Bay Kitchen');
  assert.equal(mj.theme_color, r.json.suggestedAccent);
  assert.equal(mj.start_url, '/home');
  assert.deepEqual(mj.icons.map((i) => i.src), [`/api/brand/logo-${hash}-192.png`, `/api/brand/logo-${hash}-512.png`]);
  assert.equal((await get('/api/brand/manifest.webmanifest')).status, 401);

  // The initials logo: drawn in the browser, stored the same way, with its letters and colour.
  const initials = await encodePng(Buffer.alloc(64 * 64 * 4, 200), 64, 64);
  const ri = await uploadLogo(t, s, initials, { kind: 'initials', initials: 'TBK', initialsColor: '#0f766e' });
  assert.equal(ri.status, 200, ri.text);
  const after2 = await one('SELECT logo_kind, logo_hash, initials, initials_color, accent_color, accent_source FROM crm.tenants WHERE id = $1', [tenant]);
  assert.equal(after2.logo_kind, 'initials');
  assert.equal(after2.logo_hash, ri.json.logoHash);
  assert.equal(after2.initials, 'TBK');
  assert.equal(after2.initials_color, '#0f766e');
  assert.equal(after2.accent_color, '#0f766e', 'the initials colour is the accent (already readable)');
  assert.equal(after2.accent_source, 'initials');
  // Bad initials or colour are refused.
  for (const meta of [{ initials: '', initialsColor: '#0f766e' }, { initials: 'ABCD', initialsColor: '#0f766e' }, { initials: '<b>', initialsColor: '#0f766e' }, { initials: 'AB', initialsColor: 'red' }, { initials: 'AB', initialsColor: '#0f766' }, { initials: 'AB' }]) {
    const x = await uploadLogo(t, s, initials, { kind: 'initials', ...meta });
    assert.equal(x.status, 400, JSON.stringify(meta));
  }
  // Capitals in the colour are fine (it is stored in small letters).
  assert.equal((await uploadLogo(t, s, initials, { kind: 'initials', initials: 'tb', initialsColor: '#0F766E' })).status, 200);
  assert.deepEqual(await one('SELECT initials, initials_color FROM crm.tenants WHERE id = $1', [tenant]), { initials: 'tb', initials_color: '#0f766e' });
  // The replaced logo's files stay readable to the business for a day (pages that have not caught up), then the
  // clean-up job removes them; the current one is always there.
  assert.equal((await get(`/api/brand/logo-${hash}-64.png`, s)).status, 200);

  // A colour the owner chose is kept when the logo changes.
  assert.equal((await putBrand(t, s, { accentColor: '#6d28d9' })).status, 200);
  const r3 = await uploadLogo(t, s, png);
  assert.equal(r3.status, 200);
  const after3 = await one('SELECT accent_color, accent_source, logo_hash FROM crm.tenants WHERE id = $1', [tenant]);
  assert.equal(after3.accent_color, '#6d28d9');
  assert.equal(after3.accent_source, 'chosen');
  assert.equal(after3.logo_hash, hash, 'the same picture gives the same files');

  // Remove: back to the initials the pages draw.
  const del = await t.request('DELETE', '/api/brand/logo', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf, headers: fromIp(nextIp()) });
  assert.equal(del.status, 200, del.text);
  assert.equal(del.json.brand.logoKind, 'none');
  assert.equal(del.json.brand.logoHash, null);
  const after4 = await one('SELECT logo_kind, logo_hash FROM crm.tenants WHERE id = $1', [tenant]);
  assert.deepEqual(after4, { logo_kind: 'none', logo_hash: null });
});

test('brand.logo_2mb_original_6mb_png', async () => {
  const s = await signUpVerified(t, { businessName: 'Big Photo Studio' });
  const { tenant_id: tenant } = await tenantOf(su, s.email);
  // A 1.9 MB photo becomes a 1024 × 1024 PNG of about 4.5 MB in the browser (noise does not compress).
  let seed = 7;
  const px = Buffer.alloc(1024 * 1024 * 4);
  for (let i = 0; i < px.length; i++) { seed = (seed * 1103515245 + 12345) >>> 0; px[i] = i % 4 === 3 ? 255 : seed >>> 24; }
  const plain = await encodePng(px, 1024, 1024, { level: 0, filter: false });
  // A text chunk brings it to 4.5 MB, as a real browser's PNG might be; the server drops it anyway.
  const pad = 4.5 * 1024 * 1024 - plain.length - 12;
  assert.ok(pad > 0, `the plain PNG is ${plain.length} bytes`);
  const big = Buffer.concat([plain.subarray(0, 33), pngChunk('tEXt', Buffer.concat([Buffer.from('Comment\0'), Buffer.alloc(pad - 8, 0x20)])), plain.subarray(33)]);
  assert.equal(big.length, 4.5 * 1024 * 1024);
  const photoBytes = Math.round(1.9 * 1024 * 1024);
  const ok = await uploadLogo(t, s, big, { originalType: 'image/jpeg', originalBytes: photoBytes });
  assert.equal(ok.status, 200, ok.text);
  const log = (await logRows(su, tenant)).filter((x) => x.event === 'settings.brand_changed');
  assert.equal(log.at(-1).detail.originalType, 'image/jpeg');
  assert.equal(log.at(-1).detail.originalBytes, photoBytes);

  // The same PNG, but the original was over 2 MB: refused.
  const tooBig = await uploadLogo(t, s, big, { originalType: 'image/jpeg', originalBytes: 2 * 1024 * 1024 + 1 });
  assert.equal(tooBig.status, 413);
  assert.equal(tooBig.json.error, 'too_large');
  // Exactly 2 MB is allowed.
  assert.equal((await uploadLogo(t, s, fixtureFile('logo.png'), { originalType: 'image/jpeg', originalBytes: 2 * 1024 * 1024 })).status, 200);
  // The original's size and type must be given, and be one of the three kinds the page accepts.
  for (const headers of [{ 'X-CRM-Original-Bytes': null }, { 'X-CRM-Original-Bytes': '1.5e6' }, { 'X-CRM-Original-Bytes': '-1' }, { 'X-CRM-Original-Type': null }, { 'X-CRM-Original-Type': 'image/gif' }, { 'X-CRM-Original-Type': 'text/html' }]) {
    const x = await uploadLogo(t, s, fixtureFile('logo.png'), { headers });
    assert.ok([400, 415].includes(x.status), `${JSON.stringify(headers)} → ${x.status}`);
  }
  // A PNG body over 6 MB is refused before it is read.
  const six = Buffer.alloc(6 * 1024 * 1024 + 1);
  const huge = await uploadLogo(t, s, six);
  assert.equal(huge.status, 413);
  // Only a PNG body: anything else is refused before the handler.
  const svg = await t.request('POST', '/api/brand/logo', { body: fixtureFile('logo.svg'), headers: { 'Content-Type': 'image/svg+xml', 'X-CRM-Original-Type': 'image/svg+xml', 'X-CRM-Original-Bytes': '690' }, cookie: cookieHeader(s.token), csrf: s.csrf });
  assert.equal(svg.status, 415);
});

test('brand.put_bumps_version_and_logs', async () => {
  const s = await signUpVerified(t, { businessName: 'Ocean Grill' });
  const { tenant_id: tenant } = await tenantOf(su, s.email);
  const v0 = (await one('SELECT brand_version FROM crm.tenants WHERE id = $1', [tenant])).brand_version;

  // A light yellow is darkened so white text reads on it; the name changes in the same save (one version step).
  const r = await putBrand(t, s, { name: '  Ocean Grill & Bar  ', accentColor: '#fde68a' });
  assert.equal(r.status, 200, r.text);
  const b = r.json.brand;
  assert.equal(b.name, 'Ocean Grill & Bar');
  assert.notEqual(b.accentColor, '#fde68a');
  assert.ok(contrast(b.accentColor, '#ffffff') >= 4.5);
  assert.equal(b.onAccent, '#ffffff');
  assert.equal(b.accentSource, 'chosen');
  assert.equal(b.brandVersion, v0 + 1);
  const row = await one('SELECT name, accent_color, accent_source, brand_version FROM crm.tenants WHERE id = $1', [tenant]);
  assert.deepEqual(row, { name: 'Ocean Grill & Bar', accent_color: b.accentColor, accent_source: 'chosen', brand_version: v0 + 1 });
  // Every later answer carries the new version (pages that missed the live event catch up).
  const next = await get('/api/session', s, { 'X-CRM-Passive': '1' });
  assert.equal(next.headers['x-crm-brand-version'], String(v0 + 1));
  assert.equal(next.json.business.name, 'Ocean Grill & Bar');

  // The log: old → new, nothing else.
  let log = (await logRows(su, tenant)).filter((x) => x.event === 'settings.brand_changed');
  assert.equal(log.length, 1);
  assert.equal(log[0].outcome, 'success');
  assert.deepEqual(log[0].detail, {
    change: 'brand', name: { from: 'Ocean Grill', to: 'Ocean Grill & Bar' }, accentColor: { from: '#334155', to: b.accentColor }, accentSource: { from: 'logo', to: 'chosen' },
  });

  // Saving the same values again changes nothing: no new version, no new log row.
  const same = await putBrand(t, s, { name: 'Ocean Grill & Bar', accentColor: b.accentColor });
  assert.equal(same.status, 200);
  assert.equal(same.json.brand.brandVersion, v0 + 1);
  log = (await logRows(su, tenant)).filter((x) => x.event === 'settings.brand_changed');
  assert.equal(log.length, 1);

  // Bad values are refused: an empty name, a name over 80 characters, a colour that is not #rrggbb, unknown fields.
  for (const json of [{ name: '   ' }, { name: 'x'.repeat(81) }, { accentColor: 'red' }, { accentColor: '#FFF' }, { accentSource: 'mine' }, { name: 'A', tenantId: tenant }, { logoHash: '0123456789abcdef' }]) {
    const x = await putBrand(t, s, json);
    assert.equal(x.status, 400, JSON.stringify(json));
  }
  assert.equal((await one('SELECT brand_version FROM crm.tenants WHERE id = $1', [tenant])).brand_version, v0 + 1);

  // Back to the colour from the logo: with no logo yet, that is left as it is; after a logo, the logo's colour.
  const up = await uploadLogo(t, s, fixtureFile('logo.png'));
  assert.equal(up.status, 200);
  assert.equal((await one('SELECT accent_color FROM crm.tenants WHERE id = $1', [tenant])).accent_color, b.accentColor, 'a chosen colour stays');
  const back = await putBrand(t, s, { accentSource: 'logo' });
  assert.equal(back.status, 200);
  assert.equal(back.json.brand.accentColor, up.json.suggestedAccent);
  assert.equal(back.json.brand.accentSource, 'logo');

  // After the settings window ends, a change needs a fresh code (and the database refuses it even so).
  await fixture(su, "UPDATE crm.sessions SET settings_fresh_until = now() - interval '1 minute' WHERE tenant_id = $1", [tenant]);
  const stale = await putBrand(t, s, { name: 'Sneaky Name' });
  assert.equal(stale.status, 403);
  assert.equal(stale.json.error, 'step_up_required');
  assert.equal((await one('SELECT name FROM crm.tenants WHERE id = $1', [tenant])).name, 'Ocean Grill & Bar');
  for (const x of [await uploadLogo(t, s, fixtureFile('logo.png')),
    await t.request('DELETE', '/api/brand/logo', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf }),
    await t.request('POST', '/api/brand/signin-link/rotate', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf })]) {
    assert.equal(x.status, 403);
    assert.equal(x.json.error, 'step_up_required');
  }
  // Without the CSRF header: refused.
  const noCsrf = await t.request('PUT', '/api/brand', { json: { name: 'X' }, cookie: cookieHeader(s.token) });
  assert.equal(noCsrf.status, 403);
  assert.equal(noCsrf.json.error, 'csrf');
});

test('brand.signin_link_rotate_old_404', async () => {
  const s = await signUpVerified(t, { businessName: 'Montego Tours' });
  const { tenant_id: tenant } = await tenantOf(su, s.email);
  const up = await uploadLogo(t, s, fixtureFile('logo.png'));
  assert.equal(up.status, 200);
  const hash = up.json.logoHash;
  const old = (await one('SELECT signin_link FROM crm.tenants WHERE id = $1', [tenant])).signin_link;
  const html = { Accept: 'text/html' };
  assert.equal((await get(`/s/${old}`, null, html)).status, 200);
  assert.equal((await get(`/api/public/brand/${old}`)).status, 200);
  assert.equal((await get(`/s/${old}/logo-${hash}-512.png`)).status, 200);

  const r = await t.request('POST', '/api/brand/signin-link/rotate', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf, headers: fromIp(nextIp()) });
  assert.equal(r.status, 200, r.text);
  const fresh = r.json.signinLink;
  assert.deepEqual(Object.keys(r.json), ['signinLink']);
  assert.match(fresh, /^montego-tours-[0-9a-hjkmnp-tv-z]{10}$/);
  assert.notEqual(fresh, old);

  // The old link stops at once, and looks exactly like a link that never existed.
  const never = 'montego-tours-0000000000';
  const [oldPage, neverPage] = [await get(`/s/${old}`, null, html), await get(`/s/${never}`, null, html)];
  assert.equal(oldPage.status, 404);
  assert.deepEqual(oldPage.body, neverPage.body);
  const [oldApi, neverApi] = [await get(`/api/public/brand/${old}`), await get(`/api/public/brand/${never}`)];
  assert.equal(oldApi.status, 404);
  assert.deepEqual({ ...oldApi.json, requestId: 0 }, { ...neverApi.json, requestId: 0 });
  assert.equal((await get(`/s/${old}/logo-${hash}-512.png`)).status, 404);
  assert.equal((await get(`/s/${old}/icon-${hash}-64.png`)).status, 404);

  // The new one works everywhere the old one did.
  assert.equal((await get(`/s/${fresh}`, null, html)).status, 200);
  const pub = await get(`/api/public/brand/${fresh}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.json.logoUrl, `/s/${fresh}/logo-${hash}-512.png`);
  assert.equal((await get(pub.json.logoUrl)).status, 200);
  assert.equal((await get(pub.json.iconUrl)).status, 200);
  const me = await get('/api/session', s, { 'X-CRM-Passive': '1' });
  assert.equal(me.json.business.signinLink, fresh);

  // Signing in through the old link no longer reaches the business; the log has the change, never the link itself.
  const log = (await logRows(su, tenant)).filter((x) => x.event === 'settings.signin_link_rotated');
  assert.equal(log.length, 1);
  assert.ok(!JSON.stringify(log[0].detail || {}).includes(old) && !JSON.stringify(log[0].detail || {}).includes(fresh));
  // At most 5 new links an hour per session.
  for (let i = 0; i < 4; i++) {
    assert.equal((await t.request('POST', '/api/brand/signin-link/rotate', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf })).status, 200);
  }
  assert.equal((await t.request('POST', '/api/brand/signin-link/rotate', { json: {}, cookie: cookieHeader(s.token), csrf: s.csrf })).status, 429);
});
