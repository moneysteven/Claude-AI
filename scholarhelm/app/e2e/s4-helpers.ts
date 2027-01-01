// Stage 4 (Friday 1 January 2027): shared helpers for the s4 specs (kept out of the spec files, so no
// spec imports another spec). The preview opening is the same as s3-helm-ai-preview.spec.ts.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { devices, expect, type Browser, type Locator, type Page } from '@playwright/test';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();

export const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const { defaultBrowserType: _b, ...pixel7 } = devices['Pixel 7'];
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
export type Role = keyof typeof ROLE_INDEX;
export type Size = 'phone' | 'desktop';

export async function openPreview(browser: Browser, role: Role, opts: { scheme?: 'light' | 'dark'; size?: Size; video?: string; reduced?: boolean } = {}) {
  const desktop = opts.size === 'desktop';
  const viewport = desktop ? { width: 1440, height: 900 } : { width: 390, height: 844 };
  const ctx = await browser.newContext({ ...(desktop ? {} : pixel7), viewport, deviceScaleFactor: 2, isMobile: !desktop, hasTouch: !desktop,
    colorScheme: opts.scheme ?? 'light', reducedMotion: opts.reduced ? 'reduce' : 'no-preference', ...(opts.video ? { recordVideo: { dir: opts.video, size: viewport } } : {}) });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|openfreemap/.test(m.text())) errors.push(m.text()); });
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ }[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}
export const sheetOf = (page: Page) => page.locator('#v37-sheet [data-helm-sheet]');
export async function askPreview(page: Page, q: string): Promise<Locator> {
  const sheet = sheetOf(page);
  if (!(await sheet.isVisible())) { await page.locator('#v37-fab').click(); await expect(sheet).toBeVisible(); }
  const before = await sheet.locator('[data-helm-answer]').count();
  await sheet.getByLabel('Your question').fill(q);
  await sheet.getByRole('button', { name: 'Ask', exact: true }).click();
  const a = sheet.locator('[data-helm-answer]').nth(before);
  await expect(a).toBeVisible({ timeout: 5000 });
  return a;
}
