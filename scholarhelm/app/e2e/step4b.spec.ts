// Step 4b (docs/PHASES.md), end to end with the demo accounts. Run on a
// fresh demo load; anything a test adds is taken away at the end.
import { expect, test } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';
import { freshPage, noSeriousA11yProblems, sql } from './step4-shared';

test.describe.serial('step 4b calendar', () => {
  test.afterAll(() => { sql(`delete from public.calendar_events where title like '%(e2e)'`); });

  test('calendar › admin adds event and families see it', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /School calendar/ }).click();
    await expect(page.getByRole('heading', { name: 'School calendar' })).toBeVisible();
    await page.getByLabel('What is it?').fill('Science fair (e2e)');
    await page.getByLabel('Kind').selectOption('event');
    await page.getByLabel('First day').fill('2026-12-16');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Added to the calendar.')).toBeVisible();
    await page.locator('[data-day="2026-12-16"]').click();
    await expect(page.locator('[data-day-panel]')).toContainText('Science fair (e2e)');

    await freshPage(page);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/calendar');
    await page.locator('[data-day="2026-12-16"]').click();
    await expect(page.locator('[data-day-panel]')).toContainText('Science fair (e2e)');
    await noSeriousA11yProblems(page);
  });

  test('calendar › dot on days with events', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/calendar');
    await expect(page.getByRole('heading', { name: 'December 2026', exact: true })).toBeVisible();
    // 25 December (Christmas Day, in the Christmas holiday) and 17 December (concert) have dots; 15 December has none.
    await expect(page.locator('[data-day="2026-12-25"] [data-dot]')).toBeVisible();
    await expect(page.locator('[data-day="2026-12-17"] [data-dot]')).toBeVisible();
    await expect(page.locator('[data-day="2026-12-15"] [data-dot]')).toHaveCount(0);
    await expect(page.locator('[data-day="2026-12-25"]')).toHaveAttribute('aria-label', /Friday 25 December 2026, 2 things/);
    await page.locator('[data-day="2026-12-25"]').click();
    await expect(page.locator('[data-day-panel]')).toContainText('Christmas Day');
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.getByRole('heading', { name: 'January 2027', exact: true })).toBeVisible();
    await expect(page.locator('[data-day="2027-01-06"] [data-dot]')).toBeVisible();
  });
});
