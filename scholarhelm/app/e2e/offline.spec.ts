// With no signal: the app still opens from the phone, and screens show
// the last saved copy, clearly marked. Signing out wipes the copies.
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

test('a parent opens the app with no signal and sees the saved copy', async ({ page, context }) => {
  await signInWithEmail(page, 'demo.parent@example.com');
  await getThrough(page);
  await expect(page.getByRole('heading', { name: 'Kemar Demofamily' }).first()).toBeVisible();
  // Wait until the app's own files are kept on the phone.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Saved copy from/).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Kemar Demofamily' }).first()).toBeVisible();
  await expect(page.getByText("You're offline.", { exact: false })).toBeVisible();

  // Back online: "Try again" loads fresh data and the note goes away.
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Try again' }).first().click();
  await expect(page.getByText(/Saved copy from/)).toHaveCount(0);

  // Sign out wipes every saved copy from the phone.
  await page.goto('/more');
  await page.getByRole('button', { name: 'Sign out' }).last().click();
  await page.waitForURL(/sign-in/);
  const left = await page.evaluate('Object.keys(localStorage).filter((k) => k.startsWith("scholarhelm-cache:")).length');
  expect(left).toBe(0);
});
