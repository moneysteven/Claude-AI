// The preview's Progress ring (owner comment, Friday 1 January 2027: "this says 0 ... everything must match up and
// add up"): after the count-up the centre shows the term average, not 0, and it is the rounded mean of the
// subject percentages listed under it, and the same number Home shows.
import path from 'node:path';
import { expect, test } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;

test('preview Progress: the centre number counts up to the term average, which is the mean of the subjects', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: /^Parent/ }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(0).click();
  await page.waitForTimeout(1200);
  const homeAvg = await page.locator('#view').getByText(/^\d+%$/).allTextContents();
  await page.locator('#tabbar .tab', { hasText: 'Progress' }).first().click();
  await page.waitForTimeout(1800);
  const centre = Number(await page.locator('#view .v29-prog [data-count]').textContent());
  const said = Number((await page.locator('#view .v29-prog .sr-only').first().textContent())!.replace('%', ''));
  const subjects = (await page.locator('#view .v29-row .v29-pct').allTextContents()).map((s) => parseFloat(s));
  expect(subjects.length).toBeGreaterThan(2);
  expect(centre, 'the centre is not left at 0').toBe(said);
  expect(centre).toBe(Math.round(subjects.reduce((a, b) => a + b, 0) / subjects.length));
  expect(homeAvg.map((s) => parseFloat(s)), 'Home shows the same term average').toContain(centre);
  await ctx.close();
});
