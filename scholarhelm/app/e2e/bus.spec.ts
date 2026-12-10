// Driver checks a child on the bus (once with no signal); the parent sees it.
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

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

  test('parent sees Kemar on the bus, the delay and the live map', async ({ page }) => {
    const tiles: string[] = [];
    await page.route('https://tile.openstreetmap.org/**', (r) => {
      tiles.push(r.request().url());
      return r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
    });
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.getByRole('navigation', { name: 'Main' }).last().getByRole('link', { name: 'Bus' }).click();
    // One full-screen map of Kemar's own bus, with a glass sheet in front.
    await page.getByRole('tab', { name: 'Kemar' }).click();
    const sheet = page.getByRole('region', { name: "Kemar's bus" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText('About 10 minutes late')).toBeVisible();
    await expect(page.getByTestId('bus-map')).toBeVisible();
    await expect(sheet.getByText('OpenStreetMap contributors')).toBeVisible();
    // The parent makes a zone: then the sheet says how far the bus is from it.
    await sheet.getByRole('button', { name: 'Set my zone' }).click();
    const map = page.getByTestId('bus-map');
    const box = (await map.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
    await sheet.getByRole('button', { name: 'Done' }).click();
    await expect(sheet.getByText(/from your zone|In your zone now/).first()).toBeVisible();
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThanOrEqual(40);
  });

  // That the map stops once the route ends is tested in the database tests (test 12).

  test('a parent cannot open the driver roster', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/roster');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });
});
