// Welfare, the admin's Alerts tab, emergency broadcast, fees and
// People, end to end with the demo accounts (fake data only).
import { expect, test } from '@playwright/test';
import { enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

const shellTitle = '[data-shell] #page-title';
const receipt = `E2E-${Date.now().toString(36).toUpperCase()}`;

test.describe.serial('welfare, alerts, broadcast, fees and people', () => {
  test('teacher reports an incident about a pupil they teach', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/welfare');
    await expect(page.locator(shellTitle)).toHaveText('Welfare');
    await page.getByLabel('Pupil').selectOption({ label: 'Kemar Demofamily (7A)' });
    await page.getByLabel('Type').selectOption('Behaviour');
    await page.getByLabel('What happened').fill('DEMO: ran in the corridor.');
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.getByText('Incident reported')).toBeVisible();
    await expect(page.getByText('Behaviour: Kemar Demofamily')).toBeVisible();
  });

  test('admin reviews it, shares a summary, sends a broadcast, records a payment', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await enterCode(page);
    await getThrough(page);

    // Alerts: close the incident and share a summary with the parents.
    await page.goto('/alerts');
    await expect(page.locator(shellTitle)).toHaveText('Alerts');
    const item = page.getByRole('listitem').filter({ hasText: 'DEMO: ran in the corridor.' });
    await item.getByLabel('Status').selectOption('closed');
    await item.getByRole('switch', { name: 'Share a summary with the parents' }).click();
    await item.getByLabel('Summary for the parents').fill('DEMO: reminded to walk indoors.');
    await item.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('DEMO: ran in the corridor.')).toHaveCount(0);

    // Emergency broadcast from a ready-made message, with a confirmation.
    await page.getByRole('link', { name: 'Emergency broadcast' }).click();
    await page.getByRole('button', { name: 'Early dismissal' }).click();
    await expect(page.getByLabel('Title')).toHaveValue('Early dismissal');
    await page.getByRole('button', { name: 'Send now' }).click();
    await page.getByRole('button', { name: 'Yes, send it' }).click();
    await expect(page.locator(shellTitle)).toHaveText('Broadcast sent');
    await expect(page.getByText('Sent to')).toBeVisible();

    // Fees: find Kemar and record a cash payment.
    await page.goto('/fees');
    await expect(page.locator(shellTitle)).toHaveText('Fees');
    await page.getByLabel('Find a student').fill('DHS-0001');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('link', { name: /Kemar Demofamily/ }).click();
    await page.getByLabel('Amount (J$)').fill('1000');
    await page.getByLabel('Receipt number').fill(receipt);
    await page.getByRole('button', { name: 'Record payment' }).click();
    await expect(page.getByText('Payment recorded')).toBeVisible();
    await expect(page.getByText(`Receipt ${receipt}`, { exact: true })).toBeVisible();
    // The same receipt number cannot be used twice.
    await page.getByLabel('Amount (J$)').fill('1000');
    await page.getByLabel('Receipt number').fill(receipt);
    await page.getByRole('button', { name: 'Record payment' }).click();
    await expect(page.getByText('That receipt number is already used.')).toBeVisible();

    // People: search the students list.
    await page.goto('/people');
    await page.getByLabel('Find a student').fill('Demofamily');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.getByText(/Demofamily, Kemar/)).toBeVisible();
    await page.getByRole('button', { name: 'Staff' }).click();
    await expect(page.getByRole('list', { name: 'Staff' })).toBeVisible();
  });

  test('parent sees the summary, the receipt and the broadcast', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/welfare');
    await expect(page.getByText('DEMO: reminded to walk indoors.')).toBeVisible();
    await expect(page.getByText('DEMO: ran in the corridor.')).toHaveCount(0);

    await page.goto('/fees');
    await expect(page.getByText(`Receipt ${receipt}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Void/ })).toHaveCount(0);

    await page.goto('/notifications');
    await page.getByRole('link', { name: /Early dismissal/ }).first().click();
    await expect(page.locator(shellTitle)).toHaveText('Urgent message from the school');
    await expect(page.getByRole('alert').getByText('Early dismissal')).toBeVisible();
  });

  test('a student cannot open fees, alerts or people', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    for (const path of ['/fees', '/alerts', '/people', '/welfare', '/school-settings']) {
      await page.goto(path);
      await expect(page.locator(shellTitle)).toHaveText('Page not found');
    }
  });

  test('admin sets the grading scale and the incident types; the teacher sees the new type', async ({ page, browser }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await enterCode(page);
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /School settings/ }).click();
    await expect(page.locator(shellTitle)).toHaveText('School settings');

    // Grading scale: add A+ from 90%. A bad scale is caught before saving.
    await expect(page.getByRole('list', { name: 'Grades' }).getByRole('listitem')).toHaveCount(5);
    await page.getByRole('button', { name: 'Add a grade' }).click();
    const last = page.getByRole('list', { name: 'Grades' }).getByRole('listitem').last();
    await last.getByLabel('Letter').fill('A+');
    await last.getByLabel('From (%)').fill('80');
    await expect(page.getByText('Two grades start at 80%.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save grading scale' })).toBeDisabled();
    await last.getByLabel('From (%)').fill('90');
    await page.getByRole('button', { name: 'Save grading scale' }).click();
    await expect(page.getByText('Scale saved with 6 grades.')).toBeVisible();

    // Incident types: the current list, then add one.
    const types = page.getByRole('list', { name: 'Incident types' });
    await expect(types).toContainText('Behaviour');
    await expect(types.getByRole('listitem')).toHaveCount(7);
    await page.getByLabel('New type').fill('Fighting (DEMO)');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByRole('button', { name: 'Save incident types' }).click();
    await expect(page.getByText('List saved with 8 types.')).toBeVisible();

    const ctx = await browser.newContext();
    const teacher = await ctx.newPage();
    await signInWithEmail(teacher, 'demo.teacher@demohigh.example');
    await getThrough(teacher);
    await teacher.goto('/welfare');
    await expect(teacher.getByLabel('Type').locator('option', { hasText: 'Fighting (DEMO)' })).toHaveCount(1);
    await ctx.close();
  });
});
