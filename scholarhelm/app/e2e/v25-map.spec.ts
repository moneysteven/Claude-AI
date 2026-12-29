// Stage 4 of the 25 December 2026 master prompt (owner's "next", Saturday
// 26 December 2026): "PARISH, SCHOOL AND THE REAL JAMAICA MAP".
// - The picker: parish, then Primary or High school, then the school; a
//   parish lists only its own schools; a school with no pin says
//   "Location not confirmed".
// - The Bus map opens centred on the person's own school at street zoom
//   with its name, shows only that school, and zooms out to the island; a
//   parent with children at two schools switches between them.
// Checkpoint 4 (27 December 2026): the map is now the Live Map (MapLibre,
// bundled offline map data), so the map tests below read its camera instead
// of counting OpenStreetMap tile requests; what they check is unchanged.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';

/** The Live Map's camera zoom. */
const zoom = (page: Page) => page.evaluate(() => (window as unknown as { __shMap: { getZoom(): number } }).__shMap.getZoom());

test.describe('Stage 4: parish, school and the map', () => {
  // Owner, 27 December 2026: the two picker tests were removed with the
  // student sign-in by school code and student number (the finder only filled
  // in the school code there). Students now sign in with an email.
  test('map › opens on the parent\'s school at street zoom, only that school, and zooms out to the island', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.getByRole('navigation', { name: 'Main' }).last().getByRole('link', { name: 'Map' }).click(); // Checkpoint 3: the parent's Bus tab is now Map
    await expect(page.locator('.sh-lm-school')).toHaveCount(1);
    await expect(page.locator('.sh-lm-school')).toHaveAttribute('aria-label', /Demo High School/);
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await page.waitForTimeout(1800); // the camera's glide
    expect(await zoom(page)).toBeGreaterThanOrEqual(15);
    expect(await zoom(page)).toBeLessThanOrEqual(16.5);
    // Zoom out (as a pinch would): the parish, then the whole island.
    await page.evaluate(() => (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap.jumpTo({ zoom: 7 }));
    expect(await zoom(page)).toBe(7);
    await expect(page.getByTestId('lm-credits')).toContainText('OpenStreetMap');
  });

  test('map › a student sees only their own school, at street zoom', async ({ page }) => {
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.locator('.sh-lm-school')).toHaveCount(1);
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await page.waitForTimeout(1800);
    expect(await zoom(page)).toBeGreaterThanOrEqual(15);
  });

  test('map › a parent with children at two schools switches between those two only', async ({ page }) => {
    // The server's answer, faked with two invented schools: the read rules
    // (my_school_places) are tested in the database tests.
    await page.route('**/rest/v1/rpc/my_school_places*', (r) => r.fulfill({ json: [
      { school_id: '00000000-0000-4000-8000-0000000000a1', school_name: 'Demo High School', parish: 'st_andrew', lat: 18.0127, lng: -76.7969, label: null, is_demo_pin: true, is_approx: false },
      { school_id: '00000000-0000-4000-8000-0000000000a2', school_name: 'Demo Primary School', parish: 'st_andrew', lat: 18.0175, lng: -76.742, label: null, is_demo_pin: true, is_approx: true },
    ] }));
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/bus');
    const tabs = page.getByRole('tablist', { name: "Your children's schools" }).getByRole('tab');
    await expect(tabs).toHaveText(['Demo High School', 'Demo Primary School']);
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await tabs.nth(1).click();
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo Primary School');
    await expect(page.locator('.sh-lm-school')).toHaveCount(1);
    // Since 29 December 2026 the note is on the pin and in the card: both are checked.
    await expect(page.getByTestId('lm-approx-pin')).toHaveText('Approximate location');
    await expect(page.getByTestId('lm-approx')).toContainText('Approximate location');
  });

  test('map › a school with no pin is not placed: "Location not confirmed"', async ({ page }) => {
    await page.route('**/rest/v1/rpc/my_school_places*', (r) => r.fulfill({ json: [
      { school_id: '00000000-0000-4000-8000-0000000000a3', school_name: 'Test Unpinned Primary', parish: 'westmoreland', lat: null, lng: null, label: null, is_demo_pin: false, is_approx: false },
    ] }));
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.getByText('Location not confirmed')).toBeVisible();
    await expect(page.locator('[data-live-map]')).toHaveCount(0);
    await expect(page.locator('.sh-lm-school')).toHaveCount(0);
  });
});
