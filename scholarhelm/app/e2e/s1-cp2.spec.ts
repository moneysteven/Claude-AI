// Stage 1, Checkpoint 2 of the owner's all-in-one prompt (Friday 1 January 2027), in the real app:
//  - with zero signal a parent reloads and still sees the last-synced Home, Progress and Timetable
//    (the app shell comes from the service worker; each screen says "Saved copy from ...");
//  - the first screen loads no map code and no PDF code (MapLibre loads only on the Map tab).
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

test.setTimeout(120_000);

test('offline reload: Home, Progress and Timetable open from the saved copy', async ({ page, context }) => {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
  // Visit each screen once online, so a copy is saved on the phone.
  // (Each copy is encrypted and saved just after the screen's data arrives.) Home too: signing in lands on it,
  // but its day card loads a moment later, and leaving straight away left that card with no saved copy.
  await expect(page.locator('[data-child-pill]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.sh-arc-skeleton')).toHaveCount(0, { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await page.goto('/marks');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await page.goto('/timetable');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);

  await context.setOffline(true);
  for (const route of ['/timetable', '/marks', '/today']) {
    await page.goto(route);
    await expect(page.getByText(/Saved copy from/).first()).toBeVisible({ timeout: 20_000 });
  }
  // The offline banner, and no screen part failing for want of a saved copy.
  await expect(page.getByRole('status').filter({ hasText: "You're offline." })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: "You're offline." })).toHaveCount(0);
  await context.setOffline(false);
});

test('the first screen loads no map or PDF code', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
  await page.goto('/sign-in');
  await expect(page.getByRole('heading').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(scripts.filter((u) => /maplibre|pdf/i.test(u))).toEqual([]);
});
