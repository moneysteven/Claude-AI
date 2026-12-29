// Four small fixes (owner, Tuesday 29 December 2026: "Fix those") in the preview file
// (docs/design/ScholarHelm-JA-demo.html, layer v38). No server needed.
//  - The Map's school pin is the small school building from the top bar, not a shield with a tick.
//  - A primary-school family's Map tab is the real map on their own school, in their own parish, with
//    their school pin and the honest bus note; never "No school bus", a bus or another school.
//  - An approximate pin says "Approximate location" on the pin and in the card.
//  - The Day red "Support" ink is red (#c42f25), Night #ff453a.
// With FIX_SHOTS=1 it also takes the preview pictures for docs/design/fixes-dec29/ (FIX_TAG=before|after;
// FIX_PREVIEW points at another copy of the preview, for the "before" pictures; FIX_LIVE=1 lets the live
// map tiles load through HTTPS_PROXY, for pictures only).
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const PREVIEW = process.env.FIX_PREVIEW ?? path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html');
const FILE = `file://${PREVIEW}`;
const SHOTS = process.env.FIX_SHOTS === '1';
const LIVE = process.env.FIX_LIVE === '1' && !!process.env.HTTPS_PROXY;
const TAG = process.env.FIX_TAG ?? 'after';
const before = TAG === 'before' && SHOTS;
const dir = path.resolve(import.meta.dirname, '../../docs/design/fixes-dec29');
type Pick = { parish: RegExp; kind: RegExp; school: RegExp; primary?: boolean };
const HIGH: Pick = { parish: /Westmoreland/, kind: /^High school$/, school: /Little London High/ };
const PRIMARY: Pick = { parish: /Westmoreland/, kind: /^Primary$/, school: /Beaufort Primary/, primary: true };
const APPROX: Pick = { parish: /Westmoreland/, kind: /^Primary$/, school: /Cairn Curran Primary/, primary: true };

async function openParent(browser: Browser, pick: Pick, scheme: 'light' | 'dark' = 'light') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme,
    ...(LIVE ? { proxy: { server: process.env.HTTPS_PROXY! } } : {}) });
  const page = await ctx.newPage();
  if (!LIVE) await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: pick.parish }).first().click();
  await page.getByText(pick.kind).first().click();
  await page.getByRole('button', { name: pick.school }).first().click();
  await page.getByRole('button', { name: /^Parent/ }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(0).click();
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}
async function openMapTab(page: Page) {
  await page.locator('#tabbar').getByText('Map', { exact: true }).click();
  await page.waitForTimeout(LIVE ? 6000 : 1500);
}
const shot = async (page: Page, name: string) => { if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${TAG}-preview-${name}.png` }); } };
/** The school-glyph mask the map's school pin is drawn with. */
const pinGlyph = (page: Page) => page.locator('#bz .schoolmk i').first().evaluate((e) => getComputedStyle(e, '::after').maskImage || getComputedStyle(e, '::after').webkitMaskImage);
const busMarkers = (page: Page) => page.locator('#bz .busmk, #bz .v28-bus, #bz .v28-stop, #bz .v33-live .bz-bus').filter({ visible: true });

test('preview: a primary-school parent sees the real map on their own school, with the honest bus note', async ({ browser }) => {
  const { ctx, page, errors } = await openParent(browser, PRIMARY);
  await openMapTab(page);
  await shot(page, 'primary-map');
  test.skip(before, 'pictures only');
  await expect(page.getByText(/No school bus/)).toHaveCount(0);
  await expect(page.locator('#bz')).toBeVisible();
  await expect(page.locator('#bz .v28-pill b')).toHaveText('Beaufort Primary');
  await expect(page.locator('#bz .v28-tag')).toHaveText('Westmoreland');
  // Only their own school's pin; no buses, stops or routes.
  await expect(page.locator('#bz .schoolmk')).toHaveCount(1);
  await expect(page.locator('#bz .schoolmk')).toContainText('Beaufort Primary');
  await expect(busMarkers(page)).toHaveCount(0);
  await page.locator('#bz [data-v33="bus"]').click();
  await expect(page.getByTestId('v33-bus-empty')).toContainText('Live school bus tracking will appear here once your school connects GPS trackers.');
  await shot(page, 'primary-map-bus-note');
  // The tab bar still works: Home, then back to the map.
  await page.locator('#tabbar').getByText('Home', { exact: true }).click();
  await expect(page.locator('#bz')).toBeHidden();
  await openMapTab(page);
  await expect(page.locator('#bz')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: the map school pin is the school building from the top bar, Day and Night', async ({ browser }) => {
  for (const scheme of ['light', 'dark'] as const) {
    const { ctx, page, errors } = await openParent(browser, HIGH, scheme);
    await openMapTab(page);
    await shot(page, `map-pin-${scheme === 'light' ? 'day' : 'night'}`);
    if (!before) {
      await expect(page.locator('#bz .schoolmk')).toHaveCount(1);
      const glyph = decodeURIComponent(await pinGlyph(page));
      expect(glyph).toContain('M12 2.6 21.4 7.7'); // the V36 building's roof
      expect(glyph.match(/<rect/g)?.length).toBe(5); // four columns and a base
      const box = (await page.locator('#bz .schoolmk i').first().boundingBox())!;
      expect(Math.round(box.width)).toBe(30); // the pin keeps its size
      expect(errors).toEqual([]);
    }
    await ctx.close();
  }
  test.skip(before, 'pictures only');
  // The live tiles' pin (drawn when the tile host answers) uses the same building, not V33's shield.
  const html = readFileSync(PREVIEW, 'utf8');
  expect(html).toContain('v38Pin(pin, sc);');
  expect(html).not.toContain('pin.innerHTML = `<i aria-hidden="true">${V33_SHIELD}</i>');
});

test('preview: an approximate pin says "Approximate location" on the pin and in the card', async ({ browser }) => {
  const { ctx, page, errors } = await openParent(browser, APPROX);
  await openMapTab(page);
  await shot(page, 'approx-pin');
  test.skip(before, 'pictures only');
  await expect(page.locator('#bz .schoolmk .v25-approx')).toHaveText('Approximate location');
  await expect(page.locator('#bz .v25-status')).toContainText('Approximate location. The pin for Cairn Curran Primary is near the school, not on its gate.');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: the grading ink colours, Day and Night', async ({ browser }) => {
  test.skip(before, 'pictures only');
  const want = { light: ['rgb(18, 122, 83)', 'rgb(168, 88, 12)', 'rgb(196, 47, 37)'], dark: ['rgb(48, 209, 88)', 'rgb(255, 159, 10)', 'rgb(255, 69, 58)'] };
  for (const scheme of ['light', 'dark'] as const) {
    const { ctx, page } = await openParent(browser, HIGH, scheme);
    const got = await page.evaluate(() => ['good', 'watch', 'support'].map((b) => {
      const s = document.createElement('span');
      s.style.color = `var(--ck2-${b}-ink, rgb(1, 2, 3))`;
      document.body.appendChild(s);
      const c = getComputedStyle(s).color;
      s.remove();
      return c;
    }));
    expect(got).toEqual(want[scheme]);
    await ctx.close();
  }
});
