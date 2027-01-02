// With no signal: the app still opens from the phone, and screens show
// the last saved copy, clearly marked. Signing out wipes the copies.
import { expect, test } from '@playwright/test';
import { chooseRole, getThrough, signInWithEmail } from './helpers';

test('a parent opens the app with no signal and sees the saved copy', async ({ page, context }) => {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  // Checkpoint 3: Home names the selected child in the child pill (it was a list of children).
  const pill = page.locator('[data-child-pill]');
  await expect(pill).toHaveAccessibleName(/(Kemar|Jaheim) Demofamily/);
  // Wait until the app's own files are kept on the phone.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
  // Let every part of Home finish loading (and save its copy) before going offline; on a slow machine
  // the day card was still loading, so offline it had no saved copy and showed its own error.
  await expect(page.locator('.sh-arc-skeleton')).toHaveCount(0, { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);

  // What is saved on the phone is encrypted: no names readable in storage.
  const dump = String(await page.evaluate('JSON.stringify(localStorage)'));
  expect(dump).toContain('scholarhelm-cache:');
  expect(dump).not.toContain('Kemar');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Saved copy from/).first()).toBeVisible({ timeout: 20_000 });
  await expect(pill).toHaveAccessibleName(/(Kemar|Jaheim) Demofamily/);
  await expect(page.getByRole('status').filter({ hasText: "You're offline." })).toBeVisible();
  // No part of Home fails offline: every part shows its saved copy.
  await expect(page.getByRole('alert').filter({ hasText: "You're offline." })).toHaveCount(0);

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
  // The encryption key is deleted too.
  const key = await page.evaluate(`new Promise((ok) => {
    const r = indexedDB.open('scholarhelm-vault', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('keys');
    r.onsuccess = () => { const g = r.result.transaction('keys').objectStore('keys').get('cache-key'); g.onsuccess = () => ok(g.result ? 'there' : 'gone'); };
  })`);
  expect(key).toBe('gone');
});

test('"Shared computer, don\'t save": nothing is kept, and a new tab is signed out', async ({ page, context }) => {
  await page.goto('/sign-in');
  await chooseRole(page, 'Teacher');
  await page.getByRole('button', { name: 'Continue with Email' }).click();
  await page.getByLabel('Email', { exact: true }).fill('demo.teacher@demohigh.example');
  await page.getByLabel('Password', { exact: true }).fill('Demo-only-2027-JA');
  await page.getByLabel("Shared computer, don't save").check();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  await page.goto('/classes');
  await expect(page.getByRole('link', { name: '7A · Mathematics' })).toBeVisible();

  const stored = String(await page.evaluate('JSON.stringify(Object.keys(localStorage))'));
  expect(stored).not.toContain('scholarhelm-cache:');
  expect(stored).not.toContain('scholarhelm-auth');

  // A new tab (like reopening the browser) is not signed in.
  const other = await context.newPage();
  await other.goto('/today');
  await other.waitForURL(/sign-in/);
});
