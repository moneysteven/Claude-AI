// Owner decision: drivers type the authenticator code once per phone; the
// phone is then remembered for 30 days, so it never slows them down at the
// bus. Teachers type it at every sign-in.
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { enterCode, getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const forgetDemoPhones = () => execFileSync('psql', [DB, '-qAtc',
  `delete from private.trusted_phones where user_id in (select id from auth.users where email like 'demo.driver%@demohigh.example')`]);

test.describe.serial('authenticator code: required, and remembered on a driver\'s phone', () => {
  test.afterAll(() => forgetDemoPhones());

  test('a teacher is asked for the code, with no "Not now"', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Not now' })).toHaveCount(0);
    await enterCode(page);
    await getThrough(page);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  });

  test('a driver types the code once; the next sign-in on that phone needs no code', async ({ page }) => {
    forgetDemoPhones();
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await expect(page.getByText(/remembered for 30 days/)).toBeVisible();
    await enterCode(page);
    await getThrough(page);
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('scholarhelm-phone:'))), { timeout: 10_000 }).toBe(true);

    // Sign out, then back in on the same phone: straight in.
    await page.goto('/more');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL(/sign-in/);
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await getThrough(page);
    await expect(page.getByLabel(/6-digit code/i)).toHaveCount(0);
    await page.goto('/roster');
    await expect(page.getByText(/Route 1 \(morning\)/).first()).toBeVisible();

    // The driver can forget the phone.
    await page.goto('/settings/security');
    await page.getByRole('button', { name: 'Forget remembered phones' }).click();
    await expect(page.getByText('Phones forgotten')).toBeVisible();
  });

  test('a new phone (fresh browser) still needs the code', async ({ page }) => {
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible();
  });
});
