// Checkpoint 5 (Sunday 27 December 2026): pictures of the real app into docs/design/ck5/, 390 x 844 at
// device scale 2, Day and Night: Progress, the subject sheet with weak topics, the teacher's mark entry
// (gradebook), the report card and attendance health. Runs only with CK5_SHOTS=1 (otherwise skipped).
// Fake demo accounts and demo data only.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser } from '@playwright/test';
import { clearParentLimits, PARENT, sql } from './ck3-shared';
import { enterCode, getThrough, signInWithEmail } from './helpers';

const ON = process.env.CK5_SHOTS === '1';
test.skip(!ON, 'pictures only when CK5_SHOTS=1');
const ONLY = process.env.CK5_ONLY ?? '';
const dir = path.resolve(import.meta.dirname, '../../docs/design/ck5');

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
  return { ctx, page: await ctx.newPage() };
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';
  test(`ck5 shots › parent Progress and subject sheet (${mode})`, async ({ browser }) => {
    test.skip(!!ONLY && ONLY !== 'parent');
    test.setTimeout(180_000);
    mkdirSync(dir, { recursive: true });
    clearParentLimits();
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await page.evaluate((id) => localStorage.setItem('sh.child', id), sql(`select id from public.students where student_number = 'DHS-0001'`));
    await page.goto('/marks');
    await expect(page.locator('[data-subjects]')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${dir}/app-progress-${mode}.png` });
    await page.screenshot({ path: `${dir}/app-progress-full-${mode}.png`, fullPage: true });
    await page.getByRole('button', { name: /^Mathematics/ }).click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${dir}/app-subject-weak-topics-${mode}.png` });
    // The report card and attendance from the family sheet's pages.
    await page.keyboard.press('Escape');
    await page.goto('/report');
    await page.getByLabel('Child').selectOption({ label: 'Kemar Demofamily' }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/app-report-card-${mode}.png` });
    await page.goto('/attendance');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/app-attendance-health-${mode}.png` });
    await ctx.close();
  });

  test(`ck5 shots › teacher gradebook and register (${mode})`, async ({ browser }) => {
    test.skip(!!ONLY && ONLY !== 'teacher');
    test.setTimeout(240_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/classes');
    await page.getByRole('link', { name: '7A · Mathematics' }).click();
    await page.getByRole('link', { name: /Mid-term Mathematics test/ }).click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${dir}/app-gradebook-${mode}.png` });
    await ctx.close();
    void enterCode;
  });
}
