// Pictures of the security v3 screens for docs/design/security-v3/:
// 390 px wide, device scale 2, Day and Night. Runs only with
// SECURITY_SHOTS=1 (otherwise skipped). Fake demo accounts only; each
// account is put back as it was.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { chooseRole, getThrough, signInWithEmail, totp } from './helpers';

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

// ------------------------------------------------------------ feature 2
const MAIL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
async function resetMail(email: string): Promise<{ html: string; path: string }> {
  for (let i = 0; i < 30; i++) {
    const s = (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`).then((r) => r.json())) as { messages?: { ID: string }[] };
    const m = s.messages?.[0];
    if (m) {
      const full = (await fetch(`${MAIL}/api/v1/message/${m.ID}`).then((r) => r.json())) as { HTML: string; Text: string };
      await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ IDs: [m.ID] }) });
      const link = new URL(full.Text.match(/https?:\/\/\S+\/reset-password\?token_hash=[0-9a-f]+&type=recovery/)![0]);
      return { html: full.HTML, path: `${link.pathname}${link.search}` };
    }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  throw new Error('no reset email');
}
async function askReset(page: Page, email: string) {
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill(email);
}
function restorePassword(email: string) {
  sql(`update auth.users set encrypted_password = extensions.crypt('Demo-only-2027-JA', extensions.gen_salt('bf', 10)) where email = '${email}'`);
}

test('shots › password reset by link (feature 2)', async ({ browser }) => {
  test.setTimeout(600_000);
  const PARENT = 'demo.parent35@demohigh.example';
  const TEACHER = 'demo.teacher5@demohigh.example';
  for (const scheme of SCHEMES) {
    const { ctx, page } = await phone(browser, scheme);
    await askReset(page, PARENT);
    await shot(page, 'reset-forgot', scheme);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.locator('[data-reset-sent]')).toBeVisible({ timeout: 15_000 });
    await shot(page, 'reset-sent', scheme);
    const mail = await resetMail(PARENT);
    if (scheme === 'light') {
      // The email itself (its own colours; the logo comes from the app).
      const mailPage = await ctx.newPage();
      await mailPage.setContent(mail.html.replaceAll('http://localhost:5173', `http://127.0.0.1:${PORT}`), { waitUntil: 'load' });
      await mailPage.screenshot({ path: `${shotDir}/reset-email.png`, fullPage: true });
      await mailPage.close();
    }
    await page.goto(mail.path);
    await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('New password', { exact: true }).fill('Fake-shot-reset-pass-2027');
    await page.getByLabel('Type it again').fill('Fake-shot-reset-pass-2027');
    await shot(page, 'reset-new-password', scheme);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.locator('[data-reset-done]')).toBeVisible({ timeout: 15_000 });
    await shot(page, 'reset-done', scheme);
    restorePassword(PARENT);
    await page.goto(mail.path);
    await expect(page.locator('[data-reset-bad]')).toBeVisible({ timeout: 15_000 });
    await shot(page, 'reset-link-used', scheme);
    await ctx.close();

    // Someone with an authenticator: its code comes first.
    const t = await phone(browser, scheme);
    await askReset(t.page, TEACHER);
    await t.page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(t.page.locator('[data-reset-sent]')).toBeVisible({ timeout: 15_000 });
    const tm = await resetMail(TEACHER);
    await t.page.goto(tm.path);
    await expect(t.page.getByLabel(/6-digit code/i)).toBeVisible({ timeout: 15_000 });
    await shot(t.page, 'reset-code-first', scheme);
    await t.ctx.close();
  }
});

// ------------------------------------------------------------ feature 4
test('shots › account lockout (feature 4)', async ({ browser }) => {
  test.setTimeout(600_000);
  const PARENT = 'demo.parent39@demohigh.example';
  const subject = `extensions.digest(lower('${PARENT}'), 'sha256')`;
  const clearLock = () => sql(`delete from private.sign_in_failures where subject = ${subject}; delete from private.account_locks where subject = ${subject}`);
  for (const scheme of SCHEMES) {
    clearLock();
    sql(`insert into private.sign_in_failures (subject, user_id)
         select ${subject}, (select id from auth.users where email = '${PARENT}') from generate_series(1, 4)`);
    const { ctx, page } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
    await page.getByLabel('Email', { exact: true }).fill(PARENT);
    await page.getByLabel('Password', { exact: true }).fill('Not-the-right-password-2027');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.locator('[data-locked]')).toBeVisible({ timeout: 15_000 });
    await page.locator('[data-locked]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'lockout-sign-in', scheme);
    await ctx.close();

    const admin = await phone(browser, scheme);
    await signInWithEmail(admin.page, 'demo.admin@demohigh.example');
    await getThrough(admin.page);
    await admin.page.goto('/people');
    await expect(admin.page.locator('[data-locked-accounts]')).toBeVisible({ timeout: 15_000 });
    await shot(admin.page, 'lockout-admin-card', scheme);
    await admin.ctx.close();
  }
  clearLock();
});
