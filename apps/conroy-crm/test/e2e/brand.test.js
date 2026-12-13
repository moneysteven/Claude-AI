// End-to-end: branding (build step 5) and live changes (build step 6), PHASE-1-BRIEF.md §9.4. Each test runs at phone
// size (390 × 844) and desktop size (1440 × 900) in a real Chromium against the real server and database. Any request
// to another host fails the test, and so does any script error or policy violation. Each browser context comes from
// its own address (X-Forwarded-For through the one trusted proxy hop), as separate people would.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { join, relative } from 'node:path';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { startApp } from '../helpers/app.js';
import { launch, newContext, screenshotDir, SIZES, layoutProblems } from '../helpers/browser.js';
import { codeFrom } from '../helpers/outbox.js';
import { APP_ENV, PASSWORD, signUpVerified, signIn, fixture, tenantOf, waitTagged, tagged, nextIp, fromIp, csrfOf } from '../helpers/flows.js';
import { fixturesDir, fixtureFile, uploadLogo, putBrand } from '../helpers/brand.js';
import { contrast, fixContrast, hexToRgb } from '../../shared/accent.js';

let t, browser, su;
const shots = screenshotDir();
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

before(async () => {
  t = await startApp({ env: APP_ENV });
  browser = await launch();
  su = await t.db.connect('postgres');
});
after(async () => {
  await su?.end();
  await browser?.close();
  await t?.close();
});

// ---- Helpers ------------------------------------------------------------------------------------------------------------

async function open(size, { token } = {}) {
  const { context, offHost } = await newContext(browser, size);
  await context.setExtraHTTPHeaders(fromIp(nextIp()));
  if (token) {
    await context.addCookies([{ name: '__Host-crm_s', value: token, domain: new URL(t.url).hostname, path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  }
  const page = await context.newPage();
  const errors = [], dialogs = [], consoleLines = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    consoleLines.push(m.text());
    if (/Content Security Policy|Trusted Type/i.test(m.text())) errors.push(m.text());
  });
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss().catch(() => {}); });
  return { context, page, offHost, errors, dialogs, consoleLines };
}

async function done(o, name) {
  assert.deepEqual(o.offHost, [], `${name}: requests to other sites`);
  assert.deepEqual(o.errors, [], `${name}: script errors or policy violations`);
  assert.deepEqual(o.dialogs, [], `${name}: dialogs`);
  await o.context.close();
}

// Runs fn(o) and always closes the context.
async function withPage(size, opts, fn) {
  const o = await open(size, opts);
  try { return await fn(o); } finally { await o.context.close().catch(() => {}); }
}

const stamp = () => `${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
const tenantRow = async (email) => {
  const { tenant_id: id } = await tenantOf(su, email);
  const { rows: [r] } = await su.query(`SELECT id, name, accent_color, accent_source, logo_kind, logo_hash, initials, initials_color, signin_link, brand_version
    FROM crm.tenants WHERE id = $1`, [id]);
  return r;
};
const rgb = (hex) => { const [r, g, b] = hexToRgb(hex); return `rgb(${r}, ${g}, ${b})`; };
const accentVar = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
const iconHref = (page) => page.evaluate(() => document.head.querySelector('link[rel="icon"]')?.getAttribute('href') || null);
const visibleLogo = (page) => page.locator('[data-brand-logo]:visible').first();
const initialsFor = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// Sign-up step 1 and its code step, in the page; ends on step 2 "Add your logo".
async function signUpInPage(page, { businessName, email }) {
  await page.goto(`${t.url}/sign-up`);
  await page.getByRole('heading', { name: 'Tell us about your business' }).waitFor();
  await page.getByLabel('Business name').fill(businessName);
  await page.getByLabel('Your name').fill('Ann Lee');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Country').selectOption('JM');
  assert.equal(await page.getByLabel('Currency').inputValue(), 'JMD', 'Jamaica fills the currency');
  assert.equal(await page.getByLabel('Time zone').inputValue(), 'America/Jamaica', 'and the time zone');
  await page.getByLabel('I agree to the Terms and Privacy policy').check();
  await page.getByRole('button', { name: 'Create my account' }).click();
  await page.getByRole('heading', { name: 'Check your email' }).waitFor();
  const code = codeFrom(await waitTagged(t, email, 'email_code'));
  await page.getByLabel('6-digit code').fill(code);
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.getByRole('heading', { name: 'Add your logo' }).waitFor();
  assert.match(await page.locator('[data-screen="logo"]').innerText(), /Step 2 of 4/);
}

// The code panel: the code was just emailed; type it and carry on.
async function typeEmailedCode(page, email, before) {
  const panel = page.locator('[data-screen="code-panel"]');
  await panel.getByRole('heading', { name: 'Type the code from your email' }).waitFor();
  const code = codeFrom(await waitTagged(t, email, 'email_code', { after: before }));
  await panel.getByText(/To keep your business safe, we sent a 6-digit code to .+\. Type it here\./).waitFor();
  await panel.getByLabel('6-digit code').fill(code);
  await panel.getByRole('button', { name: 'Carry on' }).click();
  await panel.waitFor({ state: 'detached' });
}

// Ends the 10-minute settings window of the session behind this cookie (the database's clock, moved by a fixture).
const expireWindow = (token) => fixture(su, "UPDATE crm.sessions SET settings_fresh_until = now() - interval '1 minute' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [token]);

// An account made through the API, optionally with a logo and a colour (for the tests that start signed in).
async function accountWith({ businessName, logo = null, accentColor = null }) {
  const a = await signUpVerified(t, { businessName });
  if (logo) assert.equal((await uploadLogo(t, a, fixtureFile(logo))).status, 200);
  if (accentColor) assert.equal((await putBrand(t, a, { accentColor })).status, 200);
  return { ...a, row: await tenantRow(a.email) };
}

// After sign-up: the header logo, the tab title, the icons and manifest, the accent, and the branded sign-in page.
async function checkBrandedEverywhere(o, size, { email, businessName, label }) {
  const { page } = o;
  const row = await tenantRow(email);
  assert.match(row.logo_hash, /^[0-9a-f]{16}$/);
  const logo = visibleLogo(page);
  assert.equal(await logo.getAttribute('data-logo-hash'), row.logo_hash, 'the header logo is the new logo');
  assert.match(await logo.getAttribute('src'), new RegExp(`^/api/brand/logo-${row.logo_hash}-(64|192)\\.png$`));
  assert.ok(await logo.evaluate((img) => img.complete && img.naturalWidth > 0), 'the header logo loaded');
  assert.equal(await page.title(), `Home · ${businessName}`, 'the tab title carries the business name (UI.md §1.3)');
  assert.equal(await iconHref(page), `/api/brand/logo-${row.logo_hash}-64.png`, 'the tab icon is the logo');
  assert.equal(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'), `/api/brand/logo-${row.logo_hash}-180.png`);
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await page.evaluate(async (href) => (await fetch(href, { credentials: 'same-origin' })).json(), manifestHref);
  assert.equal(manifest.name, businessName);
  assert.equal(manifest.theme_color, row.accent_color);
  assert.deepEqual(manifest.icons.map((i) => [i.src, i.sizes]), [
    [`/api/brand/logo-${row.logo_hash}-192.png`, '192x192'], [`/api/brand/logo-${row.logo_hash}-512.png`, '512x512']]);
  for (const i of manifest.icons) assert.equal(await page.evaluate(async (src) => (await fetch(src)).status, i.src), 200);
  assert.equal(await accentVar(page), row.accent_color, '--accent is the saved colour');
  const onAccent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--on-accent').trim());
  assert.ok(contrast(row.accent_color, onAccent) >= 4.5, `contrast ${contrast(row.accent_color, onAccent).toFixed(2)}`);
  assert.ok(contrast(row.accent_color, '#ffffff') >= 4.5, 'the accent reads on white');
  assert.deepEqual(await layoutProblems(page), [], 'layout rules');
  await page.screenshot({ path: join(shots, `brand-${label}-home-${size}.png`), fullPage: true });

  // The branded sign-in page, in a new context (nobody signed in).
  await withPage(size, {}, async (v) => {
    await v.page.goto(`${t.url}/s/${row.signin_link}`);
    await v.page.locator('h1.signin-name').waitFor();
    assert.equal(await v.page.locator('h1.signin-name').innerText(), businessName);
    const img = v.page.locator('img.signin-logo');
    assert.equal(await img.getAttribute('src'), `/s/${row.signin_link}/logo-${row.logo_hash}-512.png`);
    assert.ok(await img.evaluate((el) => el.complete && el.naturalWidth === 512), 'the sign-in logo loaded');
    const btn = v.page.getByRole('button', { name: 'Sign in', exact: true });
    assert.equal(await btn.evaluate((el) => getComputedStyle(el).backgroundColor), rgb(row.accent_color), 'the Sign in button is the accent');
    assert.equal(await v.page.title(), `Sign in · ${businessName}`);
    assert.equal(await iconHref(v.page), `/s/${row.signin_link}/icon-${row.logo_hash}-64.png`);
    assert.deepEqual(await layoutProblems(v.page), [], 'sign-in page layout');
    await v.page.screenshot({ path: join(shots, `brand-${label}-signin-${size}.png`), fullPage: true });
    await done(v, `${label} sign-in page`);
  });
  return row;
}

// Sign-up with a picture: choose it, see the three previews, save, accept the suggested colour, finish.
async function signupWithLogo(size, { file, type, businessName, label, beforeSave }) {
  const o = await open(size);
  const { page } = o;
  const email = `${label}.${size}.${stamp()}@ocean.test`;
  const uploads = [];
  page.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/brand/logo') uploads.push(r); });
  try {
    await signUpInPage(page, { businessName, email });
    await page.locator('[data-input="logo-file"]').setInputFiles(join(fixturesDir, file));
    await page.locator('[data-block="logo-fitted"]').waitFor({ state: 'visible' });
    for (const p of ['menu', 'signin', 'tab']) {
      const img = page.locator(`[data-preview="${p}"] img`);
      await img.waitFor();
      assert.ok(await img.evaluate((el) => el.complete && el.naturalWidth > 0), `the ${p} preview shows the logo`);
    }
    assert.deepEqual(await page.locator('[data-block="previews"] figcaption').allInnerTexts(), ['the menu header', 'the sign-in page', 'the browser tab']);
    assert.equal(await page.locator('[data-preview="menu"] .preview-name').innerText(), businessName);
    assert.deepEqual(await layoutProblems(page), [], 'logo step layout');
    await page.screenshot({ path: join(shots, `brand-${label}-logo-step-${size}.png`), fullPage: true });
    if (beforeSave) await beforeSave(o);

    await page.getByRole('button', { name: 'Save logo' }).click();
    await page.getByRole('heading', { name: 'Your colour' }).waitFor();
    assert.match(await page.locator('[data-screen="colour"]').innerText(), /Step 3 of 4/);
    assert.equal(uploads.length, 1);
    const up = uploads[0];
    const headers = await up.allHeaders();
    assert.equal(headers['content-type'], 'image/png');
    assert.equal(headers['x-crm-original-type'], type);
    assert.equal(headers['x-crm-original-bytes'], String(statSync(join(fixturesDir, file)).size));
    const body = up.postDataBuffer();
    assert.ok(body && body.subarray(0, 8).equals(PNG_SIGNATURE), 'the page sends a PNG it drew itself');
    const suggested = await tenantRow(email);
    assert.deepEqual(await page.locator('.swatch[aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.dataset.colour)), [suggested.accent_color], 'the suggested colour is picked');
    assert.equal(await page.locator('[data-sample="button"]').evaluate((el) => getComputedStyle(el).backgroundColor), rgb(suggested.accent_color));
    assert.deepEqual(await layoutProblems(page), [], 'colour step layout');
    await page.screenshot({ path: join(shots, `brand-${label}-colour-step-${size}.png`), fullPage: true });

    await page.getByRole('button', { name: 'Use this colour' }).click();
    await page.getByRole('heading', { name: "You're all set" }).waitFor();
    assert.match(await page.locator('[data-screen="all-set"]').innerText(), /Step 4 of 4/);
    assert.equal(await page.title(), `You're all set · ${businessName}`);
    await page.screenshot({ path: join(shots, `brand-${label}-all-set-${size}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Start using your CRM' }).click();
    await page.getByRole('heading', { name: `Welcome, Ann. This is ${businessName}'s CRM.` }).waitFor();
    const row = await checkBrandedEverywhere(o, size, { email, businessName, label });
    assert.equal(row.logo_kind, 'upload');
    assert.equal(row.accent_source, 'logo', 'the suggested colour was kept');
    return { o, row, email, body, uploads };
  } catch (e) { await o.context.close(); throw e; }
}

// Every stored file of a business, read from the disk store.
function storedFiles(tenantId) {
  const root = join(t.storeDir);
  const out = [];
  const walk = (d) => {
    let names = [];
    try { names = readdirSync(d); } catch { return; }
    for (const n of names) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else out.push({ path: relative(root, p), bytes: readFileSync(p) });
    }
  };
  walk(root);
  return out.filter((f) => f.path.includes(tenantId));
}

// ---- Sign-up with a logo ------------------------------------------------------------------------------------------------

test('e2e.signup_with_png_logo', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const businessName = size === 'phone' ? 'Ocean Grill' : 'Harbour Cafe';
      const r = await signupWithLogo(size, { file: 'logo.png', type: 'image/png', businessName, label: 'png' });
      // The fixture is teal and orange on clear: the colour picked is the teal family, darkened to read on white.
      assert.ok(contrast(r.row.accent_color, '#ffffff') >= 4.5);
      await done(r.o, 'png sign-up');
    });
  }
});

test('e2e.signup_with_jpg_logo', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const businessName = size === 'phone' ? 'Negril Snacks' : 'Treasure Beach Inn';
      const r = await signupWithLogo(size, { file: 'logo.jpg', type: 'image/jpeg', businessName, label: 'jpg' });
      const original = statSync(join(fixturesDir, 'logo.jpg')).size;
      assert.ok(original > 1.8e6 && original < 2 * 1024 * 1024, 'about 1.9 MB');
      assert.ok(r.body.length > 2 * 1024 * 1024, `its PNG is larger than 2 MB (${r.body.length} bytes), and accepted`);
      await done(r.o, 'jpg sign-up');
    });
  }
});

test('e2e.signup_with_svg_logo', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const businessName = size === 'phone' ? 'Purple Plum Cafe' : 'Plum Tree Bistro';
      const r = await signupWithLogo(size, {
        file: 'logo.svg', type: 'image/svg+xml', businessName, label: 'svg',
        async beforeSave(o) {
          // The picture was drawn: its script never ran.
          assert.equal(await o.page.evaluate(() => window.logoScriptRan), undefined);
          assert.notEqual(await o.page.title(), 'the logo script ran');
        },
      });
      const { page } = r.o;
      assert.equal(await page.evaluate(() => window.logoScriptRan), undefined, 'the embedded script never ran');
      assert.deepEqual(r.o.dialogs, [], 'no dialog');
      assert.deepEqual(r.o.consoleLines.filter((l) => !/^Failed to load resource/.test(l)), [], 'no console message');
      // Nothing SVG is stored or served: every stored file is a PNG this server wrote.
      const files = storedFiles(r.row.id).filter((f) => !f.path.includes('#'));
      assert.equal(files.length, 5, files.map((f) => f.path).join(', '));
      for (const f of files) {
        assert.ok(f.bytes.subarray(0, 8).equals(PNG_SIGNATURE), `${f.path} is a PNG`);
        assert.ok(!f.bytes.includes('<svg') && !f.bytes.includes('script'), `${f.path} holds no SVG`);
      }
      const { rows } = await su.query("SELECT DISTINCT content_type FROM crm.files WHERE tenant_id = $1 AND purpose = 'logo'", [r.row.id]);
      assert.deepEqual(rows.map((x) => x.content_type), ['image/png']);
      for (const s of [512, 192, 180, 64, 32]) {
        const res = await page.evaluate(async (u) => { const x = await fetch(u); return { status: x.status, type: x.headers.get('content-type') }; }, `/api/brand/logo-${r.row.logo_hash}-${s}.png`);
        assert.deepEqual(res, { status: 200, type: 'image/png' });
      }
      // The purple of the logo's mark became the accent (darkened as needed).
      const [rr, , bb] = hexToRgb(r.row.accent_color);
      assert.ok(bb > rr, `a purple accent, got ${r.row.accent_color}`);
      await done(r.o, 'svg sign-up');
    });
  }
});

test('e2e.signup_skip_initials_logo', async (tt) => {
  // The letters in the drawn logo: counts of near-black and white pixels.
  const letterInk = (page) => page.evaluate(async () => {
    const img = document.querySelector('[data-block="initials"] .initials-preview');
    if (!img || !img.src) return null;
    await img.decode().catch(() => {});
    if (!img.naturalWidth) return null;   // a newer drawing is still loading
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let dark = 0, white = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 250) continue;
      if (d[i] < 40 && d[i + 1] < 50 && d[i + 2] < 64) dark++;
      if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) white++;
    }
    return { dark, white, src: img.src };
  });
  const waitInk = async (page, want, previousSrc) => {
    const until = Date.now() + 5000;
    for (;;) {
      const ink = await letterInk(page);
      if (ink && ink.src !== previousSrc && want(ink)) return ink;
      if (Date.now() > until) throw new Error(`letters not as expected: ${JSON.stringify(ink)}`);
      await page.waitForTimeout(50);
    }
  };

  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const o = await open(size);
      const { page } = o;
      const businessName = size === 'phone' ? 'Ocean Grill' : 'Orchid Garden';
      const email = `initials.${size}.${stamp()}@ocean.test`;
      try {
        await signUpInPage(page, { businessName, email });
        await page.getByRole('button', { name: 'Skip: make a logo from my initials' }).click();
        const maker = page.locator('[data-block="initials"]');
        await maker.getByRole('heading', { name: 'A logo from your initials' }).waitFor();
        assert.equal(await page.getByLabel('Letters').inputValue(), 'OG', 'the initials of the business name');

        // A dark colour: white letters.
        await maker.getByRole('button', { name: 'Teal' }).click();
        let ink = await waitInk(page, (x) => x.white > 300 && x.dark === 0);
        // A light colour (More colours…): the letters switch to near-black.
        await maker.locator('[data-input="more-colours"]').fill('#fde68a');
        ink = await waitInk(page, (x) => x.dark > 300 && x.white === 0, ink.src);
        for (const p of ['menu', 'signin', 'tab']) await page.locator(`[data-preview="${p}"] img`).waitFor();
        assert.deepEqual(await layoutProblems(page), [], 'initials layout');
        await page.screenshot({ path: join(shots, `brand-initials-logo-step-${size}.png`), fullPage: true });

        await page.getByRole('button', { name: 'Save logo' }).click();
        await page.getByRole('heading', { name: 'Your colour' }).waitFor();
        const row = await tenantRow(email);
        assert.deepEqual([row.logo_kind, row.initials, row.initials_color, row.accent_source], ['initials', 'OG', '#fde68a', 'initials']);
        assert.equal(row.accent_color, fixContrast('#fde68a').color, 'the accent is the light colour darkened to read on white');
        await page.locator('[data-block="darkened"]').waitFor({ state: 'visible' });
        assert.equal(await page.locator('[data-block="darkened"] p').innerText(), 'We darkened it a little so text stays easy to read.');
        await page.screenshot({ path: join(shots, `brand-initials-colour-step-${size}.png`), fullPage: true });
        await page.getByRole('button', { name: 'Use this colour' }).click();
        await page.getByRole('heading', { name: "You're all set" }).waitFor();
        await page.getByRole('button', { name: 'Start using your CRM' }).click();
        await page.getByRole('heading', { name: `Welcome, Ann. This is ${businessName}'s CRM.` }).waitFor();
        await checkBrandedEverywhere(o, size, { email, businessName, label: 'initials' });
        await done(o, 'initials sign-up');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});

test('e2e.signup_too_big_and_wrong_type', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const o = await open(size);
      const { page } = o;
      const uploads = [];
      page.on('request', (r) => { if (new URL(r.url()).pathname === '/api/brand/logo') uploads.push(r.url()); });
      try {
        await signUpInPage(page, { businessName: size === 'phone' ? 'Ocho Rios Grill' : 'Runaway Bay Cafe', email: `toobig.${size}.${stamp()}@ocean.test` });
        const input = page.locator('[data-input="logo-file"]');
        await input.setInputFiles(join(fixturesDir, 'too-big.png'));
        await page.getByText('This file is 2.1 MB. Please choose one under 2 MB.').waitFor();
        assert.equal(await page.locator('[data-block="logo-fitted"]').isVisible(), false);
        await page.screenshot({ path: join(shots, `brand-too-big-${size}.png`), fullPage: true });
        await input.setInputFiles(join(fixturesDir, 'logo.gif'));
        await page.getByText('Please choose a PNG, JPG or SVG picture.').waitFor();
        assert.equal(await page.getByText('This file is 2.1 MB.').count(), 0, 'the newer message replaces the old');
        // A file named .png that is not one is the same wrong type: the bytes decide, not the name.
        await input.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: fixtureFile('wrong-magic.png') });
        await page.getByText('Please choose a PNG, JPG or SVG picture.').waitFor();
        assert.equal(await page.locator('[data-block="logo-fitted"]').isVisible(), false);
        assert.deepEqual(uploads, [], 'nothing was sent');
        // Save without a picture asks for one.
        await page.getByRole('button', { name: 'Save logo' }).click();
        await page.getByText('Please choose a picture first, or make a logo from your initials.').waitFor();
        assert.deepEqual(await layoutProblems(page), [], 'layout with the message');
        await page.screenshot({ path: join(shots, `brand-wrong-type-${size}.png`), fullPage: true });
        await done(o, 'too big and wrong type');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});

// ---- Live changes -------------------------------------------------------------------------------------------------------

test('e2e.accent_change_shows_live_in_second_browser', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const firstName = size === 'phone' ? 'Amber Coffee' : 'Mango Walk Cafe';
      const newName = size === 'phone' ? 'Coral Coffee' : 'Lime Walk Cafe';
      const a = await accountWith({ businessName: firstName });
      const other = await signIn(t, a.email, PASSWORD);
      const one = await open(size, { token: a.token });
      const two = await open(size, { token: other.token });
      try {
        await two.page.goto(`${t.url}/home`);
        await two.page.getByRole('heading', { name: `Welcome, Ann. This is ${firstName}'s CRM.` }).waitFor();
        await two.page.evaluate(() => { window.__sameDocument = 'yes'; });
        const icon0 = await iconHref(two.page);
        assert.match(icon0, /^data:image\/png/, 'no logo yet: the initials icon');
        assert.equal(await visibleLogo(two.page).innerText(), initialsFor(firstName));

        await one.page.goto(`${t.url}/settings/business`);
        await one.page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        assert.deepEqual(await layoutProblems(one.page), [], 'settings layout');
        await one.page.screenshot({ path: join(shots, `brand-settings-${size}.png`), fullPage: true });

        // 1. The name, after the 10-minute window has ended: the code panel first.
        await expireWindow(a.token);
        const before = (await tagged(t, a.email, 'email_code')).length;
        await one.page.getByLabel('Business name').fill(newName);
        const saved = one.page.waitForResponse((r) => new URL(r.url()).pathname === '/api/brand' && r.request().method() === 'PUT' && r.status() === 200);
        await one.page.getByRole('button', { name: 'Save name' }).click();
        await one.page.locator('[data-screen="code-panel"]').waitFor();
        assert.deepEqual(await layoutProblems(one.page), [], 'code panel layout');
        await one.page.screenshot({ path: join(shots, `brand-code-panel-${size}.png`), fullPage: true });
        await typeEmailedCode(one.page, a.email, before);
        await saved;
        let t0 = Date.now();
        await one.page.getByText(`Saved. Everyone in ${newName} sees this now.`).waitFor();
        await two.page.waitForFunction((n) => document.title === `Home · ${n}`, newName, { timeout: 2000 });
        assert.ok(Date.now() - t0 < 2000, `the name arrived in ${Date.now() - t0} ms`);
        assert.equal(await two.page.locator('[data-brand-name]:visible').first().innerText(), newName, 'the header name');
        const icon1 = await iconHref(two.page);
        assert.notEqual(icon1, icon0, 'the tab icon changed (new initials)');
        assert.equal(await visibleLogo(two.page).innerText(), initialsFor(newName));

        // 2. The colour, inside the window now: no second code.
        const codes = (await tagged(t, a.email, 'email_code')).length;
        const colour = one.page.locator('[data-section="colour"]');
        await colour.getByRole('button', { name: 'Violet' }).click();
        const saved2 = one.page.waitForResponse((r) => new URL(r.url()).pathname === '/api/brand' && r.request().method() === 'PUT' && r.status() === 200);
        await colour.getByRole('button', { name: 'Save colour' }).click();
        await saved2;
        t0 = Date.now();
        await two.page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() === '#6d28d9', null, { timeout: 2000 });
        assert.ok(Date.now() - t0 < 2000, `the colour arrived in ${Date.now() - t0} ms`);
        await two.page.waitForFunction((prev) => document.head.querySelector('link[rel="icon"]').getAttribute('href') !== prev, icon1, { timeout: 2000 });
        assert.equal(await two.page.locator('meta[name="theme-color"]').getAttribute('content'), '#6d28d9');
        assert.equal((await tagged(t, a.email, 'email_code')).length, codes, 'the window was still open: no second code');
        assert.equal(await two.page.evaluate(() => window.__sameDocument), 'yes', 'no reload');
        assert.equal(await accentVar(one.page), '#6d28d9', 'the page that saved shows it too');
        assert.deepEqual(await layoutProblems(two.page), [], 'home layout after the change');
        await two.page.screenshot({ path: join(shots, `brand-live-second-browser-${size}.png`), fullPage: true });
        await done(one, 'first browser');
        await done(two, 'second browser');
      } catch (e) { await one.context.close(); await two.context.close(); throw e; }
    });
  }
});

test('e2e.other_business_never_sees_brand', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const a = await accountWith({ businessName: size === 'phone' ? 'Montego Bakery' : 'Falmouth Bakery', logo: 'logo.png', accentColor: '#7a2e0e' });
      const b = await accountWith({ businessName: size === 'phone' ? 'Savanna Salon' : 'Mandeville Salon' });
      const o = await open(size, { token: b.token });
      const { page } = o;
      const seen = [];
      page.on('response', async (r) => {
        const u = new URL(r.url());
        if (u.pathname.startsWith('/v/')) return;   // the app's own files, the same for everyone
        try { seen.push(`${u.pathname}${u.search} ${JSON.stringify(await r.allHeaders())} ${(await r.body()).toString('latin1')}`); } catch { /* a stream */ }
      });
      const cdp = await o.context.newCDPSession(page);
      await cdp.send('Network.enable');
      const events = [];
      cdp.on('Network.eventSourceMessageReceived', (e) => events.push(`${e.eventName} ${e.data}`));
      try {
        await page.goto(`${t.url}/home`);
        await page.getByRole('heading', { name: `Welcome, Ann. This is ${b.row.name}'s CRM.` }).waitFor();
        const until = Date.now() + 3000;
        while (!events.some((e) => e.startsWith('hello')) && Date.now() < until) await page.waitForTimeout(50);
        assert.ok(events.some((e) => e.startsWith('hello')), 'B has a live stream');

        // A changes its name, colour and logo while B's page is open.
        const newName = `${a.row.name} House`;
        assert.equal((await putBrand(t, a, { name: newName, accentColor: '#5b3a8c' })).status, 200);
        assert.equal((await uploadLogo(t, a, fixtureFile('polyglot.png'))).status, 200);
        const aNow = await tenantRow(a.email);
        await page.waitForTimeout(1500);
        await page.goto(`${t.url}/settings/business`);
        await page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        await page.waitForTimeout(500);

        // A's logo addresses, asked for from B's session: the identical 404.
        for (const hash of [a.row.logo_hash, aNow.logo_hash]) {
          for (const s of [512, 192, 64]) {
            const st = await page.evaluate(async (u) => (await fetch(u)).status, `/api/brand/logo-${hash}-${s}.png`);
            assert.equal(st, 404, `A's logo ${s} from B`);
          }
        }
        const html = await page.content();
        const secrets = [a.row.id, a.row.name, newName, a.row.logo_hash, aNow.logo_hash, a.row.signin_link, aNow.signin_link, a.row.accent_color, aNow.accent_color, a.email];
        for (const x of secrets) {
          assert.ok(!html.includes(x), `B's page shows ${x}`);
          for (const r of seen) assert.ok(!r.includes(x), `a response to B mentions ${x}: ${r.slice(0, 80)}`);
          for (const e of events) assert.ok(!e.includes(x), `an event to B mentions ${x}`);
        }
        assert.ok(!events.some((e) => e.startsWith('brand')), "B heard nothing of A's changes");
        assert.ok(seen.length > 5, 'responses were read');
        assert.equal(await accentVar(page), b.row.accent_color);
        await page.screenshot({ path: join(shots, `brand-other-business-${size}.png`), fullPage: true });
        await done(o, 'other business');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});

// ---- The branded sign-in page and emails --------------------------------------------------------------------------------

test('e2e.branded_signin_page', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const a = await accountWith({ businessName: size === 'phone' ? 'Annotto Bay Grill' : 'Black River Kitchen', logo: 'logo.png', accentColor: '#0f766e' });
      const name = a.row.name;
      const oldLink = a.row.signin_link;
      await withPage(size, {}, async (v) => {
        await v.page.goto(`${t.url}/s/${oldLink}`);
        await v.page.locator('h1.signin-name').waitFor();
        assert.equal(await v.page.locator('h1.signin-name').innerText(), name);
        assert.ok(await v.page.locator('img.signin-logo').evaluate((el) => el.complete && el.naturalWidth > 0));
        assert.equal(await v.page.getByRole('button', { name: 'Sign in', exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor), rgb('#0f766e'));
        assert.equal(await v.page.title(), `Sign in · ${name}`);
        assert.equal(await accentVar(v.page), '#0f766e');
        await v.page.screenshot({ path: join(shots, `brand-signin-page-${size}.png`), fullPage: true });

        // The owner makes a new link (Settings › Business and branding), through the code panel.
        const owner = await open(size, { token: a.token });
        try {
          await owner.page.goto(`${t.url}/settings/business`);
          await owner.page.getByRole('heading', { name: 'Business and branding' }).waitFor();
          assert.equal(await owner.page.locator(`[data-signin-link="${oldLink}"]`).innerText(), `${t.url}/s/${oldLink}`);
          await expireWindow(a.token);
          const before = (await tagged(t, a.email, 'email_code')).length;
          await owner.page.getByRole('button', { name: 'Make a new link' }).click();
          await owner.page.getByText('The old link will stop working. Anyone using it will need the new one.').waitFor();
          await owner.page.getByRole('button', { name: 'Yes, make a new link' }).click();
          await typeEmailedCode(owner.page, a.email, before);
          await owner.page.getByText('Your new sign-in link is ready. The old one no longer works.').waitFor();
          const newLink = (await tenantRow(a.email)).signin_link;
          assert.notEqual(newLink, oldLink);
          assert.equal(await owner.page.locator(`[data-signin-link="${newLink}"]`).innerText(), `${t.url}/s/${newLink}`);
          await owner.page.screenshot({ path: join(shots, `brand-new-link-${size}.png`), fullPage: true });
          await done(owner, 'owner');

          // The old link shows the 404 page; the new one shows the brand.
          const res = await v.page.goto(`${t.url}/s/${oldLink}`);
          assert.equal(res.status(), 404);
          await v.page.getByRole('heading', { name: "We couldn't find that page" }).waitFor();
          assert.equal(await v.page.getByText(name).count(), 0, 'nothing of the business on it');
          await v.page.screenshot({ path: join(shots, `brand-old-link-404-${size}.png`), fullPage: true });
          await v.page.goto(`${t.url}/s/${newLink}`);
          await v.page.locator('h1.signin-name').waitFor();
          assert.equal(await v.page.locator('h1.signin-name').innerText(), name);
          await done(v, 'visitor');
        } catch (e) { await owner.context.close(); throw e; }
      });
    });
  }
});

test('e2e.branding_in_emails', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const a = await accountWith({ businessName: size === 'phone' ? 'Lucea Fish Fry' : 'Savanna Grill', logo: 'logo.png', accentColor: '#b91c1c' });
      const res = await t.request('POST', '/api/auth/forgot', { json: { email: a.email }, headers: fromIp(nextIp()) });
      assert.equal(res.status, 202);
      const mail = await waitTagged(t, a.email, 'password_reset');

      // The logo travels inside the email (cid:), as the 192 px PNG of the current logo.
      assert.equal(mail.inline.length, 1);
      const [logo] = mail.inline;
      assert.equal(logo.contentType, 'image/png');
      assert.match(logo.cid, new RegExp(`^logo\\.${a.row.logo_hash}@`));
      const png = Buffer.from(logo.base64, 'base64');
      assert.ok(png.subarray(0, 8).equals(PNG_SIGNATURE));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [192, 192]);
      assert.ok(mail.html.includes(`src="cid:${logo.cid}"`));
      // The business's name and accent colour; the product name only in the footer.
      assert.ok(mail.html.includes(a.row.name) && mail.text.includes(a.row.name));
      assert.ok(mail.html.includes(a.row.accent_color), 'the accent colour');
      assert.equal(mail.html.split('Conroy CRM').length - 1, 1, 'the product name once');
      assert.match(mail.html, /<p style="[^"]*font-size:12px[^"]*">Sent by Conroy CRM for [^<]+\.<\/p>/);
      assert.equal(mail.text.trim().split('\n').at(-1), `Sent by Conroy CRM for ${a.row.name}.`);
      // No outside image addresses: every src is the inline logo, and nothing loads from a URL.
      const srcs = [...mail.html.matchAll(/\ssrc="([^"]*)"/g)].map((m) => m[1]);
      assert.deepEqual(srcs, [`cid:${logo.cid}`]);
      assert.ok(!/url\(|background=|<link|<script/i.test(mail.html));

      // Shown in a mail reader at this size (the cid swapped for the attached bytes): it fits, and nothing else loads.
      await withPage(size, {}, async (v) => {
        await v.page.setContent(mail.html.replace(`cid:${logo.cid}`, `data:image/png;base64,${logo.base64}`));
        const img = v.page.locator('img').first();
        assert.ok(await img.evaluate((el) => el.complete && el.naturalWidth === 192));
        const btn = v.page.getByRole('link', { name: /password/i }).first();
        assert.equal(await btn.evaluate((el) => getComputedStyle(el).backgroundColor), rgb(a.row.accent_color));
        const wide = await v.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(wide <= 1, `the email fits the screen (${wide} px too wide)`);
        await v.page.screenshot({ path: join(shots, `brand-email-${size}.png`), fullPage: true });
        await done(v, 'email');
      });
    });
  }
});

// Finding S6: "Remove logo" asks once more, and "Put the logo back" undoes it (the same picture, the same logo).
test('e2e.remove_logo_asks_then_undo', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const a = await accountWith({ businessName: size === 'phone' ? 'Ocho Rios Pottery' : 'Negril Ices', logo: 'logo.png' });
      const hash = a.row.logo_hash;
      assert.match(hash, /^[0-9a-f]{16}$/);
      await withPage(size, { token: a.token }, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/settings/business`);
        await page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        const card = page.locator('[data-section="logo"]');
        await card.getByRole('button', { name: 'Remove logo' }).click();
        await card.getByText('Everyone in your business will see your initials instead of the logo.').waitFor();
        assert.equal((await tenantRow(a.email)).logo_hash, hash, 'nothing is removed by the first tap');
        const removed = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/brand/logo' && r.request().method() === 'DELETE');
        await card.getByRole('button', { name: 'Yes, remove the logo' }).click();
        assert.equal((await removed).status(), 200);
        await page.getByText('Your logo is removed. Your initials show instead.').waitFor();
        assert.equal((await tenantRow(a.email)).logo_hash, null);
        await page.screenshot({ path: join(shots, `brand-logo-removed-${size}.png`), fullPage: true });
        const back = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/brand/logo' && r.request().method() === 'POST');
        await card.getByRole('button', { name: 'Put the logo back' }).click();
        assert.equal((await back).status(), 200);
        await page.getByText('Your logo is back.').waitFor();
        const row = await tenantRow(a.email);
        assert.equal(row.logo_hash, hash, 'the same logo is back');
        assert.equal(row.logo_kind, 'upload');
        assert.equal(await card.getByRole('button', { name: 'Put the logo back' }).isVisible(), false);
        assert.equal(await card.getByRole('button', { name: 'Remove logo' }).isVisible(), true);
        await done(o, 'remove logo');
      });
    });
  }
});

// Finding S5: a right-to-left business name runs right to left wherever it shows, so a long one is shortened from
// its own end and its first word stays in view (the phone header, the previews, the branded sign-in page).
test('e2e.right_to_left_names', async (tt) => {
  const name = 'مطعم البحر الأزرق للمأكولات البحرية والمشويات الطازجة';
  const a = await accountWith({ businessName: name });
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      await withPage(size, { token: a.token }, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/home`);
        const header = page.locator('.brand-name:visible, .side-brand-name:visible').first();
        await header.waitFor();
        // The first word's box lies inside the element's own box (it was cut off on phones before).
        const firstWordShown = (loc) => loc.evaluate((el) => {
          const node = el.firstChild;
          const r = document.createRange();
          r.setStart(node, 0);
          r.setEnd(node, node.textContent.indexOf(' '));
          const w = r.getBoundingClientRect();
          const e = el.getBoundingClientRect();
          return { dir: getComputedStyle(el).direction, inside: w.left >= e.left - 1 && w.right <= e.right + 1 && w.width > 0 };
        });
        assert.deepEqual(await firstWordShown(header), { dir: 'rtl', inside: true }, 'header');
        assert.equal(await page.locator('.person-chip').innerText(), 'AL', 'the person chip (Latin initials unchanged)');
        await page.screenshot({ path: join(shots, `brand-rtl-home-${size}.png`) });
        await page.goto(`${t.url}/settings/business`);
        await page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        assert.deepEqual(await firstWordShown(page.locator('.preview-name')), { dir: 'rtl', inside: true }, 'menu preview');
        assert.deepEqual(await firstWordShown(page.locator('.preview-signin-name')), { dir: 'rtl', inside: true }, 'sign-in preview');
        await page.goto(`${t.url}/s/${a.row.signin_link}`);
        await page.locator('h1.signin-name').waitFor();
        assert.equal(await page.locator('h1.signin-name').evaluate((el) => getComputedStyle(el).direction), 'rtl');
        assert.equal(await page.locator('[data-block="signin-logo"]').innerText(), 'مب', 'initials pass over the article (finding N6)');
        await done(o, 'right to left');
      });
    });
  }
  // And in the emails: the business name's line carries dir="auto".
  const res = await t.request('POST', '/api/auth/forgot', { json: { email: a.email }, headers: fromIp(nextIp()) });
  assert.equal(res.status, 202);
  const mail = await waitTagged(t, a.email, 'password_reset');
  assert.match(mail.html, new RegExp(`<p dir="auto"[^>]*>${name}</p>`));
});

// Finding N3: a long business name pasted on sign-up is kept whole and answered in words, not cut at 80 characters
// without a word.
test('e2e.long_name_kept_whole', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      await withPage(size, {}, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/sign-up`);
        await page.getByRole('heading', { name: 'Tell us about your business' }).waitFor();
        const long = 'The Very Long Name Of A Family Business In Montego Bay Jamaica Since Nineteen Ninety Ltd';
        assert.ok(long.length > 80);
        await page.getByLabel('Business name').fill(long);
        assert.equal(await page.getByLabel('Business name').inputValue(), long, 'kept whole');
        await page.getByRole('button', { name: 'Create my account' }).click();
        await page.getByText('This is too long. Please shorten it.').waitFor();
        assert.equal(await page.evaluate(() => document.activeElement?.name), 'businessName', 'the box to fix has the focus');
        await done(o, 'long name');
      });
    });
  }
});
