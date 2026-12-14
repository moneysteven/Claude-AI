// V11 Academics, end to end with the demo accounts: SBA stages, What to
// study, merit points and early warning. Each new page is also checked
// with axe (serious or critical problems fail). Run on a fresh demo load.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

const shellTitle = '[data-shell] #page-title';

async function noSeriousA11yProblems(page: Page) {
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

async function academicsRows(page: Page): Promise<string[]> {
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Academics', exact: true }) });
  await expect(card).toBeVisible();
  return (await card.getByRole('link').allInnerTexts()).map((t) => t.split('\n')[0]!.trim());
}

test.describe.serial('academics', () => {
  test('parent: SBA stage, study topics ticked, merit points', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    expect(await academicsRows(page)).toEqual(['SBA progress', 'What to study', 'Merit points']);

    await page.getByRole('link', { name: /SBA progress/ }).click();
    await expect(page.locator(shellTitle)).toHaveText('SBA progress');
    await expect(page.getByText('Stage 2 of 4: Collect information, due Monday 11 January 2027').first()).toBeVisible();
    await expect(page.getByRole('img', { name: 'Stage 2 of 4' }).first()).toBeVisible();
    await noSeriousA11yProblems(page);

    await page.goto('/study');
    await expect(page.getByText('Kemar has revised 2 of 5 topics')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Tick: / })).toHaveCount(0);
    await noSeriousA11yProblems(page);

    await page.goto('/merits');
    await expect(page.getByText('5 points', { exact: true })).toBeVisible();
    await expect(page.getByText('3 points: Excellent work')).toBeVisible();
    await noSeriousA11yProblems(page);

    await page.goto('/early-warning');
    await expect(page.locator(shellTitle)).toHaveText('Page not found');
  });

  test('student: ticks a topic, sees SBA and merit points', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/me');
    expect(await academicsRows(page)).toEqual(['SBA progress', 'What to study', 'Merit points']);

    await page.goto('/study');
    await expect(page.getByText('2 of 5 topics revised')).toBeVisible();
    await page.getByRole('button', { name: 'Tick: Percentages' }).click();
    await expect(page.getByRole('button', { name: 'Revised: Percentages' })).toBeVisible();
    await expect(page.getByText('3 of 5 topics revised')).toBeVisible();
    await page.reload();
    await expect(page.getByText('3 of 5 topics revised')).toBeVisible();
    await noSeriousA11yProblems(page);

    await page.goto('/sba');
    await expect(page.getByText('Stage 2 of 4: Collect information, due Monday 11 January 2027')).toBeVisible();
    await page.goto('/merits');
    await expect(page.getByText('5 points', { exact: true })).toBeVisible();
  });

  test('teacher: early warning, posts topics, ticks an SBA stage, gives points', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    expect(await academicsRows(page)).toEqual(['SBAs', 'What to study', 'Merit points', 'Early warning']);

    await page.getByRole('link', { name: /Early warning/ }).click();
    await expect(page.getByRole('heading', { name: /Your form class/ })).toBeVisible();
    const tyrese = page.getByRole('listitem').filter({ hasText: 'Tyrese Mockley' }).first();
    await expect(tyrese.getByText('Down in 2 subjects', { exact: true })).toBeVisible();
    await expect(tyrese.getByText(/English Language 76% to 56%/)).toBeVisible();
    await noSeriousA11yProblems(page);

    await page.goto('/study');
    await expect(page.getByText(/students revised all 5 topics/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Post topics' }).click();
    await page.getByLabel('Class and subject').selectOption({ label: '8A · Mathematics' });
    await page.getByLabel(/Topics, one on each line/).fill('Area of a triangle\nPerimeter\nVolume of a cube');
    await expect(page.getByText('3 topics', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Post topics' }).last().click();
    await expect(page.getByText('Topics posted')).toBeVisible();
    await expect(page.getByRole('heading', { name: '8A · Mathematics' })).toBeVisible();
    await noSeriousA11yProblems(page);

    await page.goto('/sba');
    await page.getByRole('link', { name: /7A · Mathematics/ }).click();
    await expect(page.getByText('Due Friday 4 December 2026 · 8 of 10 done')).toBeVisible();
    await page.getByRole('button', { name: 'Stage 2' }).click();
    await page.getByRole('button', { name: 'Mark done: Kemar Demofamily' }).click();
    await expect(page.getByRole('button', { name: 'Done: Kemar Demofamily' })).toBeVisible();
    await expect(page.getByText(/· 1 of 10 done/)).toBeVisible();
    await noSeriousA11yProblems(page);

    await page.goto('/merits');
    await page.getByLabel('Student').selectOption({ index: 1 });
    await page.getByRole('button', { name: '2 points' }).click();
    await page.getByRole('button', { name: 'Big effort' }).click();
    await page.getByRole('button', { name: 'Give 2 points' }).click();
    await expect(page.getByText(/2 points given to .*The family has been told\./)).toBeVisible();
    await expect(page.getByText(/: 2 points$/).first()).toBeVisible();
    await noSeriousA11yProblems(page);
  });

  test('the student now sees stage 3 after the teacher ticked stage 2', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/sba');
    await expect(page.getByText('Stage 3 of 4: First draft, due Monday 8 February 2027')).toBeVisible();
  });

  test('admin: merit totals by class and the whole-school early warning', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await enterCode(page);
    await getThrough(page);
    await page.goto('/more');
    expect(await academicsRows(page)).toEqual(['Merit points', 'Early warning']);
    await page.getByRole('link', { name: /Merit points/ }).click();
    await expect(page.getByRole('listitem').filter({ hasText: '7A' }).getByText(/students have points/)).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.goto('/early-warning');
    await expect(page.getByRole('heading', { name: /The whole school/ })).toBeVisible();
    await expect(page.getByText('Jaheim Demofamily')).toBeVisible();
    await page.goto('/sba');
    await expect(page.locator(shellTitle)).toHaveText('Page not found');
  });
});
