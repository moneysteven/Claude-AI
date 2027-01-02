// The school gate pin in the preview file (docs/design/ScholarHelm-JA-demo.html, layer v39), as in
// the real app (owner, Wednesday 30 December 2026: "Build gate pin screen"). No server needed.
//  - The school admin opens "School gate pin" from School settings, and from the school's map when
//    its pin is approximate; drags the map, saves after "Confirm it's you"; the approximate note goes.
//  - A family member and a teacher never see the prompt; a point outside Jamaica is refused.
//  - "Use my location" (layer v40, decision 338): read only on the tap; the map moves to a Kingston
//    point and saving still works; outside Jamaica and a refused location say so and leave the map.
// With GP_SHOTS=1 it also takes the preview pictures for docs/design/gate-pin/.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const SHOTS = process.env.GP_SHOTS === '1';
const dir = path.resolve(import.meta.dirname, '../../docs/design/gate-pin');
const PASSWORD = 'ScholarHelm-2027-JA'; // every preview test account's password (shown in the preview itself)
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
const ROLE_BUTTON = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ } as const;
// A high school the bundled list marks approximate, and one with an exact pin.
const APPROX: [string, RegExp] = ['St. James', /St\. Ayres High/];
const EXACT: [string, RegExp] = ['Westmoreland', /Little London High/];

type Where = { latitude: number; longitude: number };
async function open(browser: Browser, role: keyof typeof ROLE_INDEX, school: [string, RegExp], scheme: 'light' | 'dark' = 'light', where?: Where) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme,
    ...(where ? { geolocation: where, permissions: ['geolocation'] } : {}) });
  const page = await ctx.newPage();
  // Counts every time the page asks for the location (it must only be on the button's tap).
  await page.addInitScript(() => {
    const geo = navigator.geolocation;
    const w = window as unknown as { __shLocationReads: number };
    w.__shLocationReads = 0;
    const once = geo.getCurrentPosition.bind(geo);
    geo.getCurrentPosition = (...a: Parameters<Geolocation['getCurrentPosition']>) => { w.__shLocationReads++; once(...a); };
    geo.watchPosition = () => { w.__shLocationReads += 1000; return 0; };
  });
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: new RegExp(school[0]) }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: school[1] }).first().click();
  await page.getByRole('button', { name: ROLE_BUTTON[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}
const shot = async (page: Page, name: string) => { if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/preview-${name}.png` }); } };
type V39 = { inJamaica(lat: number, lng: number): boolean; centre(): { lat: number; lng: number } | null; moveTo(lat: number, lng: number): void;
  school(): { name: string; lat: number; lng: number; approx: boolean; noPin: boolean; label: string } | null };
/** Runs f on the preview's test hooks (window.__v39). */
const v39 = <T,>(page: Page, f: (w: V39) => T) => page.evaluate(`(${f.toString()})(window.__v39)`) as Promise<T>;

async function openSchoolMap(page: Page) {
  await page.goto(`${FILE}#settings`);
  await page.waitForTimeout(700);
  await page.locator('[data-v25-map]').click();
  await expect(page.locator('#v25-map')).toBeVisible();
  await page.waitForTimeout(900);
}
async function openFromSettings(page: Page) {
  await page.locator('#tabbar').getByText('More', { exact: true }).click();
  await page.getByText('School settings', { exact: true }).click();
  await page.getByTestId('v39-row').click();
  await expect(page.locator('[data-v39-screen]')).toBeVisible();
  await expect(page.locator('#v39-map[data-ready]')).toBeVisible();
  await page.waitForTimeout(900);
}
const coords = (page: Page) => page.locator('[data-v39-coords]');
const locationReads = (page: Page) => page.evaluate(() => (window as unknown as { __shLocationReads: number }).__shLocationReads);
const KINGSTON: Where = { latitude: 17.9714, longitude: -76.792 }; // downtown Kingston (a public place, not a school)

test('preview: the admin opens the gate pin from School settings; Cancel goes back; a point outside Jamaica is refused', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'admin', EXACT);
  await openFromSettings(page);
  await expect(page.locator('#panel .panel-bar b')).toHaveText('School gate pin');
  await expect(page.locator('#panel .z-back')).toBeVisible();
  const sc = (await v39(page, (w) => w.school()))!;
  expect(sc).toMatchObject({ name: 'Little London High', approx: false });
  await expect(coords(page)).toHaveText(`${sc.lat.toFixed(6)} north, ${Math.abs(sc.lng).toFixed(6)} west`);
  await expect(page.getByTestId('v39-pin')).toBeVisible();
  await expect(page.getByTestId('v39-approx')).toHaveCount(0);
  await shot(page, 'screen-day');

  // The same box as the server: Miami and Port-au-Prince are refused, Kingston is fine.
  expect(await v39(page, (w) => [w.inJamaica(18.0127, -76.7969), w.inJamaica(25.7617, -80.1918), w.inJamaica(18.54, -72.34)])).toEqual([true, false, false]);
  await v39(page, (w) => w.moveTo(25.7617, -80.1918));
  await expect(page.getByTestId('v39-error')).toContainText('The pin must be in Jamaica. Move the map back to your school gate.');
  await page.locator('[data-v39-save]').click();
  await expect(page.getByText("Confirm it's you")).toHaveCount(0);
  expect((await v39(page, (w) => w.school()))!.lat).toBe(sc.lat);

  // Cancel goes back to School settings, nothing saved.
  await page.locator('[data-v39-cancel]').click();
  await expect(page.locator('#panel .panel-bar b')).toHaveText('School Settings');
  await expect(page.getByTestId('v39-row')).toBeVisible();
  // The sheet's round back button does the same.
  await page.getByTestId('v39-row').click();
  await expect(page.locator('[data-v39-screen]')).toBeVisible();
  await page.locator('#panel .z-back').click();
  await expect(page.locator('#panel .panel-bar b')).toHaveText('School Settings');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: the school map asks the admin to set the exact gate pin; drag, confirm, save; the note goes', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'admin', APPROX);
  await openSchoolMap(page);
  await expect(page.locator('#panel .v25-status')).toContainText('Approximate location.');
  await expect(page.getByTestId('v39-prompt')).toBeVisible();
  await shot(page, 'map-prompt');
  await page.getByTestId('v39-prompt').getByRole('button', { name: "Set your school's exact gate pin" }).click();
  await expect(page.locator('[data-v39-screen]')).toBeVisible();
  await expect(page.locator('#v39-map[data-ready]')).toBeVisible();
  await expect(page.getByTestId('v39-approx')).toContainText('Approximate location. The pin for St. Ayres High is near the school, not on its gate.');
  await page.waitForTimeout(900);
  const before = await coords(page).innerText();

  // Drag the map by hand: the pin stays in the middle, the position under it changes.
  const box = (await page.locator('#v39-map').boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx - 10 * i, cy - 6 * i);
  await page.mouse.up();
  await expect(coords(page)).not.toHaveText(before, { timeout: 5000 });
  const moved = (await v39(page, (w) => w.centre()))!;
  await page.locator('#v39-label').fill('Main gate');

  await page.locator('[data-v39-save]').click();
  const sheet = page.locator('#au-fresh');
  await expect(page.getByText("Confirm it's you").first()).toBeVisible();
  await sheet.locator('[name=v]').fill(PASSWORD);
  await sheet.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByTestId('v39-saved')).toContainText('Gate pin saved. Families now see the exact location.');
  await expect(page.getByTestId('v39-approx')).toHaveCount(0);
  const saved = (await v39(page, (w) => w.school()))!;
  expect(saved).toMatchObject({ approx: false, label: 'Main gate' });
  expect(saved.lat).toBeCloseTo(moved.lat, 6);
  expect(saved.lng).toBeCloseTo(moved.lng, 6);
  await page.getByTestId('v39-saved').scrollIntoViewIfNeeded();
  await shot(page, 'saved');

  // Back on the school's map: no approximate note, no prompt, the pin where it was saved.
  await page.locator('[data-v39-cancel]').click();
  await expect(page.locator('#v25-map')).toBeVisible();
  await expect(page.locator('#panel .v25-status')).toHaveCount(0);
  await expect(page.getByTestId('v39-prompt')).toHaveCount(0);
  await expect(page.locator('#v25-map .v25-approx')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: a family and a teacher never see the prompt', async ({ browser }) => {
  for (const role of ['parent', 'teacher'] as const) {
    const { ctx, page, errors } = await open(browser, role, APPROX);
    await openSchoolMap(page);
    await expect(page.locator('#panel .v25-status')).toContainText('Approximate location.');
    await expect(page.getByTestId('v39-prompt')).toHaveCount(0);
    await expect(page.getByText("Set your school's exact gate pin")).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  }
  // A high school family's Map tab: the approximate note, never the prompt.
  const { ctx, page, errors } = await open(browser, 'parent', APPROX);
  await page.locator('#tabbar').getByText('Map', { exact: true }).click();
  await page.waitForTimeout(1500);
  await expect(page.locator('#bz .v25-status')).toContainText('Approximate location.');
  await expect(page.getByText("Set your school's exact gate pin")).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: the gate pin screen at Night', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'admin', APPROX, 'dark');
  await openFromSettings(page);
  await expect(page.getByTestId('v39-approx')).toBeVisible();
  await shot(page, 'screen-night');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: Use my location moves the map to the admin; saving still works; read only on the tap', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'admin', EXACT, 'light', KINGSTON);
  await openFromSettings(page);
  const sc = (await v39(page, (w) => w.school()))!;
  const start = `${sc.lat.toFixed(6)} north, ${Math.abs(sc.lng).toFixed(6)} west`;
  await expect(coords(page)).toHaveText(start);
  const button = page.getByRole('button', { name: 'Use my location' });
  await expect(button).toBeVisible();
  expect(await locationReads(page)).toBe(0);
  await button.click();
  await expect(coords(page)).toHaveText('17.971400 north, 76.792000 west');
  await expect(page.getByTestId('v40-located')).toContainText('Map moved to your location');
  expect(await locationReads(page)).toBe(1);
  expect((await v39(page, (w) => w.school()))!.lat).toBe(sc.lat); // not saved yet
  await page.getByTestId('v40-block').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(600);
  await shot(page, 'location-button');

  await page.locator('[data-v39-save]').click();
  const sheet = page.locator('#au-fresh');
  await expect(page.getByText("Confirm it's you").first()).toBeVisible();
  await sheet.locator('[name=v]').fill(PASSWORD);
  await sheet.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByTestId('v39-saved')).toContainText('Gate pin saved. Families now see the exact location.');
  expect(await v39(page, (w) => w.school())).toMatchObject({ lat: 17.9714, lng: -76.792, approx: false });
  expect(await locationReads(page)).toBe(1);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: Use my location outside Jamaica, or refused, says so and leaves the map', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'admin', EXACT, 'light', { latitude: 25.7617, longitude: -80.1918 }); // Miami
  await openFromSettings(page);
  const before = await coords(page).innerText();
  await page.getByRole('button', { name: 'Use my location' }).click();
  const why = page.getByTestId('v40-error');
  await expect(why).toHaveAttribute('data-why', 'outside');
  await expect(why).toContainText('The pin must be in Jamaica. Move the map back to your school gate.');
  await expect(coords(page)).toHaveText(before);

  await ctx.clearPermissions();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(why).toHaveAttribute('data-why', 'refused');
  await expect(why).toContainText('Location is turned off for ScholarHelm. You can still drag the map to the gate.');
  await expect(coords(page)).toHaveText(before);
  // Dragging still works, and clears the note. (The test's own clicks can scroll the sheet, so the map is
  // brought into view first, as a person would see it.)
  await page.locator('#v39-map').scrollIntoViewIfNeeded();
  const box = (await page.locator('#v39-map').boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx - 10 * i, cy - 6 * i);
  await page.mouse.up();
  await expect(coords(page)).not.toHaveText(before, { timeout: 5000 });
  await expect(why).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});
