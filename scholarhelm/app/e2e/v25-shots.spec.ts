// Stage 4 of the master prompt (Saturday 26 December 2026): pictures of the
// real app's picker and Bus map into docs/design/v25/, 390 px wide, device
// scale 2, Day and Night. Runs only with V25_SHOTS=1 (otherwise skipped).
// Fake demo accounts and invented schools only. The build machine cannot
// reach OpenStreetMap's tile server, so the map tiles are answered with a
// blank picture: the pictures show the pin, its name and the controls on an
// empty map.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser } from '@playwright/test';
import { chooseRole, getThrough, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const dir = `${here}../../docs/design/v25`;
const ON = process.env.V25_SHOTS === '1';
test.skip(!ON, 'pictures only when V25_SHOTS=1');

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
  return { ctx, page };
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';
  test(`shots › picker (${mode})`, async ({ browser }) => {
    mkdirSync(dir, { recursive: true });
    const { ctx, page } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.getByRole('button', { name: 'Find your school' }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your school' });
    await expect(dialog.getByRole('heading', { name: 'Choose your parish' })).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-picker-1-parish-${mode}.png` });
    await dialog.getByRole('button', { name: /^St Andrew/ }).click();
    await expect(dialog.getByRole('heading', { name: 'Primary or high school?' })).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/app-picker-2-type-${mode}.png` });
    await dialog.getByRole('button', { name: 'High school' }).click();
    await expect(dialog.getByRole('heading', { name: 'High schools in St Andrew' })).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/app-picker-3-school-list-${mode}.png` });
    await ctx.close();
  });

  test(`shots › picker, location not confirmed (${mode})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await page.route('**/functions/v1/set-up', async (r) => {
      const body = r.request().postDataJSON() as { action: string };
      if (body.action === 'parishes') return r.fulfill({ json: { counts: { westmoreland: 3 } } });
      return r.fulfill({ json: { schools: [
        { name: 'Test Pinned Primary', short_code: 'TPP', primary: true, is_demo: true, level: 'primary', has_pin: true },
        { name: 'Test Unpinned Primary', short_code: 'TUP', primary: true, is_demo: true, level: 'primary', has_pin: false },
      ] } });
    });
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.getByRole('button', { name: 'Find your school' }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your school' });
    await dialog.getByRole('button', { name: /^Westmoreland/ }).click();
    await dialog.getByRole('button', { name: 'Primary' }).click();
    await expect(dialog.getByText('Location not confirmed')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/app-picker-3-school-location-not-confirmed-${mode}.png` });
    await ctx.close();
  });

  test(`shots › map at street zoom, zoomed out (${mode})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.locator('[data-live-map]')).toBeVisible(); // Checkpoint 4: the Live Map
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-map-street-demo-high-${mode}.png` });
    await page.evaluate(() => (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap.jumpTo({ zoom: 11 })); // as a pinch would
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-map-zoomed-out-parish-${mode}.png` });
    await page.evaluate(() => (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap.jumpTo({ zoom: 7 }));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-map-zoomed-out-island-${mode}.png` });
    await ctx.close();
  });

  test(`shots › two schools, approximate, location not confirmed (${mode})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    let answer: unknown[] = [
      { school_id: '00000000-0000-4000-8000-0000000000a1', school_name: 'Demo High School', parish: 'st_andrew', lat: 18.0127, lng: -76.7969, label: null, is_demo_pin: true, is_approx: false },
      { school_id: '00000000-0000-4000-8000-0000000000a2', school_name: 'Demo Primary School', parish: 'st_andrew', lat: 18.0175, lng: -76.742, label: null, is_demo_pin: true, is_approx: true },
    ];
    await page.route('**/rest/v1/rpc/my_school_places*', (r) => r.fulfill({ json: answer }));
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.locator('[data-live-map]')).toBeVisible(); // Checkpoint 4: the Live Map
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-map-two-schools-first-${mode}.png` });
    await page.getByRole('tab', { name: 'Demo Primary School' }).click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-map-approximate-location-${mode}.png` });
    answer = [{ school_id: '00000000-0000-4000-8000-0000000000a3', school_name: 'Test Unpinned Primary', parish: 'westmoreland', lat: null, lng: null, label: null, is_demo_pin: false, is_approx: false }];
    await page.goto('/today');
    await page.goto('/bus');
    await expect(page.getByText('Location not confirmed')).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-map-location-not-confirmed-${mode}.png` });
    await ctx.close();
  });
}
