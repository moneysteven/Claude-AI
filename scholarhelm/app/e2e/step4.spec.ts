// Step 4 (docs/PHASES.md), end to end with the demo accounts: undoing a
// mistake and adding an SBA stage. The admin set-up screens (invite,
// import, set-up page) and the picker are further down. Run on a fresh
// demo load; anything a test adds is taken away at the end.
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();

export async function noSeriousA11yProblems(page: Page) {
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

test.describe.serial('step 4 undo', () => {
  test.afterAll(() => {
    sql(`delete from public.sba_stages where title = 'Final check (e2e)'`);
  });

  test('merits › teacher removes own mistake (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/merits');
    const takeBack = page.getByRole('button', { name: /^Take back the merit points given to / });
    await expect(page.getByLabel('Student')).toBeVisible();
    const before = await takeBack.count();
    await page.getByLabel('Student').selectOption({ index: 1 });
    await page.getByRole('button', { name: '3 points', exact: true }).click();
    await page.getByRole('button', { name: 'Give 3 points' }).click();
    await expect(page.getByText(/3 points given to .*The family has been told\./)).toBeVisible();
    await expect(takeBack).toHaveCount(before + 1);
    await takeBack.first().click();
    await expect(page.getByRole('dialog', { name: 'Are you sure?' })).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('Take back 3 points from');
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Yes, undo it' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(takeBack).toHaveCount(before);
    // The undo is in the school log.
    expect(Number(sql(`select count(*) from public.audit_log where note like 'Undo: merit points taken back%' and at > now() - interval '5 minutes'`))).toBeGreaterThan(0);
  });

  test('sba › teacher adds stage to existing sba (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/sba');
    await page.getByRole('link', { name: /7A · Mathematics/ }).click();
    await expect(page.getByRole('button', { name: 'Stage 1', exact: true })).toBeVisible();
    const stages = await page.getByRole('button', { name: /^Stage \d$/ }).count();
    await page.getByRole('button', { name: 'Add a stage' }).click();
    await page.getByLabel('Stage name').fill('Final check (e2e)');
    await page.getByLabel('Due date').fill('2027-06-30');
    await page.getByRole('button', { name: 'Add stage' }).click();
    await expect(page.getByText('Stage added.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Stage \d$/ })).toHaveCount(stages + 1);
    await expect(page.getByRole('heading', { name: new RegExp(`Stage ${stages + 1} of ${stages + 1}: Final check \\(e2e\\)`) })).toBeVisible();
    // Unticking a stage is an undo, written to the log.
    await page.getByRole('button', { name: 'Stage 1' }).click();
    const done = page.getByRole('button', { name: /^Done: / }).first();
    const who = (await done.getAttribute('aria-label'))!.replace('Done: ', '');
    await done.click();
    await expect(page.getByRole('button', { name: `Mark done: ${who}` })).toBeVisible();
    await page.getByRole('button', { name: `Mark done: ${who}` }).click();
    await expect(page.getByRole('button', { name: `Done: ${who}` })).toBeVisible();
    expect(Number(sql(`select count(*) from public.audit_log where note = 'Undo: SBA stage unticked' and at > now() - interval '5 minutes'`))).toBeGreaterThan(0);
  });

  test('study › teacher deletes list (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/study');
    await page.getByRole('button', { name: 'Post topics' }).click();
    await page.getByLabel('Class and subject').selectOption({ index: 0 });
    await page.getByLabel(/Topics, one on each line/).fill('Posted by mistake (e2e)');
    await page.getByRole('button', { name: 'Post topics' }).last().click();
    await expect(page.getByText('Topics posted')).toBeVisible();
    await expect(page.locator('section').filter({ hasText: 'Posted by mistake (e2e)' })).toBeVisible();
    const lists = await page.getByRole('button', { name: /^Delete the / }).count();
    await page.locator('section').filter({ hasText: 'Posted by mistake (e2e)' }).getByRole('button', { name: /^Delete the / }).click();
    await page.getByRole('button', { name: 'Yes, undo it' }).click();
    await expect(page.getByText('List deleted. Students and parents no longer see it.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Delete the / })).toHaveCount(lists - 1);
  });
});
