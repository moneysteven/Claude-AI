// Stage 3 (Helm AI, owner's all-in-one prompt, Friday 1 January 2027). Runs against the local Supabase
// with the demo loaded and the `helm` Edge Function served (HELM_URL can point the app's calls at a
// separately served copy). Demo answers only: no AI provider, no key.
//   s3 › part 1: the header reads "Helm AI · Demo High School" with "Assistant" under it
// Everything a test changes is put back (demo data, local only).
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const started = sql(`select now()::text`);
const PARENT = 'demo.parent@demohigh.example';

function putBack() {
  sql(`delete from public.helm_questions where created_at >= '${started}'`);
}

const sheet = (p: Page) => p.locator('dialog[open] [data-helm-sheet]').first();
async function signedIn(page: Page, email: string) {
  await helmRoute(page.context());
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
}
async function openHelm(page: Page) {
  await page.goto('/today');
  await page.locator('[data-helm-button]').click();
  await expect(sheet(page)).toBeVisible();
}
async function ask(page: Page, q: string) {
  await page.getByLabel('Your question').fill(q);
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  const a = page.locator('[data-helm-answer]').last();
  await expect(a).toBeVisible({ timeout: 20_000 });
  return a;
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);
test.afterAll(() => putBack());

test('s3 › part 1: the button says Helm AI; the header reads "Helm AI · Demo High School" with "Assistant" under it', async ({ page }) => {
  await signedIn(page, PARENT);
  await page.goto('/today');
  await expect(page.locator('[data-helm-button]')).toHaveAccessibleName('Ask Helm AI');
  await openHelm(page);
  const dlg = page.locator('dialog[open]');
  await expect(dlg.locator('h2').first()).toHaveText('Helm AI · Demo High School');
  await expect(dlg.locator('[data-helm-label]')).toHaveText('Assistant');
  await expect(page.getByLabel('Your question')).toHaveAttribute('placeholder', 'Ask Helm AI');
  const a = await ask(page, "What's on the timetable?");
  // Today (Friday 1 January 2027) is New Year's Day in the demo calendar: no live classes.
  await expect(a).toContainText(/No school today/);
});
