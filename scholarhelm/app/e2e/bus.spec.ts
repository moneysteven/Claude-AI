// Driver checks a child on the bus (once with no signal); the parent sees it.
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

test.describe.serial('school bus', () => {
  test('driver starts the route and checks Kemar on, even offline', async ({ page, context }) => {
    await signInWithEmail(page, 'demo.driver@example.com');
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

    await page.getByRole('button', { name: 'Running late' }).click();
    await page.getByRole('button', { name: '10 min' }).click();
    await expect(page.getByText('Parents told: about 10 minutes late.')).toBeVisible();
  });

  test('parent sees Kemar on the bus and the delay', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@example.com');
    await getThrough(page);
    await page.getByRole('navigation', { name: 'Main' }).last().getByRole('link', { name: 'Bus' }).click();
    const kemar = page.getByRole('article').filter({ hasText: 'Kemar' });
    await expect(kemar.getByText('On the bus now')).toBeVisible();
    await expect(kemar.getByText('About 10 minutes late')).toBeVisible();
    await expect(kemar.getByRole('list', { name: /check-ins today/ })).toContainText('On the bus');
  });

  test('a parent cannot open the driver roster', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@example.com');
    await getThrough(page);
    await page.goto('/roster');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });
});
