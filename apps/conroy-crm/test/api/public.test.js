// public.* (PHASE-1-BRIEF.md §3, §5.1, §9.2): the business's own sign-in page reveals nothing. Its link is the only
// key (a slug and 10 random characters: 50 bits), can be replaced at any time, and every link that does not work (never
// existed, replaced, a business that is paused, a wrong logo) gets exactly the same 404.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { APP_ENV, signUpVerified, cookieHeader, fixture, tenantOf, nextIp, fromIp } from '../helpers/flows.js';
import { uploadLogo, fixtureFile } from '../helpers/brand.js';
import { SIGNIN_LINK } from '../../server/services/slug.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const get = (path, headers = {}) => t.request('GET', path, { headers: { ...fromIp(nextIp()), ...headers } });
const page = (path) => get(path, { Accept: 'text/html' });
const json404 = (r) => ({ status: r.status, type: r.headers['content-type'], body: { ...r.json, requestId: 'x' }, length: r.body.length });

test('public.signin_link_unguessable_and_rotatable', async () => {
  // Two businesses with the same name: the same slug, different links; each link is the slug and 10 random characters.
  const a = await signUpVerified(t, { businessName: 'Seaview Bakery' });
  const b = await signUpVerified(t, { businessName: 'Seaview Bakery' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const tb = (await tenantOf(su, b.email)).tenant_id;
  const la = (await one('SELECT slug, signin_link FROM crm.tenants WHERE id = $1', [ta]));
  const lb = (await one('SELECT slug, signin_link FROM crm.tenants WHERE id = $1', [tb]));
  assert.equal(la.slug, lb.slug);
  assert.notEqual(la.signin_link, lb.signin_link);
  for (const l of [la.signin_link, lb.signin_link]) {
    assert.match(l, SIGNIN_LINK);
    assert.match(l, /^seaview-bakery-[0-9a-hjkmnp-tv-z]{10}$/);
  }
  // The random part: 10 characters of 32 (50 bits). Across many new links, every position takes many values.
  const seen = Array.from({ length: 10 }, () => new Set());
  const up = await uploadLogo(t, a, fixtureFile('logo.png'));
  assert.equal(up.status, 200);
  let link = la.signin_link;
  const links = new Set([link]);
  for (let i = 0; i < 5; i++) {
    const r = await t.request('POST', '/api/brand/signin-link/rotate', { json: {}, cookie: cookieHeader(a.token), csrf: a.csrf });
    assert.equal(r.status, 200, r.text);
    link = r.json.signinLink;
    links.add(link);
    [...link.slice(-10)].forEach((ch, k) => seen[k].add(ch));
  }
  assert.equal(links.size, 6, 'every new link is different');
  assert.ok(seen.every((s) => s.size >= 2), 'the random part changes in every position');

  // What the page gets: the name, colours and the logo's addresses under the link. No ids, no slug, no version, no
  // settings, nothing about people.
  const pub = await get(`/api/public/brand/${link}`);
  assert.equal(pub.status, 200);
  assert.deepEqual(Object.keys(pub.json).sort(), ['accentColor', 'iconUrl', 'logoUrl', 'name', 'onAccent']);
  assert.equal(pub.json.name, 'Seaview Bakery');
  assert.equal(pub.json.logoUrl, `/s/${link}/logo-${up.json.logoHash}-512.png`);
  assert.equal(pub.json.iconUrl, `/s/${link}/icon-${up.json.logoHash}-64.png`);
  assert.ok(!pub.text.includes(ta) && !pub.text.includes(tb) && !pub.text.includes(a.email), 'no ids or addresses');
  assert.equal(pub.headers['cache-control'], 'no-store');
  assert.equal(pub.headers['x-crm-brand-version'], '0', 'not even the brand version');
  assert.equal(pub.headers['access-control-allow-origin'], undefined);
  assert.equal(pub.headers['set-cookie'], undefined);
  // A business without a logo: no addresses (the page draws the initials).
  const pb = await get(`/api/public/brand/${lb.signin_link}`);
  assert.equal(pb.status, 200);
  assert.equal(pb.json.logoUrl, null);
  assert.equal(pb.json.iconUrl, null);
  // The page itself is the plain shell (no business data in the HTML).
  const shell = await page(`/s/${link}`);
  assert.equal(shell.status, 200);
  assert.ok(!shell.text.includes('Seaview') && !shell.text.includes(up.json.logoHash), 'the HTML carries no data');
  // The logo files under the link: the current logo only.
  const f = await get(`/s/${link}/logo-${up.json.logoHash}-192.png`);
  assert.equal(f.status, 200);
  assert.equal(f.headers['content-type'], 'image/png');
  assert.equal(f.headers['cache-control'], 'private, max-age=86400');
  // Business B's link never shows A's logo.
  assert.equal((await get(`/s/${lb.signin_link}/logo-${up.json.logoHash}-192.png`)).status, 404);
  // Many tries at guessing are limited per address (60 a minute for the page and its files).
  const ip = nextIp();
  let limited = 0;
  for (let i = 0; i < 65; i++) {
    const r = await t.request('GET', `/s/seaview-bakery-${String(i).padStart(10, '0')}`, { headers: { ...fromIp(ip), Accept: 'text/html' } });
    if (r.status === 429) limited++;
  }
  assert.ok(limited >= 4, `guessing is limited (${limited} refused)`);
});

test('public.unknown_link_same_404', async () => {
  const a = await signUpVerified(t, { businessName: 'Ocho Rios Divers' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const up = await uploadLogo(t, a, fixtureFile('logo.png'));
  assert.equal(up.status, 200);
  const hash = up.json.logoHash;
  const live = (await one('SELECT signin_link FROM crm.tenants WHERE id = $1', [ta])).signin_link;

  // The reference answers: a link that never existed.
  const never = 'ocho-rios-divers-zzzzzzzzzz';
  const refPage = await page(`/s/${never}`);
  const refApi = await get(`/api/public/brand/${never}`);
  const refFile = await get(`/s/${never}/logo-${hash}-512.png`);
  assert.equal(refPage.status, 404);
  assert.equal(refApi.status, 404);
  assert.equal(refFile.status, 404);
  // The same as any unknown address on the site.
  assert.deepEqual(refPage.body, (await page('/no-such-page')).body);
  assert.deepEqual(json404(refApi), json404(await get('/api/no-such-thing')));

  // A replaced link, and a link of a paused business.
  const r = await t.request('POST', '/api/brand/signin-link/rotate', { json: {}, cookie: cookieHeader(a.token), csrf: a.csrf });
  assert.equal(r.status, 200);
  const replaced = live;
  const b = await signUpVerified(t, { businessName: 'Negril Kayaks' });
  const tb = (await tenantOf(su, b.email)).tenant_id;
  const upb = await uploadLogo(t, b, fixtureFile('logo.png'));
  const suspended = (await one('SELECT signin_link FROM crm.tenants WHERE id = $1', [tb])).signin_link;
  await fixture(su, "UPDATE crm.tenants SET status = 'suspended' WHERE id = $1", [tb]);

  const current = r.json.signinLink;
  const cases = [
    ['replaced', replaced, hash],
    ['paused business', suspended, upb.json.logoHash],
    ['malformed', 'not-a-link', hash],
    ['upper case', current.toUpperCase(), hash],
    ['one character off', current.slice(0, -1) + (current.at(-1) === 'a' ? 'b' : 'a'), hash],
    ['too long', `${current}x`, hash],
  ];
  for (const [what, link, h] of cases) {
    const p = await page(`/s/${link}`);
    assert.equal(p.status, 404, `${what}: page`);
    assert.deepEqual(p.body, refPage.body, `${what}: the same 404 page`);
    assert.deepEqual(json404(await get(`/api/public/brand/${link}`)), json404(refApi), `${what}: the same API answer`);
    for (const kind of ['logo', 'icon']) {
      const f = await get(`/s/${link}/${kind}-${h}-512.png`);
      assert.equal(f.status, 404, `${what}: ${kind} file`);
      assert.deepEqual(json404(f), json404(refFile), `${what}: the same file answer`);
    }
  }
  // The live link with a wrong or old logo hash, or a size that does not exist: the same 404.
  const second = await uploadLogo(t, a, fixtureFile('polyglot.png'));
  assert.equal(second.status, 200);
  for (const path of [`/s/${current}/logo-0123456789abcdef-512.png`, `/s/${current}/logo-${second.json.logoHash}-100.png`, `/s/${current}/logo-${second.json.logoHash}-512.svg`]) {
    const f = await get(path);
    assert.equal(f.status, 404, path);
    assert.deepEqual(json404(f), json404(refFile), path);
  }
  if (second.json.logoHash !== hash) {
    const old = await get(`/s/${current}/logo-${hash}-512.png`);
    assert.equal(old.status, 404, 'the replaced logo is not served on the public page');
  }
  assert.equal((await get(`/s/${current}/logo-${second.json.logoHash}-512.png`)).status, 200);
  // The paused business's logo stays off its old public page, but its files still exist (nothing was deleted).
  assert.equal((await one('SELECT count(*)::int AS n FROM crm.files WHERE tenant_id = $1', [tb])).n, 5);
});
