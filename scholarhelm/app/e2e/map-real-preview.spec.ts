// The preview file (docs/design/ScholarHelm-JA-demo.html), Map tab, 28 December
// 2026: the person's own school only, no demo buses, routes or zones, the
// quiet Bus tracking note, and the bundled map when the tile host is blocked
// (as in a viewer that blocks outside connections). No server needed.
// With MAP_SHOTS=1 it also takes the preview pictures for docs/design/map-real/
// (live tiles through the machine's HTTPS proxy, and the blocked case).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const dir = path.resolve(import.meta.dirname, '../../docs/design/map-real');
const SHOTS = process.env.MAP_SHOTS === '1';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const { defaultBrowserType: _b, ...pixel7 } = devices['Pixel 7'];

async function openPreviewMap(browser: Browser, o: { width?: number; height?: number; scheme?: 'light' | 'dark'; block?: boolean; live?: boolean } = {}) {
  const mobile = (o.width ?? 390) < 800;
  const ctx = await browser.newContext({
    ...(mobile ? pixel7 : {}), viewport: { width: o.width ?? 390, height: o.height ?? 844 }, deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile, hasTouch: mobile, colorScheme: o.scheme ?? 'light', proxy: o.live ? proxy : undefined,
  });
  const page = await ctx.newPage();
  if (o.block) await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  // Pick the parish and a school, then the Parent test account, then the Map tab.
  await page.getByRole('button', { name: /St\. Andrew/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Ardenne High/ }).first().click();
  await page.getByRole('button', { name: /^Parent/ }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).first().click();
  await page.getByText(/^Map$/).first().click();
  await expect(page.locator('#bz.v33')).toBeVisible();
  return { ctx, page, errors };
}

const mode = (page: Page) => page.locator('#bz').getAttribute('data-v33-mode');

test.describe('Preview: the Map tab (28 December 2026)', () => {
  test('own school only, no demo buses, routes or zones, and the Bus tracking note', async ({ browser }) => {
    const { ctx, page, errors } = await openPreviewMap(browser, { block: true });
    await expect(page.locator('#bz .v28-pill')).toContainText('Ardenne High');
    await expect(page.locator('#bz .schoolmk')).toHaveCount(1);
    await page.waitForTimeout(1500);
    // No bus markers, other buses, stops, zone, route timeline or "Notify me".
    await expect(page.locator('#bz .busmk:visible, #bz .v28-bus, #bz .v28-stop, #bz [data-v28-notify], #bz .v28-tl, #bz [data-v28-zone]')).toHaveCount(0);
    await expect(page.locator('#bz')).not.toContainText(/Bus \d+ · Live|Demo bus|Notify me/);
    // The bundled map stays when the tile host is blocked, with its credits.
    expect(await mode(page)).toBe('offline');
    await expect(page.getByTestId('v33-credits')).toContainText('Offline map · Roads © OpenStreetMap');
    // Bus tracking: the quiet note, then Close.
    await page.getByRole('button', { name: 'Bus tracking' }).click();
    await expect(page.getByTestId('v33-bus-empty')).toContainText('Live school bus tracking will appear here once your school connects GPS trackers.');
    await page.getByTestId('v33-bus-empty').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByTestId('v33-bus-empty')).toHaveCount(0);
    // Recentre works on the bundled map.
    await page.getByRole('button', { name: 'Recentre on my school' }).click();
    await page.waitForTimeout(900);
    const pin = (await page.locator('#bz .schoolmk').boundingBox())!;
    expect(Math.abs(pin.x + pin.width / 2 - 195)).toBeLessThan(80);
    // The blocked tile host is reported by the browser itself as a failed request; nothing else.
    expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
    await ctx.close();
  });

  test('pictures: live tiles and the blocked case, phone and computer, Day and Night', async ({ browser }) => {
    test.skip(!SHOTS, 'pictures only when MAP_SHOTS=1');
    test.setTimeout(300_000);
    mkdirSync(dir, { recursive: true });
    for (const scheme of ['light', 'dark'] as const) {
      const tag = scheme === 'light' ? 'day' : 'night';
      for (const [name, width, height] of [['mobile', 390, 844], ['desktop', 1440, 900]] as const) {
        const { ctx, page, errors } = await openPreviewMap(browser, { width, height, scheme, live: true });
        await expect.poll(() => mode(page), { timeout: 30_000 }).toBe('tiles');
        await page.waitForFunction(() => { const m = (window as unknown as { __v33Map?: { loaded(): boolean; areTilesLoaded(): boolean } }).__v33Map; return !!m && m.loaded() && m.areTilesLoaded(); }, undefined, { timeout: 30_000 });
        await page.waitForTimeout(1500);
        await expect(page.locator('#bz .v33-pin')).toContainText('Ardenne High');
        await page.screenshot({ path: `${dir}/preview-map-${name}-${tag}.png` });
        expect(errors).toEqual([]);
        await ctx.close();
      }
      const off = await openPreviewMap(browser, { scheme, block: true });
      await off.page.waitForTimeout(2500);
      await off.page.screenshot({ path: `${dir}/preview-map-mobile-offline-${tag}.png` });
      await off.page.getByRole('button', { name: 'Bus tracking' }).click();
      await off.page.waitForTimeout(400);
      await off.page.screenshot({ path: `${dir}/preview-bus-tracking-empty-${tag}.png` });
      await off.ctx.close();
    }
  });
});
