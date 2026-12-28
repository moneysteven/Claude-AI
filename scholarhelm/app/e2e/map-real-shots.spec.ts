// The Map tab, 28 December 2026 (owner: "a clean, real, live interactive map
// of Jamaica"): the LIVE OpenFreeMap tiles checked in a real browser, and the
// pictures for docs/design/map-real/. Runs only with MAP_SHOTS=1 (otherwise
// skipped), because it needs the tile host on the internet: the browser is
// sent through the machine's HTTPS proxy when HTTPS_PROXY is set. Fake demo
// accounts only.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const ON = process.env.MAP_SHOTS === '1';
test.skip(!ON, 'live tiles and pictures only when MAP_SHOTS=1');
const dir = path.resolve(import.meta.dirname, '../../docs/design/map-real');
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;

type Size = { name: string; width: number; height: number; dpr: number; mobile: boolean };
const SIZES: Size[] = [
  { name: 'mobile', width: 390, height: 844, dpr: 2, mobile: true },
  { name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false },
];

async function open(browser: Browser, size: Size, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr, colorScheme: scheme,
    isMobile: size.mobile, hasTouch: size.mobile, proxy,
  });
  await ctx.addInitScript(() => { (window as unknown as { __shKeepDrawing: boolean }).__shKeepDrawing = true; });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return { ctx, page, errors };
}

/** Waits until the live tiles have loaded and the map is still (no tiles or fonts still coming). */
async function tilesSettled(page: Page) {
  await expect(page.locator('[data-live-map]')).toHaveAttribute('data-map-mode', 'tiles', { timeout: 20_000 });
  await page.waitForFunction(() => {
    const m = (window as unknown as { __shMap?: { loaded(): boolean; areTilesLoaded(): boolean } }).__shMap;
    return !!m && m.loaded() && m.areTilesLoaded();
  }, undefined, { timeout: 30_000 });
  await page.waitForTimeout(1200);
}

/** The names the map has drawn on screen right now, from the tile layers (road, place, parish). */
async function shownNames(page: Page, layers: string[]) {
  return page.evaluate((ids) => {
    const m = (window as unknown as { __shMap: { queryRenderedFeatures(o: object): { properties: Record<string, string>; layer: { id: string } }[] } }).__shMap;
    return [...new Set(m.queryRenderedFeatures({ layers: ids }).map((f) => `${f.layer.id}:${f.properties.name ?? f.properties['name:en']}`))];
  }, layers);
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';
  for (const size of SIZES) {
    test(`map real › live tiles, ${size.name} (${mode})`, async ({ browser }) => {
      test.setTimeout(180_000);
      mkdirSync(dir, { recursive: true });
      const { ctx, page, errors } = await open(browser, size, scheme);
      await signInWithEmail(page, 'demo.parent@demohigh.example');
      await getThrough(page);
      await page.goto('/bus');
      await tilesSettled(page);
      await expect(page.locator('.sh-lm-school')).toHaveCount(1);
      await expect(page.getByTestId('lm-credits')).toContainText('© OpenStreetMap contributors · Map tiles: OpenFreeMap');
      await page.screenshot({ path: `${dir}/app-map-${size.name}-${mode}.png` });
      // Street level: real road names around the school.
      const streets = await shownNames(page, ['road-name-minor', 'road-name-mid', 'road-name-major']);
      expect(streets.length).toBeGreaterThan(0);
      console.log(`${size.name} ${mode} street names:`, streets.join(', '));
      // The island: parish towns and parish names.
      await page.evaluate(() => (window as unknown as { __shMap: { fitBounds(b: object, o: object): void } }).__shMap.fitBounds([[-78.37, 17.7], [-76.18, 18.53]], { padding: 16, duration: 0 }));
      await tilesSettled(page);
      const island = await shownNames(page, ['place-city', 'place-town', 'parish-name']);
      for (const town of ['Kingston', 'Montego Bay']) expect(island).toContain(`place-city:${town}`);
      expect(island.filter((x) => x.startsWith('parish-name:')).length).toBeGreaterThanOrEqual(size.name === 'desktop' ? 10 : 5);
      if (size.name === 'desktop') {
        expect(island.some((x) => x.startsWith('place-town:'))).toBe(true);
        expect(island).toContain('place-town:Savanna-la-Mar');
      }
      console.log(`${size.name} ${mode} island names:`, island.join(', '));
      await page.screenshot({ path: `${dir}/app-map-island-${size.name}-${mode}.png` });
      // Privacy: no POI or school layer in the style at all.
      const ids = await page.evaluate(() => (window as unknown as { __shMap: { getStyle(): { layers: { id: string; 'source-layer'?: string }[] } } }).__shMap.getStyle().layers.map((l) => `${l.id}|${l['source-layer'] ?? ''}`));
      expect(ids.filter((x) => /poi|school|aerodrome_label|housenumber/.test(x))).toEqual([]);
      // The quiet Bus tracking note (back on the school first).
      await page.getByTestId('map-recentre').click();
      await page.waitForTimeout(1300);
      await tilesSettled(page);
      await page.getByTestId('map-bus').click();
      await expect(page.getByTestId('lm-bus-empty')).toContainText('Live school bus tracking will appear here once your school connects GPS trackers.');
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${dir}/app-bus-tracking-empty-${size.name}-${mode}.png` });
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
