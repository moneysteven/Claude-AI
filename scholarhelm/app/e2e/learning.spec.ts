// Gradebook, homework and notices, end to end with demo accounts.
import { expect, test } from '@playwright/test';
import { enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

const shellTitle = '[data-shell] #page-title';

test.describe.serial('marks, homework and notices', () => {
  test('teacher creates a test, enters marks, sets homework', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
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
    await expect(page.getByText('Students and parents cannot see these marks yet.')).toBeVisible();

    // V20: the round back button in the bar (the subtitle's own Back link is hidden behind it and does the same).
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Set homework' }).click();
    await page.getByLabel('Title').fill('Fractions practice (DEMO)');
    await page.getByRole('button', { name: 'Set homework' }).last().click();
    await expect(page.getByText('Homework set')).toBeVisible();
  });

  test('the student cannot see the mark until the teacher releases it', async ({ page, browser }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/marks');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.sh-skeleton')).toHaveCount(0);
    await expect(page.getByText('Fractions quiz (DEMO)')).toHaveCount(0);

    const ctx = await browser.newContext();
    const teacher = await ctx.newPage();
    await signInWithEmail(teacher, 'demo.teacher@demohigh.example');
    await getThrough(teacher);
    await teacher.goto('/classes');
    await teacher.getByRole('link', { name: '7A · Mathematics' }).click();
    const row = teacher.getByRole('link', { name: /Fractions quiz \(DEMO\)/ });
    await expect(row).toContainText('Not released');
    await row.click();
    await teacher.getByRole('button', { name: 'Release marks' }).click();
    await teacher.getByRole('dialog').getByRole('button', { name: 'Release marks' }).click();
    await expect(teacher.getByText('1 mark released. Students and parents have been told.')).toBeVisible();
    await expect(teacher.getByText('Students and parents can see these marks.', { exact: false })).toBeVisible();
    await ctx.close();
  });

  test('student sees the mark with a letter grade, ticks the homework done', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/marks');
    await page.getByRole('button', { name: /Mathematics/ }).click();
    await expect(page.getByText('Fractions quiz (DEMO)')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Fractions quiz (DEMO)' }).last().getByText('85% · A')).toBeVisible();
    await page.goto('/homework');
    const row = page.getByRole('listitem').filter({ hasText: 'Fractions practice (DEMO)' });
    await row.getByRole('button', { name: 'Mark done' }).click();
    await expect(row.getByRole('button', { name: 'Done' })).toBeVisible();
    await page.goto('/timetable');
    // Day view first (day strip and agenda); the week grid is one tap away.
    await expect(page.getByRole('tablist', { name: 'Day' })).toBeVisible();
    await page.getByRole('tab', { name: 'Week' }).click();
    await expect(page.getByRole('columnheader', { name: /Mon/ })).toBeVisible();
    await page.getByRole('button', { name: /, Monday, / }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('admin posts a notice to all parents; a parent reads it', async ({ page, browser }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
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
    await signInWithEmail(p2, 'demo.parent@demohigh.example');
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
