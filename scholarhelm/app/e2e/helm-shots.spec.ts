// Helm AI (29 December 2026): iPhone pictures (390 x 844, device scale 2, Day and Night) of the
// Helm AI sheet for a parent, a student, a teacher and a school admin, a draft before it is sent,
// the under-13 student with no button, and the admin's Helm AI settings, into docs/design/helm/.
// Runs only with HELM_SHOTS=1 (otherwise skipped). Demo accounts and demo answers only.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';

const here = fileURLToPath(new URL('.', import.meta.url));
const dir = `${here}../../docs/design/helm`;
const ON = process.env.HELM_SHOTS === '1';
test.skip(!ON, 'pictures only when HELM_SHOTS=1');
test.setTimeout(240_000);
const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const started = sql(`select now()::text`);
test.afterAll(() => sql(`delete from public.helm_questions where created_at >= '${started}'`));

const MODES = [['light', 'day'], ['dark', 'night']] as const;

async function phone(browser: Browser, email: string) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await helmRoute(ctx);
  const page = await ctx.newPage();
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  return { ctx, page };
}
async function settle(page: Page, ms = 900) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(ms);
}
/** Opens the sheet and asks one question (from the suggested list when it is there). */
async function ask(page: Page, question: string, opts: { tutor?: boolean } = {}) {
  await page.locator('[data-helm-button]').click();
  const sheet = page.locator('dialog[open] [data-helm-sheet]').first();
  await expect(sheet).toBeVisible();
  if (opts.tutor) await page.getByRole('switch', { name: 'Tutor mode' }).click();
  const chip = sheet.getByRole('button', { name: question, exact: true });
  if (await chip.isVisible().catch(() => false)) await chip.click();
  else {
    await page.getByLabel('Your question').fill(question);
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
  }
  await expect(page.locator('[data-helm-answer]').last()).toBeVisible({ timeout: 20_000 });
  await settle(page, 700);
}
async function both(page: Page, name: string, before?: () => Promise<void>) {
  for (const [scheme, mode] of MODES) {
    await page.emulateMedia({ colorScheme: scheme });
    if (before) await before();
    await settle(page, 600);
    await page.screenshot({ path: `${dir}/${name}-${mode}.png` });
  }
}

test('helm shots › parent: the button, the sheet, and a draft before it is sent', async ({ browser }) => {
  mkdirSync(dir, { recursive: true });
  const { ctx, page } = await phone(browser, 'demo.parent@demohigh.example');
  await expect(page.locator('[data-helm-button]')).toBeVisible({ timeout: 15_000 });
  await both(page, 'helm-button-parent-home');
  await ask(page, 'How is my child doing?');
  await both(page, 'helm-sheet-parent');
  await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).click();
  await settle(page);
  await ask(page, 'Draft a message to the teacher');
  await page.locator('[data-helm-draft]').scrollIntoViewIfNeeded();
  await both(page, 'helm-draft-before-send');
  await page.locator('[data-helm-use]').click();
  await expect(page.locator('#nm-body')).not.toHaveValue('', { timeout: 15_000 });
  await both(page, 'helm-draft-in-message-box');
  await ctx.close();
});

test('helm shots › student 13+ (tutor mode) and the under-13 student with no button', async ({ browser }) => {
  mkdirSync(dir, { recursive: true });
  const { ctx, page } = await phone(browser, DEMO_STUDENT);
  await ask(page, 'Help me with fractions step by step', { tutor: true });
  await both(page, 'helm-sheet-student');
  await ctx.close();
  const kemar = sql(`select id || '|' || coalesce(date_of_birth::text, '') from public.students where first_name = 'Kemar' and last_name = 'Demofamily'`).split('|');
  sql(`update public.students set date_of_birth = (current_date - interval '12 years')::date where id = '${kemar[0]}'`);
  try {
    const young = await phone(browser, DEMO_STUDENT);
    await young.page.waitForTimeout(3000);
    await expect(young.page.locator('[data-helm-button]')).toHaveCount(0);
    await both(young.page, 'helm-under13-student-no-button');
    await young.ctx.close();
  } finally {
    sql(`update public.students set date_of_birth = ${kemar[1] ? `'${kemar[1]}'` : 'null'} where id = '${kemar[0]}'`);
  }
});

test('helm shots › teacher', async ({ browser }) => {
  mkdirSync(dir, { recursive: true });
  const { ctx, page } = await phone(browser, 'demo.teacher@demohigh.example');
  await ask(page, 'Who is below 55% in Maths?');
  await both(page, 'helm-sheet-teacher');
  await ctx.close();
});

test('helm shots › school admin: the sheet and the Helm AI settings', async ({ browser }) => {
  mkdirSync(dir, { recursive: true });
  const { ctx, page } = await phone(browser, 'demo.admin@demohigh.example');
  await ask(page, 'Attendance today');
  await both(page, 'helm-sheet-admin');
  await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).click();
  await page.goto('/school-settings');
  await settle(page);
  await page.getByRole('button', { name: /Helm AI assistant/ }).click();
  await expect(page.locator('dialog[open] [data-helm-admin] [role="switch"]').first()).toBeVisible({ timeout: 15_000 });
  await both(page, 'helm-admin-settings');
  await ctx.close();
});
