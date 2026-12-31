// Register to parent and back: the teacher marks a pupil absent, the parent
// sees it and sends a note, the teacher approves, the day becomes excused.
import { expect, test } from '@playwright/test';
import { noSchoolToday } from './ck3-shared';
import { getThrough, signInWithEmail } from './helpers';

test.describe.serial('attendance loop', () => {
  test('teacher takes the 7A register with Kemar absent', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    if (noSchoolToday()) {
      // A day with no school: Home says so and offers no register; the Register tab still opens 7A.
      await expect(page.locator('[data-no-school]').first()).toHaveText('No school today');
      await page.goto('/register');
      await page.getByRole('link', { name: /^7A\b/ }).click();
    } else {
      await page.getByRole('link', { name: /take the register/i }).click();
    }
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Register 7A');
    const kemar = page.getByRole('radiogroup', { name: /Kemar Demofamily/ });
    await kemar.getByRole('radio', { name: 'Absent' }).click();
    await expect(page.getByText(/1\s*absent/)).toBeVisible();
    await page.getByRole('button', { name: 'Save register' }).click();
    await expect(page.getByText('Register saved')).toBeVisible();
    // Saving again without changes works (version check passes).
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Register saved')).toBeVisible();
  });

  test('parent sees the absence and sends a note', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    // Checkpoint 3 (owner's final locked design): the parent's alerts and Attendance are in the family
    // sheet behind the child pill on Home (the old Home list and Attendance tab are gone).
    await page.locator('[data-child-pill]').click();
    await page.locator('[data-sheet-row="alerts"]').click();
    await expect(page.getByText('Kemar was marked absent').first()).toBeVisible();
    await page.goto('/today');
    await page.locator('[data-child-pill]').click();
    await page.locator('[data-sheet-row="attendance"]').click();
    const kemar = page.getByRole('region', { name: /Kemar Demofamily/ });
    await kemar.getByLabel('Reason').fill('Fever, saw the doctor (DEMO)');
    await kemar.getByRole('button', { name: 'Send absence note' }).click();
    await expect(kemar.getByText('Note sent')).toBeVisible();
    await expect(kemar.getByText('Waiting')).toBeVisible();
  });

  test('teacher approves; the day becomes excused', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/register');
    await expect(page.getByText('Fever, saw the doctor (DEMO)')).toBeVisible();
    await page.getByRole('button', { name: 'Approve' }).first().click();
    await expect(page.getByText('Fever, saw the doctor (DEMO)')).toHaveCount(0);
    await page.goto('/register');
    await page.getByRole('link', { name: /7A/ }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Kemar Demofamily' }).getByText('Excused')).toBeVisible();
  });

  test('a parent cannot open the register', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/register');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });
});
