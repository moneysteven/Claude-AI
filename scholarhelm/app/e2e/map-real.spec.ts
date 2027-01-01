// The Map tab (owner, Monday 28 December 2026): "a clean, real, live
// interactive map of Jamaica with accurate roads, towns, parishes, and school
// pins, with NO fake moving buses and NO fake bus routes for now."
// Runs against the local Supabase with the demo data. The map draws the live
// OpenFreeMap tiles when the browser can reach them, else the bundled offline
// map; every check below holds for both. One test blocks the tile host to
// check the offline map on purpose; the live tiles' names are checked in
// e2e/map-real-shots.spec.ts (MAP_SHOTS=1).
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const PARENT = 'demo.parent@demohigh.example';
type Cam = { lng: number; lat: number; zoom: number; bearing: number; pitch: number };
const cam = (page: Page) => page.evaluate(() => {
  const m = (window as unknown as { __shMap: { getCenter(): { lng: number; lat: number }; getZoom(): number; getBearing(): number; getPitch(): number } }).__shMap;
  const c = m.getCenter();
  return { lng: c.lng, lat: c.lat, zoom: m.getZoom(), bearing: m.getBearing(), pitch: m.getPitch() } as Cam;
});
const jump = (page: Page, o: object) => page.evaluate((o) => (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap.jumpTo(o), o);

/** Signs in, opens the Map tab and waits for the map and the school pin. Collects console errors. */
async function openMap(page: Page, email = PARENT) {
  const errors: string[] = [];
  const asked: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await signInWithEmail(page, email);
  await getThrough(page);
  page.on('request', (r) => asked.push(r.url())); // from the Map tab on (Home has its own bus row)
  await page.goto('/bus');
  await expect(page.locator('[data-live-map]')).toBeVisible();
  await expect(page.locator('[data-live-map]')).toHaveAttribute('data-map-mode', /^(tiles|offline|flat)$/, { timeout: 15_000 });
  await expect(page.locator('.sh-lm-school')).toHaveCount(1);
  await page.waitForFunction(() => !!(window as unknown as { __shMap?: object }).__shMap);
  return { errors, asked };
}

test.describe('Map tab: the real map of Jamaica (28 December 2026)', () => {
  test('full-bleed map, own school pin only, no buses or routes, zero console errors', async ({ page }) => {
    const { errors, asked } = await openMap(page);
    // Edge to edge: the map fills the whole screen.
    const box = (await page.locator('[data-live-map] .sh-lm-canvas').boundingBox())!;
    const vp = page.viewportSize()!;
    expect(box.x).toBe(0);
    expect(box.width).toBe(vp.width);
    expect(Math.round(box.y + box.height)).toBe(vp.height);
    await expect(page.locator('.maplibregl-canvas')).toBeVisible();
    // The school pin: emerald crest and the school's name.
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    const crest = await page.locator('.sh-lm-school .sh-lm-crest').evaluate((e) => getComputedStyle(e).backgroundColor);
    const emerald = await page.evaluate(() => { const d = document.createElement('i'); d.style.color = 'var(--lm-emerald)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    expect(crest).toBe(emerald);
    // No bus markers, routes, stops or zones; no bus layers in the map style.
    await expect(page.locator('.sh-lm-bus, .sh-lm-stop, .sh-lm-zonepin, [data-bus-id]')).toHaveCount(0);
    const layers = await page.evaluate(() => (window as unknown as { __shMap: { getStyle(): { layers: { id: string }[]; sources: Record<string, unknown> } } }).__shMap.getStyle());
    expect(layers.layers.map((l) => l.id).filter((id) => /route|bus|zone|stop/.test(id))).toEqual([]);
    expect(Object.keys(layers.sources).filter((id) => /route|bus|zone/.test(id))).toEqual([]);
    // The map asks for no bus data at all (no bus list, no live positions).
    await page.waitForTimeout(1500);
    expect(asked.filter((u) => /school_buses|bus_positions/.test(u))).toEqual([]);
    // Privacy: no point-of-interest or school layer from the tiles (only our own pin).
    expect(layers.layers.map((l) => l.id).filter((id) => /poi|school/.test(id))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Bus tracking opens a quiet note, and closes again', async ({ page }) => {
    await openMap(page);
    await expect(page.getByTestId('lm-bus-empty')).toHaveCount(0);
    await page.getByRole('button', { name: 'Bus tracking' }).click();
    await expect(page.getByTestId('lm-bus-empty')).toContainText('Live school bus tracking will appear here once your school connects GPS trackers.');
    await expect(page.getByRole('button', { name: 'Bus tracking' })).toHaveAttribute('aria-expanded', 'true');
    await page.getByTestId('lm-bus-empty').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByTestId('lm-bus-empty')).toHaveCount(0);
    // Stage 1 Checkpoint 1 (owner, 31 December 2026): the credits sit in the "Map info" pill, one tap away.
    await expect(page.locator('summary.sh-map-info-pill')).toBeVisible();
  });

  test('Recentre brings the map back to the school, flat and north up', async ({ page }) => {
    await openMap(page);
    await jump(page, { center: [-77.92, 18.47], zoom: 10, bearing: 50, pitch: 40 });
    const away = await cam(page);
    expect(away.zoom).toBe(10);
    await page.getByRole('button', { name: 'Recentre on my school' }).click();
    // Wait for the glide to finish (checking only isMoving() could read the map before the glide starts).
    await page.waitForFunction(() => {
      const m = (window as unknown as { __shMap: { isMoving(): boolean; getZoom(): number } }).__shMap;
      return !m.isMoving() && Math.abs(m.getZoom() - 15.5) < 0.05;
    }, undefined, { timeout: 8000 });
    await page.waitForTimeout(300);
    const back = await cam(page);
    expect(back.zoom).toBeCloseTo(15.5, 1);
    expect(back.bearing).toBeCloseTo(0, 3);
    expect(back.pitch).toBeCloseTo(0, 3);
    // The school's pin is on screen, near the middle.
    const pin = (await page.locator('.sh-lm-school .sh-lm-crest').boundingBox())!;
    const vp = page.viewportSize()!;
    expect(Math.abs(pin.x + pin.width / 2 - vp.width / 2)).toBeLessThan(40);
    expect(pin.y).toBeGreaterThan(60);
    expect(pin.y).toBeLessThan(vp.height - 200);
  });

  test('the map stays around Jamaica, and can zoom out to the whole island', async ({ page }) => {
    await openMap(page);
    // Try to go to Havana: the middle of the view stays around Jamaica.
    await jump(page, { center: [-82.38, 23.13], zoom: 9 });
    let c = await cam(page);
    expect(c.lng).toBeGreaterThanOrEqual(-78.75);
    expect(c.lat).toBeLessThanOrEqual(18.85);
    // Try to zoom out to the world: it stops at the island.
    await jump(page, { center: [-77.3, 18.1], zoom: 2 });
    c = await cam(page);
    expect(c.zoom).toBe(7);
    // Turning and tilting are on (two fingers on a phone, right-drag on a computer).
    const gestures = await page.evaluate(() => {
      const m = (window as unknown as { __shMap: { dragRotate: { isEnabled(): boolean }; touchPitch: { isEnabled(): boolean }; touchZoomRotate: { isEnabled(): boolean }; scrollZoom: { isEnabled(): boolean } } }).__shMap;
      return [m.dragRotate.isEnabled(), m.touchPitch.isEnabled(), m.touchZoomRotate.isEnabled(), m.scrollZoom.isEnabled()];
    });
    expect(gestures).toEqual([true, true, true, true]);
  });

  test('Day and Night: the map takes the dark colours at Night', async ({ browser }) => {
    for (const scheme of ['light', 'dark'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await openMap(page);
      const got = await page.evaluate(() => {
        const m = (window as unknown as { __shMap: { getStyle(): { layers: { id: string; paint?: Record<string, unknown> }[] } } }).__shMap;
        const bg = m.getStyle().layers.find((l) => l.paint && 'background-color' in l.paint)!.paint!['background-color'];
        const land = getComputedStyle(document.documentElement).getPropertyValue('--lm-land').trim();
        const sea = getComputedStyle(document.documentElement).getPropertyValue('--lm-sea').trim();
        return { bg, land, sea };
      });
      expect([got.land, got.sea]).toContain(got.bg);
      // 31 December 2026 (Part 2): the owner replaced the cold Night land (#14171c) with a warm charcoal.
      if (scheme === 'dark') expect(got.land).toBe('#1c1a17');
      else expect(got.land).toBe('#f5f0e6');
      await ctx.close();
    }
  });

  test('no signal for the tile host: the bundled offline map of Jamaica, with parish names', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('internetdisconnected'));
    const { errors } = await openMap(page);
    await expect(page.locator('[data-live-map]')).toHaveAttribute('data-map-mode', 'offline');
    await expect(page.getByTestId('lm-credits')).toContainText('Offline map · Roads © OpenStreetMap');
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    // Zoomed out, the parish names are drawn (in the phone's own font, no download).
    await jump(page, { center: [-77.3, 18.1], zoom: 8.5 });
    await page.waitForTimeout(500);
    const inked = await page.locator('.sh-lm-labels').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
      return n;
    });
    expect(inked).toBeGreaterThan(500);
    // A blocked tile host is reported by the browser itself as a failed request; nothing else.
    expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
  });

  test('a phone with no WebGL gets the plain map with the school pin', async ({ page }) => {
    await page.addInitScript(() => { (window as unknown as { __shNoWebGL: boolean }).__shNoWebGL = true; });
    await openMap(page);
    await expect(page.locator('[data-live-map]')).toHaveAttribute('data-map-mode', 'flat');
    await expect(page.locator('.sh-lm-flat')).toBeVisible();
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await expect(page.getByText('Simple map: this phone cannot draw the full map')).toBeVisible();
    await expect(page.locator('.sh-lm-bus')).toHaveCount(0);
  });

  test('a teacher sees their own school on the map and the same Bus tracking note', async ({ page }) => {
    await openMap(page, 'demo.teacher@demohigh.example');
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await page.getByRole('button', { name: 'Bus tracking' }).click();
    await expect(page.getByTestId('lm-bus-empty')).toContainText('once your school connects GPS trackers');
    await expect(page.getByTestId('lm-bus-empty')).not.toContainText('School Bus Tracking is off');
  });
});
