// Driver checks a child on the bus (once with no signal). Families see
// the school map only until the buses have GPS trackers (V12).
import { expect, test } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

// Map pictures are answered locally in tests: no requests to OpenStreetMap.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test.describe.serial('school bus', () => {
  test('driver starts the route and checks Kemar on, even offline', async ({ page, context }) => {
    // The phone's location, for sharing later (an invented spot near the demo stops).
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 18.005, longitude: -76.795 });
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await getThrough(page);
    await expect(page.getByRole('heading', { name: 'Route 1 (morning)' })).toBeVisible();
    const start = page.getByRole('button', { name: 'Start route' });
    if (await start.isVisible()) await start.click();
    await page.getByRole('link', { name: 'Check children on and off' }).click();
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Roster');

    await expect(page.getByRole('button', { name: 'Kemar got on' })).toBeVisible();
    await page.evaluate('navigator.serviceWorker.ready.then(() => true)');

    // No signal, and the app is reopened: the saved roster still shows.
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText(/Saved copy from/)).toBeVisible({ timeout: 20_000 });

    // The tap is kept on the phone.
    await page.getByRole('button', { name: 'Kemar got on' }).click();
    await expect(page.getByText('1 waiting to send')).toBeVisible();
    await expect(page.getByText('1 on the bus now', { exact: false })).toBeVisible();

    // Signal back: it sends by itself.
    await context.setOffline(false);
    await page.evaluate('window.dispatchEvent(new Event("online"))');
    await expect(page.getByText('waiting to send')).toHaveCount(0, { timeout: 15_000 });

    // Share the bus's position with parents.
    const pushed = page.waitForResponse((r) => r.url().includes('/rpc/push_bus_position'));
    await page.getByRole('switch', { name: 'Share bus location with parents' }).click();
    expect((await pushed).status()).toBeLessThan(300);
    await expect(page.getByRole('switch', { name: 'Share bus location with parents' })).toHaveAttribute('aria-checked', 'true');

    await page.getByRole('button', { name: 'Running late' }).click();
    await page.getByRole('button', { name: '10 min' }).click();
    await expect(page.getByText('Parents told: about 10 minutes late.')).toBeVisible();
  });

  test('parent sees the map of the school, with no live bus until trackers are fitted', async ({ page }) => {
    const tiles: string[] = [];
    await page.route('https://tile.openstreetmap.org/**', (r) => {
      tiles.push(r.request().url());
      return r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
    });
    // V12: the Bus tab no longer reads the driver's phone.
    const asked: string[] = [];
    page.on('request', (r) => { if (r.url().includes('/rpc/family_bus_location')) asked.push(r.url()); });
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.getByRole('navigation', { name: 'Main' }).last().getByRole('link', { name: 'Map' }).click(); // Checkpoint 3: the parent's Bus tab is now Map
    const sheet = page.getByRole('region', { name: 'School bus' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("Live bus tracking will appear here once your school's buses have GPS trackers.")).toBeVisible();
    await expect(sheet.getByText('Demo High School')).toBeVisible();
    await expect(page.getByTestId('bus-map')).toHaveAttribute('aria-label', /Demo High School/);
    await expect(sheet.getByText('OpenStreetMap contributors')).toBeVisible();
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThanOrEqual(40);
    expect(asked).toHaveLength(0);
  });

  test('a student sees the same map from Me', async ({ page }) => {
    await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/me');
    await page.getByRole('link', { name: /School bus/ }).click();
    await expect(page.getByRole('region', { name: 'School bus' }).getByText(/Live bus tracking will appear here/)).toBeVisible();
  });

  // That the map stops once the route ends is tested in the database tests (test 12).

  test('a parent cannot open the driver roster', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/roster');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });
});
