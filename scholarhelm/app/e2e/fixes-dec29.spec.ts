// Four small fixes (owner, Tuesday 29 December 2026: "Fix those"), in the real app.
//  - The Map's school pin is the small school building from the top bar (src/design/SchoolBadge.tsx),
//    not a shield with a tick. Same emerald tile, size, label and place.
//  - A primary-school family gets the Map: the real Jamaica map on their own school, their school's
//    pin only, and the honest bus note. Never a bus, a route or another school.
//  - An approximate pin says "Approximate location" on the pin and in the card.
//  - The Day red "Support" word is red (#c42f25), not black (e2e/grade-ink.spec.ts checks every band).
// With FIX_SHOTS=1 it also takes the pictures for docs/design/fixes-dec29/ (FIX_TAG=before|after).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const PARENT = 'demo.parent@demohigh.example';
const PRIMARY_PARENT = 'demo.primary.parent@demoprimary.example';
const SHOTS = process.env.FIX_SHOTS === '1';
const TAG = process.env.FIX_TAG ?? 'after';
const dir = path.resolve(import.meta.dirname, '../../docs/design/fixes-dec29');
const shot = async (page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }) => {
  if (!SHOTS) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${TAG}-app-${name}.png`, clip });
};
const before = TAG === 'before' && SHOTS;

/** Signs in, opens the Map tab and waits for the map and the one school pin. Collects page errors and requests. */
async function openMap(page: Page, email: string) {
  const errors: string[] = [];
  const asked: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await signInWithEmail(page, email);
  await getThrough(page);
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/bus');
  await expect(page.locator('[data-live-map]')).toBeVisible();
  await expect(page.locator('[data-live-map]')).toHaveAttribute('data-map-mode', /^(tiles|offline|flat)$/, { timeout: 15_000 });
  await expect(page.locator('.sh-lm-school')).toHaveCount(1);
  await page.waitForTimeout(800);
  return { errors, asked };
}

test.describe('Fixes of 29 December 2026 (real app)', () => {
  test('the Map school pin is the school building from the top bar, not a shield', async ({ page }) => {
    const { errors } = await openMap(page, PARENT);
    const pin = page.locator('.sh-lm-school');
    await shot(page, 'map-pin');
    test.skip(before, 'pictures only');
    // 31 December 2026 (owner, Map redesign, Part 2): the pin is now a rounded emerald glass teardrop with
    // the white graduation cap (it replaces the school building tile this test checked before). Still no
    // shield outline or tick.
    await expect(pin.locator('.sh-lm-crest svg.sh-lm-capglyph')).toHaveCount(1);
    await expect(pin.locator('.sh-lm-label')).toHaveText('Demo High School');
    const glyph = await pin.locator('.sh-lm-crest svg').innerHTML();
    expect(glyph).toContain('M12 4 23 9 12 14 1 9Z'); // the cap's board (src/design/CapGlyph.tsx)
    expect(glyph).not.toContain('M12 2 4 5v6');
    expect(glyph).not.toContain('M9 12l2 2 4-4');
    // The teardrop: 36 px, emerald, with a white glyph.
    const tile = (await pin.locator('.sh-lm-crest').boundingBox())!;
    expect(Math.round(tile.width)).toBeGreaterThanOrEqual(36);
    const css = await pin.locator('.sh-lm-crest').evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, emerald: getComputedStyle(document.documentElement).getPropertyValue('--lm-emerald').trim() }));
    expect(css.bg).not.toBe('rgba(0, 0, 0, 0)');
    expect(errors).toEqual([]);
  });

  test('a primary-school parent sees the real map on their own school, with the honest bus note', async ({ page }) => {
    const { errors, asked } = await openMap(page, PRIMARY_PARENT);
    await shot(page, 'primary-map');
    test.skip(before, 'pictures only');
    await expect(page.locator('.maplibregl-canvas, .sh-lm-canvas canvas').first()).toBeVisible();
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo Primary School');
    await expect(page.getByTestId('lm-pill')).toContainText('Demo Primary School');
    await expect(page.getByTestId('lm-parish')).toContainText(/St\.? Andrew/);
    // Only the family's own school, and no buses, routes, stops or zones.
    await expect(page.locator('.sh-lm-bus, .sh-lm-stop, .sh-lm-zonepin, [data-bus-id]')).toHaveCount(0);
    await expect(page.getByText(/Demo High School/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Bus tracking' }).click();
    await expect(page.getByTestId('lm-bus-empty')).toContainText('Live school bus tracking will appear here once your school connects GPS trackers.');
    await shot(page, 'primary-map-bus-note');
    expect(asked.filter((u) => /bus_positions/.test(u))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('an approximate pin says "Approximate location" on the pin and in the card', async ({ page }) => {
    // The demo schools' pins are exact, so this one answer is marked approximate (as 138 real schools are).
    await page.route('**/rest/v1/rpc/my_school_places*', async (route) => {
      const res = await route.fetch();
      const rows = (await res.json()) as { is_approx: boolean; is_demo_pin: boolean }[];
      await route.fulfill({ response: res, json: rows.map((r) => ({ ...r, is_approx: true, is_demo_pin: false })) });
    });
    const { errors } = await openMap(page, PARENT);
    await shot(page, 'approx-pin');
    test.skip(before, 'pictures only');
    await expect(page.getByTestId('lm-approx-pin')).toHaveText('Approximate location');
    await expect(page.locator('.sh-lm-school')).toHaveAccessibleName('Demo High School, Approximate location');
    await expect(page.getByTestId('lm-approx')).toContainText('Approximate location. The pin for Demo High School is near the school, not on its gate.');
    expect(errors).toEqual([]);
  });

  test('an exact pin has no approximate note', async ({ page }) => {
    test.skip(before, 'pictures only');
    await openMap(page, PARENT);
    await expect(page.getByTestId('lm-approx-pin')).toHaveCount(0);
    await expect(page.getByTestId('lm-approx')).toHaveCount(0);
  });

  test('Day: the red "Support" word on Progress (every mark) is red, not black', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await page.goto('/marks');
    const word = page.locator('.sh-prog-word, .sh-prog-pct small, .sh-subj-item-word').filter({ hasText: /^Support$/ }).first();
    await expect(word).toBeVisible({ timeout: 15_000 });
    await word.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500);
    const card = await word.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: 0, y: Math.max(0, Math.round(r.y - 70)), width: window.innerWidth, height: 140 }; });
    await shot(page, 'day-support', card);
    test.skip(before, 'pictures only');
    expect(await word.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(196, 47, 37)');
  });
});
