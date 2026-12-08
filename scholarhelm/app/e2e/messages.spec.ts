// Parent messages the form teacher; the teacher replies. Messaging is
// only open in school hours, so outside them the test checks the
// "closed" message instead.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

async function messagingOpen(page: Page): Promise<boolean> {
  await page.goto('/messages');
  await page.locator('[data-shell] #page-title').waitFor();
  await page.waitForLoadState('networkidle');
  return !(await page.getByText('Messaging is closed right now').isVisible());
}

test.describe.serial('messages', () => {
  test('parent starts a conversation with the form teacher', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@example.com');
    await getThrough(page);
    const open = await messagingOpen(page);
    await page.getByRole('link', { name: 'New message' }).click();
    await page.getByLabel('About which child?').selectOption({ label: 'Kemar Demofamily' });
    await expect(page.getByLabel('To', { exact: true })).toContainText('Form teacher');
    await page.getByLabel('Subject').fill('Fractions homework (DEMO)');
    await page.getByLabel('Message').fill('Kemar found question 4 hard. Any tips?');
    await page.getByRole('button', { name: 'Send' }).click();
    if (open) {
      await expect(page.locator('[data-shell] #page-title')).toHaveText('Fractions homework (DEMO)');
      await expect(page.getByText('Kemar found question 4 hard. Any tips?')).toBeVisible();
    } else {
      await expect(page.getByRole('alert')).toContainText(/hours|closed/i);
      test.skip(true, 'Outside messaging hours: the closed message was shown instead.');
    }
  });

  test('teacher sees it, replies; the parent can report a message', async ({ page, browser }) => {
    await signInWithEmail(page, 'demo.teacher@example.com');
    await getThrough(page);
    test.skip(!(await messagingOpen(page)), 'Outside messaging hours');
    await page.getByRole('link', { name: /Fractions homework \(DEMO\)/ }).click();
    await page.getByLabel('Reply').fill('Try drawing the fractions as pizza slices.');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Try drawing the fractions as pizza slices.')).toBeVisible();

    const ctx = await browser.newContext();
    const p2 = await ctx.newPage();
    await signInWithEmail(p2, 'demo.parent@example.com');
    await getThrough(p2);
    await p2.goto('/messages');
    await p2.getByRole('link', { name: /Fractions homework \(DEMO\)/ }).click();
    await expect(p2.getByText('Try drawing the fractions as pizza slices.')).toBeVisible();
    await p2.getByRole('button', { name: 'Report' }).click();
    await p2.getByLabel('Why are you reporting it?').fill('Testing the report button (DEMO)');
    await p2.getByRole('dialog').getByRole('button', { name: 'Report' }).click();
    await expect(p2.getByText('Reported. The school office will look at it.')).toBeVisible();
    await ctx.close();
  });

  test('a student has no Messages tab and cannot open it', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Change role' }).click();
    await page.getByRole('tab', { name: /student/i }).click();
    await page.getByLabel('School code').fill('DHS');
    await page.getByLabel('Student number').fill('DHS-0001');
    await page.getByLabel('Password', { exact: true }).fill('Demo-only-2027');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await getThrough(page);
    await page.goto('/messages');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });
});
