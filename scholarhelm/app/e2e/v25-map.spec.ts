// Stage 4 of the 25 December 2026 master prompt (owner's "next", Saturday
// 26 December 2026): "PARISH, SCHOOL AND THE REAL JAMAICA MAP".
// - The picker: parish, then Primary or High school, then the school; a
//   parish lists only its own schools; a school with no pin says
//   "Location not confirmed".
// - The Bus map opens centred on the person's own school at street zoom
//   (16) with its name, shows only that school, and zooms out to the
//   island; a parent with children at two schools switches between them.
// Map pictures are answered locally: no requests to OpenStreetMap.
import { expect, test, type Page } from '@playwright/test';
import { chooseRole, getThrough, signInAsStudent, signInWithEmail } from './helpers';

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

async function fakeTiles(page: Page) {
  const zooms: number[] = [];
  await page.route('https://tile.openstreetmap.org/**', (r) => {
    const m = /\/(\d+)\/\d+\/\d+\.png$/.exec(r.request().url());
    if (m) zooms.push(Number(m[1]));
    return r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
  });
  return zooms;
}

/** The school pin's centre, relative to the map's middle. */
async function pinOffset(page: Page) {
  return page.evaluate(() => {
    const map = document.querySelector('[data-testid="bus-map"]')!.getBoundingClientRect();
    const dot = document.querySelector('.sh-m18-dot')!.getBoundingClientRect();
    return { dx: dot.left + dot.width / 2 - (map.left + map.width / 2), y: dot.top + dot.height / 2 - map.top, h: map.height };
  });
}

test.describe('Stage 4: parish, school and the map', () => {
  test('picker › parish, then Primary or High school, then the school', async ({ page }) => {
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.getByRole('button', { name: 'Find your school' }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your school' });
    await dialog.getByRole('button', { name: /^St Andrew/ }).click();
    await expect(dialog.getByRole('heading', { name: 'Primary or high school?' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Primary' }).click();
    await expect(dialog.getByRole('heading', { name: 'Primary schools in St Andrew' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Demo Primary School/ })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Demo High School/ })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Back to St Andrew' }).click();
    await dialog.getByRole('button', { name: 'High school' }).click();
    await expect(dialog.getByRole('button', { name: /Demo High School/ })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Demo Primary School/ })).toHaveCount(0);
    // Kingston lists no St. Andrew school (they stay separate, as in the data).
    await dialog.getByRole('button', { name: 'Back to St Andrew' }).click();
    await dialog.getByRole('button', { name: 'Back to parishes' }).click();
    await dialog.getByRole('button', { name: /^Kingston/ }).click();
    await dialog.getByRole('button', { name: 'High school' }).click();
    await expect(dialog.getByText('No high schools in this parish use ScholarHelm JA yet.')).toBeVisible();
  });

  test('picker › a school with no pin says "Location not confirmed"; a school of no recorded level is listed apart', async ({ page }) => {
    // The server's answer for one parish, faked: invented schools, for the screen only.
    await page.route('**/functions/v1/set-up', async (r) => {
      const body = r.request().postDataJSON() as { action: string };
      if (body.action === 'parishes') return r.fulfill({ json: { counts: { westmoreland: 3 } } });
      return r.fulfill({ json: { schools: [
        { name: 'Test Pinned Primary', short_code: 'TPP', primary: true, is_demo: true, level: 'primary', has_pin: true },
        { name: 'Test Unpinned Primary', short_code: 'TUP', primary: true, is_demo: true, level: 'primary', has_pin: false },
        { name: 'Test Special School', short_code: 'TSS', primary: false, is_demo: true, level: 'other', has_pin: true },
        { name: 'Test High', short_code: 'TH', primary: false, is_demo: true, level: 'high', has_pin: true },
      ] } });
    });
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.getByRole('button', { name: 'Find your school' }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your school' });
    await dialog.getByRole('button', { name: /^Westmoreland/ }).click();
    await dialog.getByRole('button', { name: 'Primary' }).click();
    await expect(dialog.getByRole('button', { name: /Test Unpinned Primary/ })).toContainText('Location not confirmed');
    await expect(dialog.getByRole('button', { name: /Test Pinned Primary/ })).not.toContainText('Location not confirmed');
    await expect(dialog.getByRole('button', { name: /Test High/ })).toHaveCount(0);
    await expect(dialog.getByRole('heading', { name: 'Other schools in Westmoreland' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Test Special School/ })).toBeVisible();
  });

  test('map › opens on the parent\'s school at street zoom, only that school, and zooms out to the island', async ({ page }) => {
    const zooms = await fakeTiles(page);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.getByRole('navigation', { name: 'Main' }).last().getByRole('link', { name: 'Map' }).click(); // Checkpoint 3: the parent's Bus tab is now Map
    const map = page.getByTestId('bus-map');
    await expect(map).toHaveAttribute('aria-label', 'Map showing Demo High School');
    await expect(page.locator('.sh-m18-pin')).toHaveCount(1);
    await expect(page.locator('.sh-m18-name')).toHaveText('Demo High School');
    await expect.poll(() => zooms.length).toBeGreaterThan(0);
    expect(new Set(zooms)).toEqual(new Set([16]));
    const at = await pinOffset(page);
    expect(Math.abs(at.dx)).toBeLessThanOrEqual(1);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(at.h * 0.6);
    // Pinch out (the zoom-out button, one step at a time): the parish, then the whole island.
    for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect.poll(() => Math.min(...zooms)).toBe(7);
    await expect(page.getByRole('region', { name: 'School bus' }).getByText('OpenStreetMap contributors')).toBeVisible();
  });

  test('map › a student sees only their own school, at street zoom', async ({ page }) => {
    const zooms = await fakeTiles(page);
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.getByTestId('bus-map')).toHaveAttribute('aria-label', 'Map showing Demo High School');
    await expect(page.locator('.sh-m18-pin')).toHaveCount(1);
    await expect.poll(() => zooms.length).toBeGreaterThan(0);
    expect(Math.max(...zooms)).toBe(16);
  });

  test('map › a parent with children at two schools switches between those two only', async ({ page }) => {
    await fakeTiles(page);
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
    await expect(page.getByTestId('bus-map')).toHaveAttribute('aria-label', 'Map showing Demo High School');
    await tabs.nth(1).click();
    await expect(page.getByTestId('bus-map')).toHaveAttribute('aria-label', 'Map showing Demo Primary School');
    await expect(page.locator('.sh-m18-pin')).toHaveCount(1);
    await expect(page.locator('.sh-m18-name')).toContainText('Approximate location');
    const at = await pinOffset(page);
    expect(Math.abs(at.dx)).toBeLessThanOrEqual(1);
  });

  test('map › a school with no pin is not placed: "Location not confirmed"', async ({ page }) => {
    await fakeTiles(page);
    await page.route('**/rest/v1/rpc/my_school_places*', (r) => r.fulfill({ json: [
      { school_id: '00000000-0000-4000-8000-0000000000a3', school_name: 'Test Unpinned Primary', parish: 'westmoreland', lat: null, lng: null, label: null, is_demo_pin: false, is_approx: false },
    ] }));
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.getByText('Location not confirmed')).toBeVisible();
    await expect(page.getByTestId('bus-map')).toHaveCount(0);
    await expect(page.locator('.sh-m18-pin')).toHaveCount(0);
  });
});
