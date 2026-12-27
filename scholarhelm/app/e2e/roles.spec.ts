// Each demo role signs in and sees its own Today screen, and cannot open
// another role's pages. Uses only the fake demo accounts.
import { expect, test } from '@playwright/test';
import { chooseRole, enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

test.describe('sign in and Today, per role', () => {
  test('wrong password gives a plain message', async ({ page }) => {
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    await page.getByRole('button', { name: 'Continue with Email' }).click();
    await page.getByLabel('Email', { exact: true }).fill('demo.parent@demohigh.example');
    await page.getByLabel('Password', { exact: true }).fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(/don.t match/i);
  });

  test('student', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await expect(page.locator('[data-shell] #page-title')).toContainText('Kemar');
    await expect(page.getByRole('heading', { name: "Today's lessons" })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Homework due soon' })).toBeVisible();
    await expect(page.getByText('DEMO', { exact: false }).first()).toBeVisible();
    // A student cannot open the teacher register by typing the address.
    await page.goto('/register');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });

  test('parent sees both children and the consent prompt', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    // Checkpoint 3 (owner's final locked design): both children are in the family sheet behind the
    // child pill, the consent prompt is in "Things to do", and the school's alerts open from the sheet.
    await page.locator('[data-child-pill]').click();
    await expect(page.locator('[data-switch-child="Kemar"]')).toBeVisible();
    await expect(page.locator('[data-switch-child="Jaheim"]')).toBeVisible();
    await expect(page.locator('[data-sheet-row="alerts"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('[data-things]').click();
    await expect(page.getByText('Consent needed for Jaheim')).toBeVisible();
  });

  test('teacher sees the form class register', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await expect(page.getByRole('heading', { name: 'Form class 7A' })).toBeVisible();
    await expect(page.getByRole('link', { name: /(take|change) the register/i })).toBeVisible();
  });

  test('admin needs the authenticator code, then sees the school', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await enterCode(page);
    await getThrough(page);
    await expect(page.getByText('Registers taken')).toBeVisible();
    await expect(page.getByRole('link', { name: /emergency broadcast/i })).toBeVisible();
  });

  test('driver starts the route and gets SOS', async ({ page }) => {
    await signInWithEmail(page, 'demo.driver@demohigh.example');
    await getThrough(page);
    await expect(page.getByRole('heading', { name: 'Route 1 (morning)' })).toBeVisible();
    const start = page.getByRole('button', { name: 'Start route' });
    if (await start.isVisible()) await start.click();
    await expect(page.getByRole('button', { name: 'SOS' })).toBeVisible();
    await page.getByRole('button', { name: 'SOS' }).click();
    await expect(page.getByRole('dialog', { name: 'Send SOS?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
  });

  test('Ministry sees totals only', async ({ page }) => {
    await signInWithEmail(page, 'demo.ministry@ministry-demo.example');
    await enterCode(page);
    await getThrough(page);
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Overview');
    await expect(page.getByText('Demo High School').first()).toBeVisible();
    await expect(page.getByText('Kemar')).toHaveCount(0);
  });

  test('sign out everywhere ends the session', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/settings/devices');
    await expect(page.getByText('This device')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out of all devices' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Sign out of all devices' }).click();
    await expect(page).toHaveURL(/sign-in/);
  });
});
