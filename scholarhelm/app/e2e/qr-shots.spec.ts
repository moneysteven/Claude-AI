// QR parent linking (28 December 2026): pictures of the real app into docs/design/qr-linking/,
// 390 x 844 at device scale 2, Day and Night. Runs only with QR_SHOTS=1 (otherwise skipped).
// Fake demo accounts and demo data only; everything changed is put back.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser } from '@playwright/test';
import { PARENT, sql } from './ck3-shared';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';
import { ADMIN, COPARENT, KAI_CODE, KAI_DOB, qrVideo, restoreLinking } from './qr-shared';

const ON = process.env.QR_SHOTS === '1';
test.skip(!ON, 'pictures only when QR_SHOTS=1');
const dir = path.resolve(import.meta.dirname, '../../docs/design/qr-linking');
// The camera looks at nothing, so the viewfinder is shown waiting.
test.use({
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${qrVideo('')}`] },
});
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => restoreLinking());
test.afterAll(() => restoreLinking());

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true, permissions: ['camera'] });
  return { ctx, page: await ctx.newPage() };
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';

  test(`qr shots › student My Parent Code (${mode})`, async ({ browser }) => {
    test.setTimeout(120_000);
    mkdirSync(dir, { recursive: true });
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await page.goto('/me');
    await expect(page.locator('[data-parent-code]')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/app-student-parent-code-${mode}.png` });
    await page.locator('[data-linked-guardians]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/app-student-linked-parents-${mode}.png` });
    await ctx.close();
  });

  test(`qr shots › parent scanner, typing, date of birth, linked (${mode})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await page.goto('/children/add');
    await expect(page.locator('[data-viewfinder]')).toBeVisible();
    await expect(page.locator('[data-scan-hint]')).toHaveText(/Point the camera/, { timeout: 15_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-parent-scanner-${mode}.png` });
    await page.locator('[data-type-instead]').click();
    await page.locator('input[data-code-input]').fill(KAI_CODE);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-type-code-${mode}.png` });
    await page.getByRole('button', { name: 'Next' }).click();
    await page.locator('[data-dob-input]').fill('2019-03-04');
    await page.locator('[data-link-child]').click();
    await expect(page.locator('[data-link-error="no_match"]')).toBeVisible();
    await page.locator('[data-dob-input]').fill(KAI_DOB);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-dob-step-${mode}.png` });
    await page.locator('[data-link-child]').click();
    await expect(page.locator('[data-linked-child="Kai"]')).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-child-linked-${mode}.png` });
    await page.goto('/today');
    await expect(page.locator('[data-child-pill]')).toContainText('Kai', { timeout: 15_000 });
    await page.locator('[data-child-pill]').click();
    await expect(page.locator('[data-switch-child="Kai"]')).toBeVisible();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}/app-switcher-with-new-child-${mode}.png` });
    await page.keyboard.press('Escape');
    await page.goto('/children');
    await expect(page.locator('[data-child-row="Kai"]')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-my-children-${mode}.png` });
    await page.getByRole('button', { name: 'Remove Kai Testington' }).click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-remove-child-sheet-${mode}.png` });
    await ctx.close();
    restoreLinking();
  });

  test(`qr shots › co-parent unlink request banner (${mode})`, async ({ browser }) => {
    test.setTimeout(120_000);
    restoreLinking();
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, COPARENT);
    await getThrough(page);
    await page.goto('/children');
    await expect(page.locator('[data-unlink-banner="Kemar"]')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${dir}/app-unlink-request-banner-${mode}.png` });
    await ctx.close();
  });

  test(`qr shots › admin emergency unlink (${mode})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, ADMIN);
    await getThrough(page);
    await page.goto('/people');
    await page.getByLabel('Find a student by name or number').fill('Kemar');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('button', { name: 'Parents and guardians of Demofamily, Kemar' }).click();
    await expect(page.locator('[data-guardian-link="Dwayne Demofamily"]')).toBeVisible();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${dir}/app-admin-guardians-${mode}.png` });
    await page.getByRole('button', { name: 'Unlink Dwayne Demofamily' }).click();
    await page.locator('input[data-unlink-reason]').fill('Wrong link reported by the family (DEMO)');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-admin-emergency-unlink-${mode}.png` });
    await ctx.close();
    sql('select 1');
  });
}
