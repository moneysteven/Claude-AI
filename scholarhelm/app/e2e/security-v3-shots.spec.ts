// Pictures of the security v3 screens for docs/design/security-v3/:
// 390 px wide, device scale 2, Day and Night. Runs only with
// SECURITY_SHOTS=1 (otherwise skipped). Fake demo accounts only; each
// account is put back as it was.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail, totp } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/security-v3`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
if (!/@(127\.0\.0\.1|localhost):/.test(DB)) throw new Error('Local database only.');
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const SCHEMES = ['light', 'dark'] as const;
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];

test.skip(process.env.SECURITY_SHOTS !== '1', 'pictures only when SECURITY_SHOTS=1');

function resetAccount(email: string) {
  sql(`with u as (select id from auth.users where email = '${email}')
       , a as (delete from private.mfa_backup_codes where user_id in (select id from u))
       , b as (delete from private.code_tries where subject in (select id::text from u))
       , c as (delete from public.rate_limit_counters where subject in (select id::text from u))
       delete from auth.mfa_factors where user_id in (select id from u)`);
}

async function phone(browser: Browser, scheme: (typeof SCHEMES)[number]) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  return { ctx, page: await ctx.newPage() };
}

async function shot(page: Page, name: string, scheme: (typeof SCHEMES)[number], full = false) {
  mkdirSync(shotDir, { recursive: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${shotDir}/${name}-${scheme === 'light' ? 'day' : 'night'}.png`, fullPage: full });
}

test('shots › authenticator app (feature 1)', async ({ browser }) => {
  test.setTimeout(600_000);
  const PARENT = 'demo.parent33@demohigh.example';
  for (const scheme of SCHEMES) {
    resetAccount(PARENT);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await page.goto('/settings/security');
    const card = page.locator('[data-authenticator="off"]');
    await card.scrollIntoViewIfNeeded();
    await shot(page, 'mfa-settings-off', scheme);
    await page.getByRole('button', { name: 'Set up authenticator app' }).click();
    await page.locator('img[data-mfa-qr]').scrollIntoViewIfNeeded();
    await shot(page, 'mfa-setup-qr', scheme);
    await page.getByRole('button', { name: "Can't scan? Type a key instead" }).click();
    const secret = (await page.getByLabel('Set-up key').innerText()).replace(/\s/g, '');
    await page.getByLabel(/6-digit code/i).fill(totp(secret));
    await page.getByRole('button', { name: 'Finish set-up' }).click();
    await expect(page.getByRole('heading', { name: 'Save your backup codes' })).toBeVisible({ timeout: 15_000 });
    await shot(page, 'mfa-backup-codes', scheme, true);
    await page.getByRole('button', { name: 'I have saved them' }).click();
    await getThrough(page);
    await page.goto('/settings/security');
    await page.locator('[data-authenticator="on"]').scrollIntoViewIfNeeded();
    await shot(page, 'mfa-settings-on', scheme);
    await page.getByRole('button', { name: 'Remove authenticator' }).click();
    await expect(page.getByRole('dialog', { name: 'Remove authenticator?' })).toBeVisible();
    await shot(page, 'mfa-remove-dialog', scheme);
    await ctx.close();
    // A new phone: the code screen, with the backup code instead.
    const other = await phone(browser, scheme);
    await signInWithEmail(other.page, PARENT);
    await expect(other.page.getByLabel(/6-digit code/i)).toBeVisible({ timeout: 15_000 });
    await shot(other.page, 'mfa-code-new-device', scheme);
    await other.page.getByRole('button', { name: 'Use a backup code instead' }).click();
    await other.page.getByLabel('Backup code').fill('abcd-efgh-jkmn');
    await shot(other.page, 'mfa-backup-code-entry', scheme);
    await other.ctx.close();
    resetAccount(PARENT);
  }
  // Staff: the authenticator stays on.
  const { ctx, page } = await phone(browser, 'light');
  await signInWithEmail(page, 'demo.teacher4@demohigh.example');
  await getThrough(page);
  await page.goto('/settings/security');
  await page.locator('[data-authenticator="on"]').scrollIntoViewIfNeeded();
  await shot(page, 'mfa-settings-staff', 'light');
  await ctx.close();
});
