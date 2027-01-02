// The pictures for docs/design/ck7/ (Checkpoint 7, 28 December 2026), taken only with CK7_SHOTS=1
// (otherwise skipped; the checks themselves are in ck7-delete-account and ck7-safe-areas).
// An iPhone at 390 x 844, 2x, with a Dynamic Island and home indicator stood in for (59px top, 34px
// bottom; landscape 59px at the sides and 21px at the bottom), Day and Night. Each picture has a
// "-bands" copy with the inset bands drawn faintly in red, to show nothing sits under them.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, hold, PASSWORD, signInWithEmail } from './helpers';

test.skip(process.env.CK7_SHOTS !== '1', 'pictures only when CK7_SHOTS=1');
const dir = path.resolve(import.meta.dirname, '../../docs/design/ck7');
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
type Insets = { top: number; right: number; bottom: number; left: number };
const PORTRAIT: Insets = { top: 59, right: 0, bottom: 34, left: 0 };
const LANDSCAPE: Insets = { top: 0, right: 59, bottom: 21, left: 59 };

async function newPage(browser: Browser, scheme: 'light' | 'dark', size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, screen: size, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  await ctx.addInitScript(() => {
    const apply = () => {
      try {
        const v = JSON.parse(localStorage.getItem('sh-test-insets') ?? 'null') as Record<string, string> | null;
        if (v) for (const [k, val] of Object.entries(v)) document.documentElement.style.setProperty(k, val);
      } catch { /* ignore */ }
    };
    if (document.documentElement) apply();
    document.addEventListener('DOMContentLoaded', apply);
  });
  await ctx.route(/tiles\.openfreemap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return { ctx, page: await ctx.newPage() };
}
async function setInsets(page: Page, i: Insets) {
  const v = { '--sh-test-safe-top': `${i.top}px`, '--sh-test-safe-right': `${i.right}px`, '--sh-test-safe-bottom': `${i.bottom}px`, '--sh-test-safe-left': `${i.left}px` };
  await page.evaluate((x) => { localStorage.setItem('sh-test-insets', JSON.stringify(x)); for (const [k, val] of Object.entries(x)) document.documentElement.style.setProperty(k, val); }, v);
}
/** The picture, then the same picture with the bands drawn. */
async function shot(page: Page, name: string, i: Insets) {
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dir}/${name}.png` });
  await page.evaluate((b) => {
    const host = document.createElement('div');
    host.id = 'ck7-bands';
    const band = (css: Partial<CSSStyleDeclaration>) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'fixed', background: 'rgba(255, 0, 0, 0.16)', outline: '1px dashed rgba(255, 0, 0, 0.6)', pointerEvents: 'none', zIndex: '2147483647' }, css); host.appendChild(d); };
    if (b.top) band({ top: '0', left: '0', right: '0', height: `${b.top}px` });
    if (b.bottom) band({ bottom: '0', left: '0', right: '0', height: `${b.bottom}px` });
    if (b.left) band({ top: '0', bottom: '0', left: '0', width: `${b.left}px` });
    if (b.right) band({ top: '0', bottom: '0', right: '0', width: `${b.right}px` });
    (document.querySelector('dialog[open]') ?? document.body).appendChild(host);
  }, i);
  await page.screenshot({ path: `${dir}/${name}-bands.png` });
  await page.evaluate(() => document.getElementById('ck7-bands')?.remove());
}
async function ready(page: Page, p: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, p, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
  await page.waitForTimeout(400);
}
async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await setInsets(page, PORTRAIT);
  await signInWithEmail(page, email);
  await getThrough(page);
}

for (const scheme of ['light', 'dark'] as const) {
  const tag = scheme === 'light' ? 'day' : 'night';
  test(`ck7 pictures (${tag})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { ctx, page } = await newPage(browser, scheme);
    // The Privacy Policy, signed out: the app page and the static file.
    await page.goto('/privacy-policy');
    await setInsets(page, PORTRAIT);
    await ready(page, '/privacy-policy');
    await shot(page, `app-privacy-policy-${tag}`, PORTRAIT);
    await page.goto('/legal/privacy-policy.html');
    await shot(page, `static-privacy-policy-${tag}`, PORTRAIT);
    // A parent: Home with the dock, the Map, the family sheet, then Delete my account step by step.
    await signIn(page, 'demo.parent@demohigh.example');
    await page.goto('/today'); await ready(page, '/today');
    await shot(page, `app-home-dock-${tag}`, PORTRAIT);
    const pill = page.locator('[data-child-pill], .sh-child-pill').first();
    if (await pill.isVisible().catch(() => false)) {
      await pill.click();
      await expect(page.locator('dialog[open] [data-family-sheet]')).toBeVisible();
      await page.waitForTimeout(450);
      await shot(page, `app-family-sheet-${tag}`, PORTRAIT);
      await page.keyboard.press('Escape');
    }
    await page.goto('/bus'); await ready(page, '/bus');
    await shot(page, `app-map-${tag}`, PORTRAIT);
    await page.goto('/settings'); await ready(page, '/settings');
    await page.locator('[data-delete-account]').scrollIntoViewIfNeeded();
    await shot(page, `app-settings-delete-row-${tag}`, PORTRAIT);
    await page.getByRole('button', { name: 'Delete my account' }).first().click();
    const sheet = page.locator('dialog[open]');
    await expect(sheet.locator('[data-delete-step="about"]')).toBeVisible();
    await page.waitForTimeout(450);
    await shot(page, `app-delete-sheet-${tag}`, PORTRAIT);
    await sheet.getByRole('button', { name: 'Continue' }).click();
    await expect(sheet.locator('[data-delete-step="reauth"]')).toBeVisible();
    await sheet.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await shot(page, `app-delete-reauth-${tag}`, PORTRAIT);
    await sheet.getByRole('button', { name: /confirm/i }).click();
    await expect(sheet.locator('[data-delete-step="type"]')).toBeVisible();
    await sheet.getByLabel('Type DELETE to confirm').fill('DELETE');
    await shot(page, `app-delete-type-${tag}`, PORTRAIT);
    await sheet.getByRole('button', { name: 'Continue' }).click();
    await expect(sheet.locator('[data-delete-step="final"]')).toBeVisible();
    await shot(page, `app-delete-final-${tag}`, PORTRAIT);
    await hold(sheet.getByRole('button', { name: 'Yes, delete my account' })); // hold to confirm
    await expect(sheet.locator('[data-delete-step="demo"]')).toBeVisible();
    await shot(page, `app-delete-done-demo-${tag}`, PORTRAIT);
    await ctx.close();
    // A primary parent: Progress.
    const p2 = await newPage(browser, scheme);
    await signIn(p2.page, 'demo.primary.parent@demoprimary.example');
    await p2.page.goto('/progress'); await ready(p2.page, '/progress');
    await shot(p2.page, `app-progress-${tag}`, PORTRAIT);
    await p2.ctx.close();
    // Landscape: Home at 844 x 390.
    if (scheme === 'light') {
      const p3 = await newPage(browser, scheme);
      await signIn(p3.page, 'demo.parent@demohigh.example');
      await p3.page.setViewportSize({ width: 844, height: 390 });
      await setInsets(p3.page, LANDSCAPE);
      await p3.page.goto('/today'); await ready(p3.page, '/today');
      await shot(p3.page, 'app-home-landscape-day', LANDSCAPE);
      await p3.page.goto('/settings'); await ready(p3.page, '/settings');
      await shot(p3.page, 'app-settings-landscape-day', LANDSCAPE);
      await p3.ctx.close();
    }
  });
}
