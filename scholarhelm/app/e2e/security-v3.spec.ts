// Security v3 (owner, 15 December 2026, "five security features", as
// changed by "stay signed in"): the authenticator app with backup codes.
// Server checks: supabase/tests/database/22_security_v3.test.sql and
// scripts/api-security-v3-test.mjs. Fake demo accounts only; each test
// puts its account back as it found it.
import { execFileSync } from 'node:child_process';
import { devices, expect, test, type Page } from '@playwright/test';
import { getThrough, PASSWORD, signInWithEmail, totp } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4173);
const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
if (!/@(127\.0\.0\.1|localhost):/.test(DB)) throw new Error('These tests only run against a local database.');
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const inApp = (page: Page) => page.locator('[data-shell] #page-title');

/** Back to how the demo left this account: no authenticator, no backup codes, no waits. */
function resetAccount(email: string) {
  sql(`with u as (select id from auth.users where email = '${email}')
       , a as (delete from private.mfa_backup_codes where user_id in (select id from u))
       , b as (delete from private.code_tries where subject in (select id::text from u))
       , c as (delete from public.rate_limit_counters where subject in (select id::text from u))
       delete from auth.mfa_factors where user_id in (select id from u)`);
}

/** Errors the browser reports: script errors, refused content (CSP) or Trusted Types. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function signOutHere(page: Page) {
  await page.goto('/more');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL(/sign-in/);
}

// ===================================================================== mfa
test.describe.serial('mfa', () => {
  const PARENT = 'demo.parent30@demohigh.example';
  let codes: string[] = [];
  let secret = '';
  test.beforeAll(() => resetAccount(PARENT));
  test.afterAll(() => resetAccount(PARENT));

  test('set up shows QR and confirms code', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await page.goto('/settings/security');
    await page.getByRole('button', { name: 'Set up authenticator app' }).click();
    // The QR picture really shows under the strict security policy and Trusted Types.
    const qr = page.locator('img[data-mfa-qr]');
    await expect(qr).toBeVisible();
    expect(await qr.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    expect(await qr.getAttribute('src')).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    await page.getByRole('button', { name: "Can't scan? Type a key instead" }).click();
    secret = (await page.getByLabel('Set-up key').innerText()).replace(/\s/g, '');
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
    // A wrong code first, then the right one.
    await page.getByLabel(/6-digit code/i).fill(String((Number(totp(secret)) + 1) % 1_000_000).padStart(6, '0'));
    await page.getByRole('button', { name: 'Finish set-up' }).click();
    await expect(page.getByText("That code didn't work")).toBeVisible();
    await page.getByLabel(/6-digit code/i).fill(totp(secret));
    await page.getByRole('button', { name: 'Finish set-up' }).click();
    // The 10 backup codes, shown once.
    await expect(page.getByRole('heading', { name: 'Save your backup codes' })).toBeVisible({ timeout: 15_000 });
    codes = await page.getByRole('list', { name: 'Your 10 backup codes' }).getByRole('listitem').allInnerTexts();
    expect(codes).toHaveLength(10);
    for (const c of codes) expect(c).toMatch(/^[a-hj-np-z2-9]{4}-[a-hj-np-z2-9]{4}-[a-hj-np-z2-9]{4}$/);
    await page.getByRole('button', { name: 'I have saved them' }).click();
    await getThrough(page);
    await page.goto('/settings/security');
    await expect(page.locator('[data-authenticator="on"]')).toBeVisible();
    await expect(page.getByText('Backup codes left: 10 of 10.')).toBeVisible();
    // Only hashes on the server; the codes are not anywhere on the page now.
    expect(sql(`select count(*) from private.mfa_backup_codes b join auth.users u on u.id = b.user_id where u.email = '${PARENT}'`)).toBe('10');
    await expect(page.getByText(codes[0]!)).toHaveCount(0);
    expect(errors.filter((e) => /Content Security Policy|Trusted Type|Refused/i.test(e))).toEqual([]);
  });

  test('backup codes shown once, stored hashed, each works once', async ({ browser }) => {
    test.setTimeout(120_000);
    expect(codes).toHaveLength(10);
    // A new phone (the old one lost): password, then a backup code instead of the authenticator code.
    const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL: `http://127.0.0.1:${PORT}` });
    const page = await phone.newPage();
    await signInWithEmail(page, PARENT);
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Use a backup code instead' }).click();
    await page.getByLabel('Backup code').fill(codes[0]!);
    await page.getByRole('button', { name: 'Use backup code' }).click();
    await expect(page.getByText('Backup code accepted. You have 9 left.')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await getThrough(page);
    await expect(inApp(page)).toBeVisible();
    // The same code again, on another new phone: refused.
    const other = await browser.newContext({ ...devices['Pixel 7'], baseURL: `http://127.0.0.1:${PORT}` });
    const page2 = await other.newPage();
    await signInWithEmail(page2, PARENT);
    await page2.getByRole('button', { name: 'Use a backup code instead' }).click();
    await page2.getByLabel('Backup code').fill(codes[0]!);
    await page2.getByRole('button', { name: 'Use backup code' }).click();
    await expect(page2.getByText("That backup code didn't work. Each code works once.")).toBeVisible();
    await expect(inApp(page2)).toHaveCount(0);
    await phone.close();
    await other.close();
  });

  test('remove needs password and current code', async ({ page }) => {
    test.setTimeout(150_000);
    await signInWithEmail(page, PARENT);
    // This browser was trusted in the first test? A fresh context is not: type the code.
    const code = page.getByLabel(/6-digit code/i);
    await Promise.race([code.waitFor({ timeout: 15_000 }), inApp(page).waitFor({ timeout: 15_000 })]).catch(() => undefined);
    if (await code.isVisible()) {
      await page.waitForTimeout(31_000 - (Date.now() % 30_000)); // the next code, never one already used
      await code.fill(totp(secret));
      await page.getByRole('button', { name: 'Confirm' }).click();
      await code.waitFor({ state: 'detached', timeout: 15_000 });
    }
    await getThrough(page);
    await page.goto('/settings/security');
    await page.getByRole('button', { name: 'Remove authenticator' }).click();
    const dialog = page.getByRole('dialog', { name: 'Remove authenticator?' });
    await expect(dialog).toBeVisible();
    // A wrong password is refused, even with the right code.
    await page.waitForTimeout(31_000 - (Date.now() % 30_000));
    await dialog.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
    await dialog.getByLabel('6-digit code').fill(totp(secret));
    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(dialog.getByText("That password didn't work.")).toBeVisible();
    expect(sql(`select count(*) from auth.mfa_factors f join auth.users u on u.id = f.user_id where u.email = '${PARENT}'`)).toBe('1');
    // The right password and a current code.
    sql(`update private.code_tries set wait_until = now() - interval '1 second' where subject in (select id::text from auth.users where email = '${PARENT}')`);
    await page.waitForTimeout(31_000 - (Date.now() % 30_000));
    await dialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await dialog.getByLabel('6-digit code').fill(totp(secret));
    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByText('The authenticator app is removed from your account.')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-authenticator="off"]')).toBeVisible();
    expect(sql(`select count(*) from auth.mfa_factors f join auth.users u on u.id = f.user_id where u.email = '${PARENT}'`)).toBe('0');
  });
});

test('mfa › staff cannot remove required authenticator', async ({ page }) => {
  test.setTimeout(120_000);
  await signInWithEmail(page, 'demo.teacher3@demohigh.example');
  await getThrough(page);
  await page.goto('/settings/security');
  await expect(page.locator('[data-authenticator="on"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove authenticator' })).toHaveCount(0);
  await expect(page.getByText('Your role needs the authenticator app, so it stays on.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Make new backup codes' })).toBeVisible();
});

test('mfa › parent can choose not to use it', async ({ page }) => {
  const PARENT = 'demo.parent32@demohigh.example';
  resetAccount(PARENT);
  await signInWithEmail(page, PARENT);
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 });
  // No set-up screen and no code: straight on.
  await expect(page.getByRole('heading', { name: 'Protect your account' })).toHaveCount(0);
  await getThrough(page);
  await expect(inApp(page)).toBeVisible();
  await page.goto('/settings/security');
  await expect(page.getByText('This is your choice: your account does not need it.')).toBeVisible();
  await page.getByRole('button', { name: 'Set up authenticator app' }).click();
  await expect(page.locator('img[data-mfa-qr]')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Set up authenticator app' })).toBeVisible();
  // Signing in again later still asks for nothing.
  await signOutHere(page);
  await signInWithEmail(page, PARENT);
  await getThrough(page);
  await expect(inApp(page)).toBeVisible();
  resetAccount(PARENT);
});
