// The school admin's "Set your school's exact gate pin" (owner, Wednesday 30 December 2026:
// "Build gate pin screen"). Runs against the local Supabase with the demo loaded.
//  - The admin opens it from School settings, and from the Map's prompt when the school's pin is
//    approximate. The map is moved by hand (dragged), saved after "Confirm it's you" (the code, as
//    in security.spec.ts), through the real server (set_school_pin), and the "Approximate location"
//    note is gone afterwards on the screen and on the Map.
//  - A family member never sees the prompt; a teacher can't open the screen (Page not found) and
//    sees no prompt either.
//  - A point outside Jamaica is refused in plain words, on the screen and never saved.
//  - "Use my location" (owner, 30 December 2026: "Add location button"; decision 338): the phone's
//    location is read only when the admin taps it, never on load; the map moves there (a Kingston
//    point) and Save still works; a location outside Jamaica and a refused permission each say so in
//    plain words and leave the map where it was.
// The demo school's pin (Demo High School, an invented demo point) is put back after every test.
// With GP_SHOTS=1 the last test takes the pictures for docs/design/gate-pin/ (the bundled offline map).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { enterCode, getThrough, signInWithEmail } from './helpers';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const ADMIN = 'demo.admin@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const PARENT = 'demo.parent@demohigh.example';
const SCHOOL = "(select id from public.schools where name = 'Demo High School' and is_demo)";
const SHOTS = process.env.GP_SHOTS === '1';
const dir = path.resolve(import.meta.dirname, '../../docs/design/gate-pin');
const pinRow = () => sql(`select lat || '|' || lng || '|' || coalesce(label, '') || '|' || is_approx from public.school_locations where school_id = ${SCHOOL}`);

let original = '';
test.beforeAll(() => { original = pinRow(); expect(original).toMatch(/^18\.012700\|-76\.796900\|.*\|false$/); });
function restore() {
  const [lat, lng, label, approx] = original.split('|');
  sql(`update public.school_locations set lat = ${lat}, lng = ${lng}, label = nullif('${label!.replace(/'/g, "''")}', ''), is_approx = ${approx}
        where school_id = ${SCHOOL}`);
}
const makeApprox = () => sql(`update public.school_locations set is_approx = true where school_id = ${SCHOOL}`);
test.afterEach(restore);
test.afterAll(() => {
  restore();
  // Each admin sign-in here trusts its browser (the admin's daily limit of 10 trusted devices); put it back.
  sql(`delete from public.rate_limit_counters where bucket in ('remember_phone', 'fn_remember_this_phone', 'fn_use_remembered_phone')
         and subject = (select id::text from auth.users where email = '${ADMIN}')`);
});

/** Shifts the page's clock, so the sign-in counts as more than 5 minutes old (as in security.spec.ts). */
async function clockOffset(page: Page) {
  await page.addInitScript(() => {
    const Real = Date;
    const offset = () => Number(sessionStorage.getItem('test-clock-offset') ?? 0);
    class Shifted extends Real {
      constructor(...a: unknown[]) {
        if (a.length === 0) super(Real.now() + offset());
        else super(...(a as [number]));
      }
      static now() { return Real.now() + offset(); }
    }
    (globalThis as { Date: DateConstructor }).Date = Shifted as unknown as DateConstructor;
  });
}
const moveClock = (page: Page, ms: number) => page.evaluate((n) => sessionStorage.setItem('test-clock-offset', String(n)), ms);

async function signIn(page: Page, email: string) {
  await signInWithEmail(page, email);
  await getThrough(page);
}
const mapReady = (page: Page) => expect(page.locator('[data-gp-map][data-ready]')).toBeVisible({ timeout: 20_000 });
const coords = (page: Page) => page.getByTestId('gp-coords');
/** Counts every time the page asks for the phone's location (it must only be on the button's tap). */
async function countLocationReads(page: Page) {
  await page.addInitScript(() => {
    const geo = navigator.geolocation;
    const w = window as unknown as { __shLocationReads: number };
    w.__shLocationReads = 0;
    const once = geo.getCurrentPosition.bind(geo);
    geo.getCurrentPosition = (...a: Parameters<Geolocation['getCurrentPosition']>) => { w.__shLocationReads++; once(...a); };
    geo.watchPosition = () => { w.__shLocationReads += 1000; return 0; };
  });
}
const locationReads = (page: Page) => page.evaluate(() => (window as unknown as { __shLocationReads: number }).__shLocationReads);
const KINGSTON = { latitude: 17.9714, longitude: -76.792 }; // downtown Kingston (a public place, not a school)
const jump = (page: Page, lat: number, lng: number) =>
  page.evaluate(([la, ln]) => (window as unknown as { __shGatePinMap: { jumpTo(o: unknown): void } }).__shGatePinMap.jumpTo({ center: [ln, la] }), [lat, lng]);

test('admin: from School settings; a point outside Jamaica is refused; Cancel goes back', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient')); // the bundled map, no internet needed
  await signIn(page, ADMIN);
  await page.goto('/school-settings');
  await page.getByRole('link', { name: /School gate pin/ }).click();
  await expect(page).toHaveURL(/\/school-settings\/gate-pin$/);
  await expect(page.getByRole('heading', { name: 'School gate pin', level: 1 })).toBeVisible();
  await expect(page.getByTestId('back-button')).toBeVisible();
  await mapReady(page);
  // The map opens on the current pin, which the screen says in plain words.
  await expect(coords(page)).toHaveText('18.012700 north, 76.796900 west');
  await expect(page.getByTestId('gp-pin')).toBeVisible();
  await expect(page.getByLabel('Label (optional)')).toHaveValue('Demo pin - Half Way Tree (not a real school)');
  // The pin is exact already, so no "Approximate location" note.
  await expect(page.getByTestId('gp-approx')).toHaveCount(0);

  // Off the coast towards Cuba: refused at once, and again on Save. Nothing is saved.
  await jump(page, 18.5, -80.2);
  await expect(coords(page)).toHaveText('18.500000 north, 80.200000 west');
  await expect(page.getByText('The pin must be in Jamaica. Move the map back to your school gate.')).toBeVisible();
  await page.getByTestId('gp-save').click();
  await expect(page.getByTestId('gp-error')).toContainText('The pin must be in Jamaica.');
  await expect(page.getByRole('dialog', { name: "Confirm it's you" })).toHaveCount(0);
  expect(pinRow()).toBe(original);

  // Cancel goes back to School settings, unsaved.
  await page.getByTestId('gp-cancel').click();
  await expect(page).toHaveURL(/\/school-settings$/);
  expect(pinRow()).toBe(original);
});

test('admin: the Map asks for the exact gate pin; drag, confirm it is you, save; the approximate note is gone', async ({ page }) => {
  test.setTimeout(300_000);
  makeApprox();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await clockOffset(page);
  await signInWithEmail(page, ADMIN);
  await enterCode(page);
  await getThrough(page);
  await page.goto('/bus');
  await expect(page.getByTestId('lm-approx')).toBeVisible({ timeout: 20_000 });
  const prompt = page.getByTestId('lm-gate-pin-prompt');
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: "Set your school's exact gate pin" }).click();
  await expect(page).toHaveURL(/\/school-settings\/gate-pin$/);
  await expect(page.getByTestId('gp-approx')).toContainText('Approximate location. The pin for Demo High School is near the school, not on its gate.');
  await mapReady(page);
  await expect(coords(page)).toHaveText('18.012700 north, 76.796900 west');

  // Drag the map by hand: the pin stays in the middle, so the position under it changes.
  const box = (await page.locator('.sh-gp-canvas').boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx - 8 * i, cy - 6 * i);
  await page.mouse.up();
  await expect(coords(page)).not.toHaveText('18.012700 north, 76.796900 west');
  // Then settle on the (demo) gate exactly.
  await jump(page, 18.01275, -76.79695);
  await expect(coords(page)).toHaveText('18.012750 north, 76.796950 west');
  await page.getByLabel('Label (optional)').fill('Main gate (demo)');

  // The sign-in is now more than 5 minutes old: Save asks for the code first, then saves.
  await moveClock(page, 6 * 60_000);
  await page.getByTestId('gp-save').click();
  const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
  await expect(dialog).toBeVisible();
  await enterCode(page);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('gp-saved')).toContainText('Gate pin saved. Families now see the exact location.');
  await expect(page.getByTestId('gp-approx')).toHaveCount(0);
  expect(pinRow()).toBe('18.012750|-76.796950|Main gate (demo)|false');

  // The Map: no approximate note on the card or the pin, and no prompt.
  await page.goto('/bus');
  await expect(page.locator('[data-live-map]')).toBeVisible({ timeout: 20_000 });
  // Stage 1 Checkpoint 1 (owner, 31 December 2026): the credits sit in the "Map info" pill, one tap away.
  await expect(page.locator('summary.sh-map-info-pill')).toBeVisible();
  await expect(page.getByTestId('lm-approx')).toHaveCount(0);
  await expect(page.getByTestId('lm-approx-pin')).toHaveCount(0);
  await expect(page.getByTestId('lm-gate-pin-prompt')).toHaveCount(0);
});

test('admin: Use my location moves the map to the admin, and Save still works; read only on the tap', async ({ page, context }) => {
  test.setTimeout(180_000);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation(KINGSTON);
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await countLocationReads(page);
  await signIn(page, ADMIN);
  await page.goto('/school-settings/gate-pin');
  await mapReady(page);
  await expect(coords(page)).toHaveText('18.012700 north, 76.796900 west');
  const button = page.getByRole('button', { name: 'Use my location' });
  await expect(button).toBeVisible();
  await expect(page.getByText('Your location is read only when you tap this, and only the pin you save is kept.')).toBeVisible();
  // Nothing asked for the location while the screen opened.
  await page.waitForTimeout(1000);
  expect(await locationReads(page)).toBe(0);

  await button.click();
  await expect(coords(page)).toHaveText('17.971400 north, 76.792000 west');
  await expect(page.getByTestId('gp-located')).toContainText('Map moved to your location');
  expect(await locationReads(page)).toBe(1);
  // Not saved until the admin taps Save gate pin.
  expect(pinRow()).toBe(original);
  await page.getByTestId('gp-save').click();
  await expect(page.getByTestId('gp-saved')).toContainText('Gate pin saved. Families now see the exact location.');
  expect(pinRow()).toBe('17.971400|-76.792000|Demo pin - Half Way Tree (not a real school)|false');
  expect(await locationReads(page)).toBe(1);
  // (The demo pin is put back after the test.)
});

test('admin: Use my location outside Jamaica, or with location refused, says so and leaves the map', async ({ page, context }) => {
  test.setTimeout(180_000);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 25.7617, longitude: -80.1918 }); // Miami
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await signIn(page, ADMIN);
  await page.goto('/school-settings/gate-pin');
  await mapReady(page);
  await expect(coords(page)).toHaveText('18.012700 north, 76.796900 west');
  await page.getByRole('button', { name: 'Use my location' }).click();
  const why = page.getByTestId('gp-locate-error');
  await expect(why).toHaveAttribute('data-why', 'outside');
  await expect(why).toContainText('Location not used');
  await expect(why).toContainText('The pin must be in Jamaica. Move the map back to your school gate.');
  await expect(coords(page)).toHaveText('18.012700 north, 76.796900 west');

  // Location turned off for the app: the plain-words refusal, the map stays, dragging still works.
  await context.clearPermissions();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(why).toHaveAttribute('data-why', 'refused');
  await expect(why).toContainText('Location is turned off for ScholarHelm. You can still drag the map to the gate.');
  await expect(coords(page)).toHaveText('18.012700 north, 76.796900 west');
  // The test's own clicks can scroll the page, so the map is brought into view first, as a person would see it.
  await page.locator('.sh-gp-canvas').scrollIntoViewIfNeeded();
  const box = (await page.locator('.sh-gp-canvas').boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx - 8 * i, cy - 6 * i);
  await page.mouse.up();
  await expect(coords(page)).not.toHaveText('18.012700 north, 76.796900 west');
  // Dragging clears the note.
  await expect(why).toHaveCount(0);
  expect(pinRow()).toBe(original);
});

test('a family never sees the prompt, and cannot open the screen', async ({ page }) => {
  test.setTimeout(120_000);
  makeApprox();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await signIn(page, PARENT);
  await page.goto('/bus');
  await expect(page.getByTestId('lm-approx')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('lm-gate-pin-prompt')).toHaveCount(0);
  await expect(page.getByText("Set your school's exact gate pin")).toHaveCount(0);
  await page.goto('/school-settings/gate-pin');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.locator('[data-gate-pin]')).toHaveCount(0);
});

test('a teacher cannot open the screen and sees no prompt', async ({ page }) => {
  test.setTimeout(180_000);
  makeApprox();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await signIn(page, TEACHER);
  await page.goto('/school-settings/gate-pin');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.locator('[data-gate-pin]')).toHaveCount(0);
  await page.goto('/bus');
  await expect(page.getByTestId('lm-approx')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('lm-gate-pin-prompt')).toHaveCount(0);
});

test('pictures for docs/design/gate-pin (GP_SHOTS=1 only)', async ({ page }) => {
  test.skip(!SHOTS, 'pictures only');
  test.setTimeout(300_000);
  mkdirSync(dir, { recursive: true });
  const shot = (name: string) => page.screenshot({ path: `${dir}/app-${name}.png` });
  makeApprox();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await page.emulateMedia({ colorScheme: 'light' });
  await signIn(page, ADMIN);
  await page.goto('/school-settings');
  await expect(page.getByRole('link', { name: /School gate pin/ })).toBeVisible();
  await page.waitForTimeout(800);
  await shot('settings-row');
  await page.goto('/bus');
  await expect(page.getByTestId('lm-gate-pin-prompt')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2500);
  await shot('map-prompt');
  await page.goto('/school-settings/gate-pin');
  await mapReady(page);
  await page.waitForTimeout(2500);
  await shot('screen-day');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await mapReady(page);
  await page.waitForTimeout(2500);
  await shot('screen-night');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await mapReady(page);
  await page.getByLabel('Label (optional)').fill('Main gate (demo)');
  await page.getByTestId('gp-save').click();
  await expect(page.getByTestId('gp-saved')).toBeVisible();
  await page.getByTestId('gp-saved').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await shot('saved');
  // "Use my location" (decision 338): the button, then a refused permission.
  restore();
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation(KINGSTON);
  await page.reload();
  await mapReady(page);
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByTestId('gp-located')).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByTestId('gp-locate-block').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await shot('location-button');
  await page.context().clearPermissions();
  await page.reload();
  await mapReady(page);
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByTestId('gp-locate-error')).toHaveAttribute('data-why', 'refused');
  await page.waitForTimeout(2000);
  await page.getByTestId('gp-locate-block').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  await shot('location-refused');
});
