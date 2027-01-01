// Pictures for the owner (31 December 2026): the Board Pack, the Map and the count-up, in the real
// app, iPhone 390 x 844 (2x) and computer 1440 x 900, Day and Night, plus a short webm of the numbers
// counting up. Only with BPM_SHOTS=1 (they take a while). Writes docs/design/boardpack-map-countup/.
import { mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DIR = path.resolve(import.meta.dirname, '../../docs/design/boardpack-map-countup');
const SHOTS = process.env.BPM_SHOTS === '1';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const { defaultBrowserType: _b, ...iphone } = devices['iPhone 13'];
const SIZES = [['iphone', 390, 844], ['desktop', 1440, 900]] as const;

async function ctxFor(browser: Browser, width: number, height: number, scheme: 'light' | 'dark', video?: string) {
  const mobile = width < 800;
  return browser.newContext({
    ...(mobile ? iphone : {}), viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile,
    colorScheme: scheme, proxy, ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}),
  });
}
async function settle(page: Page, ms = 1600) { await page.waitForTimeout(ms); }

test.describe('Pictures: Board Pack, Map, count-up (app)', () => {
  test.skip(!SHOTS, 'pictures only when BPM_SHOTS=1');
  test.setTimeout(600_000);

  test('Board Pack, phone and computer, Day and Night', async ({ browser }) => {
    mkdirSync(DIR, { recursive: true });
    for (const scheme of ['light', 'dark'] as const) {
      for (const [name, w, h] of SIZES) {
        const ctx = await ctxFor(browser, w, h, scheme);
        const page = await ctx.newPage();
        await signInWithEmail(page, 'demo.admin@demohigh.example');
        await getThrough(page);
        await page.goto('/board-pack');
        await expect(page.locator('[data-bp-cover]')).toBeVisible({ timeout: 15_000 });
        await settle(page);
        await page.screenshot({ path: `${DIR}/app-boardpack-${name}-${scheme}.png` });
        if (name === 'iphone') {
          await page.locator('[data-bp-section="bp-academic"]').scrollIntoViewIfNeeded().catch(() => undefined);
          await page.locator('[data-bp-subject] button').first().click().catch(() => undefined);
          await settle(page);
          await page.screenshot({ path: `${DIR}/app-boardpack-${name}-${scheme}-results.png` });
          await page.locator('[data-bp-foot]').scrollIntoViewIfNeeded();
          await settle(page, 2000);
          await page.screenshot({ path: `${DIR}/app-boardpack-${name}-${scheme}-footer.png` });
        }
        await ctx.close();
      }
    }
  });

  test('Map, phone and computer, Day and Night (live tiles when they can be reached)', async ({ browser }) => {
    mkdirSync(DIR, { recursive: true });
    for (const scheme of ['light', 'dark'] as const) {
      for (const [name, w, h] of SIZES) {
        const ctx = await ctxFor(browser, w, h, scheme);
        const page = await ctx.newPage();
        await signInWithEmail(page, 'demo.parent@demohigh.example');
        await getThrough(page);
        await page.goto('/bus');
        await expect(page.locator('[data-live-map]')).toHaveAttribute('data-map-mode', /^(tiles|offline|flat)$/, { timeout: 20_000 });
        await page.waitForFunction(() => { const m = (window as unknown as { __shMap?: { loaded?: () => boolean; areTilesLoaded?: () => boolean } }).__shMap; return !!m && (!m.loaded || (m.loaded() && m.areTilesLoaded!())); }, undefined, { timeout: 30_000 }).catch(() => undefined);
        await settle(page, 2500);
        await page.screenshot({ path: `${DIR}/app-map-${name}-${scheme}.png` });
        if (name === 'iphone') {
          await page.getByTestId('lm-capsule').click();
          await settle(page, 900);
          await page.screenshot({ path: `${DIR}/app-map-${name}-${scheme}-half.png` });
          await page.getByRole('button', { name: 'My Bus Zone' }).click();
          await settle(page, 900);
          await page.screenshot({ path: `${DIR}/app-map-${name}-${scheme}-zone.png` });
        }
        await ctx.close();
      }
    }
  });

  test('count-up clip: Admin Home, Board Pack, Parent Progress (webm)', async ({ browser }) => {
    mkdirSync(DIR, { recursive: true });
    const tmp = path.join(DIR, '.video');
    const ctx = await ctxFor(browser, 390, 844, 'light', tmp);
    const page = await ctx.newPage();
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/today');
    await settle(page, 1800);
    await page.goto('/board-pack');
    await settle(page, 1800);
    await page.mouse.wheel(0, 700);
    await settle(page, 1600);
    // Sign out (clear the saved session), then sign in as the parent in the same recording.
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.context().clearCookies();
    await page.goto('/');
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/today');
    await settle(page, 1500);
    await page.goto('/marks');
    await settle(page, 3200);
    const v = page.video();
    await ctx.close();
    if (v) renameSync(await v.path(), `${DIR}/app-countup.webm`);
  });
});
