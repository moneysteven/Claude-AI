// Gradebook, homework and notices, end to end with demo accounts.
import { expect, test } from '@playwright/test';
import { enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

const shellTitle = '[data-shell] #page-title';

test.describe.serial('marks, homework and notices', () => {
  test('teacher creates a test, enters marks, sets homework', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@example.com');
    await getThrough(page);
    await page.goto('/classes');
    await page.getByRole('link', { name: '7A · Mathematics' }).click();
    await page.getByRole('button', { name: 'New assessment' }).click();
    await page.getByLabel('Title').fill('Fractions quiz (DEMO)');
    await page.getByLabel('Out of').fill('20');
    await page.getByRole('button', { name: 'Create' }).click();
    await page.getByRole('link', { name: /Fractions quiz \(DEMO\)/ }).click();
    await expect(page.locator(shellTitle)).toHaveText('Fractions quiz (DEMO)');
    // An impossible score is caught before saving.
    await page.getByLabel(/Kemar Demofamily/).fill('25');
    await expect(page.getByText('0 to 20')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save marks' })).toBeDisabled();
    await page.getByLabel(/Kemar Demofamily/).fill('17');
    await page.getByRole('button', { name: 'Save marks' }).click();
    await expect(page.getByText('1 mark saved.')).toBeVisible();

    await page.getByRole('link', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Set homework' }).click();
    await page.getByLabel('Title').fill('Fractions practice (DEMO)');
    await page.getByRole('button', { name: 'Set homework' }).last().click();
    await expect(page.getByText('Homework set')).toBeVisible();
  });

  test('student sees the mark, ticks the homework done', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/marks');
    await expect(page.getByText('Fractions quiz (DEMO)')).toBeVisible();
    await expect(page.getByText('85%')).toBeVisible();
    await page.goto('/homework');
    const row = page.getByRole('listitem').filter({ hasText: 'Fractions practice (DEMO)' });
    await row.getByRole('button', { name: 'Mark done' }).click();
    await expect(row.getByRole('button', { name: 'Done' })).toBeVisible();
    await page.goto('/timetable');
    await expect(page.getByRole('tab', { name: /Mon/ })).toBeVisible();
  });

  test('admin posts a notice to all parents; a parent reads it', async ({ page, browser }) => {
    await signInWithEmail(page, 'demo.admin@example.com');
    await enterCode(page);
    await getThrough(page);
    await page.goto('/notices');
    await page.getByRole('button', { name: 'Post a notice' }).click();
    await page.getByLabel('Who is it for?').selectOption('parents');
    await page.getByLabel('Title').fill('Parents meeting (DEMO)');
    await page.getByLabel('Notice', { exact: true }).fill('Thursday at 5 pm in the hall.');
    await page.getByRole('button', { name: 'Post' }).click();
    await expect(page.getByText('Parents meeting (DEMO)')).toBeVisible();

    const ctx = await browser.newContext();
    const p2 = await ctx.newPage();
    await signInWithEmail(p2, 'demo.parent@example.com');
    await getThrough(p2);
    await p2.goto('/notices');
    const saved = p2.waitForResponse((r) => r.url().includes('/rpc/mark_notice_read'));
    await p2.getByText('Parents meeting (DEMO)').click();
    await saved;
    await expect(p2.getByText('Thursday at 5 pm in the hall.')).toBeVisible();
    await ctx.close();

    await page.reload();
    await page.getByText('Parents meeting (DEMO)').click();
    await expect(page.getByText('Opened by 1 person.')).toBeVisible();
  });

  test('a student cannot open the gradebook', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/classes');
    await expect(page.locator(shellTitle)).toHaveText('Page not found');
  });
});
