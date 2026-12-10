import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

// Primary schools (owner, 10 December 2026): children have no accounts, the
// teacher sends progress to parents, and the admin sees the whole school.
test.describe.configure({ mode: 'serial' });

test('primary teacher sends progress, parent sees it', async ({ page, browser }) => {
  await signInWithEmail(page, 'demo.primary.teacher@demoprimary.example');
  await getThrough(page);
  await page.getByRole('link', { name: 'Progress' }).first().click();
  await expect(page.getByRole('list', { name: 'Children in 3 Blue' })).toBeVisible();
  await page.getByRole('button', { name: /send progress to parents/i }).first().click();
  await page.getByRole('button', { name: 'Yes, send' }).click();
  await expect(page.getByText(/sent/i).first()).toBeVisible();

  const ctx = await browser.newContext();
  const parent = await ctx.newPage();
  await signInWithEmail(parent, 'demo.primary.parent@demoprimary.example');
  await getThrough(parent);
  await expect(parent.getByRole('link', { name: 'Bus' })).toHaveCount(0);
  await parent.goto('/progress');
  await expect(parent.getByText(/Mathematics/).first()).toBeVisible();
  await ctx.close();
});

test('primary admin sees the school and can rename a class', async ({ page }) => {
  await signInWithEmail(page, 'demo.primary.admin@demoprimary.example');
  await getThrough(page);
  await page.goto('/overview');
  await expect(page.getByText('1 Blue').first()).toBeVisible();
  await page.goto('/school-settings');
  const field = page.getByLabel('Grade 1 class').first();
  await field.fill('1 Purple');
  await page.getByRole('button', { name: 'Save 1 Purple' }).click();
  await expect(page.getByText(/Renamed to 1 Purple/)).toBeVisible();
  await field.fill('1 Blue');
  await page.getByRole('button', { name: 'Save 1 Blue' }).click();
  await expect(page.getByText(/Renamed to 1 Blue/)).toBeVisible();
});
