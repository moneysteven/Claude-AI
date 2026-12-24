// Pictures of V20 (owner, December 2026: screens open out of the card you
// tapped and close back into it; a back button on every inner screen; "Add
// to real app") and of the V19 light behind it, into docs/design/v20-app/:
// 390 px wide, device scale 2, Day and Night. The movement is stopped part of
// the way through for the "mid" pictures. Runs only with V20_SHOTS=1
// (otherwise skipped). Fake demo accounts only; nothing is changed.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/v20-app`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test.skip(process.env.V20_SHOTS !== '1', 'pictures only when V20_SHOTS=1');
test.describe.configure({ mode: 'serial' });

async function phone(browser: Browser, scheme: Scheme) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
  return { ctx, page, errors };
}

const file = (name: string, scheme: Scheme) => `${shotDir}/${name}-${scheme === 'light' ? 'day' : 'night'}.png`;

async function shot(page: Page, name: string, scheme: Scheme, wait = 900) {
  mkdirSync(shotDir, { recursive: true });
  await page.waitForFunction(() => !document.querySelector('.sh-skeleton'), undefined, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(wait);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${name}: no sideways scroll`).toBe(true);
  await page.screenshot({ path: file(name, scheme) });
}

/** Stops the movement part of the way through (as soon as its layer is there), takes the picture, lets it finish. */
async function midShot(page: Page, layer: string, at: number, name: string, scheme: Scheme) {
  mkdirSync(shotDir, { recursive: true });
  await page.waitForFunction((sel) => {
    const box = document.querySelector(sel);
    return !!box && box.getAnimations({ subtree: true }).length > 0;
  }, layer, { timeout: 3000, polling: 'raf' });
  // Only the movement's own animations (the light behind keeps its place).
  await page.evaluate((ms) => {
    for (const a of document.getAnimations()) if (!(a as CSSAnimation).animationName) { a.pause(); a.currentTime = ms; }
  }, at);
  await page.screenshot({ path: file(name, scheme), animations: 'allow' });
  await page.evaluate(() => { for (const a of document.getAnimations()) if (!(a as CSSAnimation).animationName) a.play(); });
  await expect(page.locator('.sh-z-layer')).toHaveCount(0, { timeout: 3000 });
}

for (const scheme of SCHEMES) {
  test(`v20 shots › welcome and sign-in (${scheme})`, async ({ browser }) => {
    const { ctx, page, errors } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await page.evaluate(() => localStorage.removeItem('sh-signin-role'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await shot(page, 'welcome', scheme);
    await page.getByRole('button', { name: /^Student\b/ }).click();
    await midShot(page, '.sh-z-under', 110, 'welcome-open-mid', scheme);
    await shot(page, 'sign-in-back', scheme);
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });

  test(`v20 shots › parent (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page, errors } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await expect(page).toHaveURL(/\/today$/);
    await shot(page, 'home', scheme);
    // Open: the consent card grows into its screen.
    await page.locator('#main .sh-page a[href="/privacy"]').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.locator('#main .sh-page a[href="/privacy"]').first().click();
    await midShot(page, '.sh-z-under', 110, 'open-mid', scheme);
    await shot(page, 'open-settled', scheme);
    // Close: back shrinks it into the card.
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await midShot(page, '.sh-z-over', 90, 'close-mid', scheme);
    await shot(page, 'close-settled', scheme, 200);
    // An inner screen with the back button.
    await page.goto('/settings');
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
    await shot(page, 'inner-back', scheme);
    await page.goto('/bus');
    await expect(page.locator('[data-shell] #page-title')).toBeAttached();
    await shot(page, 'bus', scheme, 1500);
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });

  test(`v20 shots › sheet (${scheme})`, async ({ browser }) => {
    const { ctx, page, errors } = await phone(browser, scheme);
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/timetable');
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
    let lesson = page.locator('#main .sh-page button[data-tap]').first();
    if (!(await lesson.isVisible().catch(() => false))) {
      await page.getByRole('tab', { name: /week/i }).or(page.getByRole('button', { name: /^week$/i })).first().click();
      lesson = page.locator('#main .sh-page table button').first();
    }
    await lesson.click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await shot(page, 'sheet-back', scheme, 600);
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });
}
