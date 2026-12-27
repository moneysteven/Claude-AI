// The authenticator code: staff must have one. Since the owner's change of
// 15 December 2026 (sign-in v2) it is asked on the first sign-in on a new
// device only; the server then recognises that device (app/e2e/signin.spec.ts).
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { enterCode, getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const forgetDemoPhones = () => execFileSync('psql', [DB, '-qAtc',
  `delete from private.trusted_phones where user_id in (select id from auth.users where email = 'demo.admin@demohigh.example')`]);

test.describe.serial('authenticator code: required for staff, once per device', () => {
  test.afterAll(() => forgetDemoPhones());

  test('a teacher is asked for the code, with no "Not now"', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Not now' })).toHaveCount(0);
    await enterCode(page);
    await getThrough(page);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  });

  // Replaced 15 December 2026 (owner's change, sign-in v2): this test used to
  // check that a driver types the code at every sign-in. Now the code is asked
  // once per device: signing in again on the same phone needs only the
  // password. The old remembered-phone secret is still removed.
  // Checkpoint 4 (27 December 2026): the Bus Driver role was removed, so the
  // school admin account is used here.
  test('a staff member types the code once on this phone; an old remembered-phone secret is removed', async ({ page }) => {
    forgetDemoPhones();
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
    await enterCode(page);
    await getThrough(page);
    await page.evaluate(() => localStorage.setItem('scholarhelm-phone:old', JSON.stringify({ token: 'a'.repeat(64), expires_at: '2099-01-01T00:00:00Z' })));

    await page.goto('/more');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL(/sign-in/);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    // No getThrough here: it would type the code if one were asked.
    await expect(page.locator('[data-shell] #page-title')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByLabel(/6-digit code/i)).toHaveCount(0);
    expect(await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('scholarhelm-phone:')))).toBe(false);
  });

  test('a new phone (fresh browser) still needs the code', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
  });
});
