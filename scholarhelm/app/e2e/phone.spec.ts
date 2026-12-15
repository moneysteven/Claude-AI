// The authenticator code: teachers type it at every sign-in, and so do
// drivers since step 3 (the remembered driver phone is retired).
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { enterCode, getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const forgetDemoPhones = () => execFileSync('psql', [DB, '-qAtc',
  `delete from private.trusted_phones where user_id in (select id from auth.users where email like 'demo.driver%@demohigh.example')`]);

test.describe.serial('authenticator code: required at every sign-in', () => {
  test.afterAll(() => forgetDemoPhones());

  test('a teacher is asked for the code, with no "Not now"', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Not now' })).toHaveCount(0);
    await enterCode(page);
    await getThrough(page);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  });

  // Step 3 (docs/PHASES.md): the remembered driver phone was retired with the
  // driver role (decision 69, replaced 14 December 2026). A driver now types
  // the code at every sign-in, and an old secret left on the phone is removed.
  test('a driver types the code at every sign-in; an old remembered-phone secret is removed', async ({ page }) => {
    forgetDemoPhones();
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await enterCode(page);
    await getThrough(page);
    await page.evaluate(() => localStorage.setItem('scholarhelm-phone:old', JSON.stringify({ token: 'a'.repeat(64), expires_at: '2099-01-01T00:00:00Z' })));

    await page.goto('/more');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL(/sign-in/);
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
    expect(await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('scholarhelm-phone:')))).toBe(false);
  });

  test('a new phone (fresh browser) still needs the code', async ({ page }) => {
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
  });
});
