// Security v3 (owner, 15 December 2026, "five security features", as
// changed by "stay signed in"): the authenticator app with backup codes,
// and the password reset by emailed link.
// Server checks: supabase/tests/database/22_security_v3.test.sql and
// scripts/api-security-v3-test.mjs. Fake demo accounts only; each test
// puts its account back as it found it.
import { execFileSync } from 'node:child_process';
import { devices, expect, test, type Page } from '@playwright/test';
import { chooseRole, getThrough, PASSWORD, signInWithEmail, totp } from './helpers';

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

// ===================================================================== reset
const MAIL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

/** The newest email to this address in the local mail catcher (Mailpit), then removed. */
async function newestMail(email: string, tries = 30): Promise<{ subject: string; text: string } | null> {
  for (let i = 0; i < tries; i++) {
    const s = (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`).then((r) => r.json())) as { messages?: { ID: string }[] };
    const m = s.messages?.[0];
    if (m) {
      const full = (await fetch(`${MAIL}/api/v1/message/${m.ID}`).then((r) => r.json())) as { Subject: string; Text: string };
      await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ IDs: [m.ID] }) });
      return { subject: full.Subject, text: full.Text };
    }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  return null;
}
async function clearMail(email: string) {
  while (await newestMail(email, 1));
}
/** Back to the demo password, with no reset sign-ins left over. */
function restorePassword(email: string) {
  sql(`update auth.users set encrypted_password = extensions.crypt('${PASSWORD}', extensions.gen_salt('bf', 10)), recovery_token = '', recovery_sent_at = null
        where email = '${email}'`);
}

async function askForReset(page: Page, email: string): Promise<number> {
  await page.goto('/sign-in');
  await chooseRole(page, 'Parent');
  if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  const started = Date.now();
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.locator('[data-reset-sent]')).toBeVisible({ timeout: 15_000 });
  return Date.now() - started;
}

test.describe.serial('reset', () => {
  const PARENT = 'demo.parent34@demohigh.example';
  const NEW_PASSWORD = 'Fake-new-reset-pass-2027';
  test.beforeAll(async () => { restorePassword(PARENT); await clearMail(PARENT); });
  test.afterAll(() => restorePassword(PARENT));

  test('link resets password', async ({ page, browser }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    // Signed in on another phone first: the reset ends that sign-in.
    const other = await browser.newContext({ ...test.info().project.use });
    const otherPage = await other.newPage();
    await signInWithEmail(otherPage, PARENT);
    await getThrough(otherPage);

    await askForReset(page, PARENT);
    await expect(page.getByText("If that email is registered, we've sent a reset link.")).toBeVisible();
    const mail = await newestMail(PARENT);
    expect(mail?.subject).toBe('Reset your ScholarHelm JA password');
    const link = mail?.text.match(/https?:\/\/\S+\/reset-password\?token_hash=[0-9a-f]+&type=recovery/)?.[0];
    expect(link, `the email carries the reset link: ${JSON.stringify(mail)}`).toBeTruthy();
    const url = new URL(link!);
    await page.goto(`${url.pathname}${url.search}`);
    await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByLabel('New password', { exact: true })).toBeVisible({ timeout: 15_000 });
    expect(page.url()).not.toContain('token_hash'); // the link is taken out of the address bar
    // The app's password rules apply (15 characters or more).
    await page.getByLabel('New password', { exact: true }).fill('Fourteen-chars');
    await page.getByLabel('Type it again').fill('Fourteen-chars');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByText(/at least 15 characters/i).first()).toBeVisible();
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Type it again').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.locator('[data-reset-done]')).toBeVisible({ timeout: 15_000 });
    // Every other sign-in has ended on the server.
    expect(sql(`select count(*) from auth.sessions s join auth.users u on u.id = s.user_id where u.email = '${PARENT}'`)).toBe('1');
    await page.getByRole('button', { name: 'Continue' }).click();
    await getThrough(page);
    // The link works once.
    await page.goto(`${url.pathname}${url.search}`);
    await expect(page.locator('[data-reset-bad]')).toBeVisible({ timeout: 15_000 });
    await other.close();
    // The new password works.
    await page.context().clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
    await page.getByLabel('Email', { exact: true }).fill(PARENT);
    await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await getThrough(page);
    expect(errors.filter((e) => /Content Security Policy|Trusted Type|Refused/i.test(e))).toEqual([]);
  });

  test('same answer for unknown email', async ({ page }) => {
    test.setTimeout(90_000);
    const unknown = `nobody-${Date.now()}@demohigh.example`;
    const known = await askForReset(page, PARENT);
    const knownText = await page.locator('[data-reset-sent]').innerText();
    expect(await newestMail(PARENT)).not.toBeNull();
    const notKnown = await askForReset(page, unknown);
    const unknownText = await page.locator('[data-reset-sent]').innerText();
    expect(unknownText).toBe(knownText);
    expect(unknownText).toContain("If that email is registered, we've sent a reset link.");
    // Both answers wait the same minimum time, so the time taken does not tell either.
    expect(known).toBeGreaterThanOrEqual(1500);
    expect(notKnown).toBeGreaterThanOrEqual(1500);
    // Asking again straight away (Supabase Auth's 60-second limit for a known
    // email) still gives the same answer.
    await askForReset(page, PARENT);
    expect(await page.locator('[data-reset-sent]').innerText()).toBe(knownText);
    expect(await newestMail(unknown, 4)).toBeNull();
  });
});

// =================================================================== lockout
test.describe.serial('lockout', () => {
  const PARENT = 'demo.parent38@demohigh.example';
  const subject = `extensions.digest(lower('${PARENT}'), 'sha256')`;
  const clearLock = () => sql(`delete from private.sign_in_failures where subject = ${subject}; delete from private.account_locks where subject = ${subject}`);
  test.beforeAll(clearLock);
  test.afterAll(clearLock);

  test('locked message shows try-again time', async ({ page }) => {
    test.setTimeout(120_000);
    // Four wrong passwords already, from somewhere else in the last 15 minutes.
    sql(`insert into private.sign_in_failures (subject, user_id)
         select ${subject}, (select id from auth.users where email = '${PARENT}') from generate_series(1, 4)`);
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
    await page.getByLabel('Email', { exact: true }).fill(PARENT);
    await page.getByLabel('Password', { exact: true }).fill('Not-the-right-password-2027');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    // The fifth: locked, with the time to try again (Jamaica time, 15 minutes on).
    await expect(page.getByText('Account locked for 15 minutes')).toBeVisible({ timeout: 15_000 });
    const until = sql(`select to_char(locked_until at time zone 'America/Jamaica', 'FMHH12:MI ') || lower(to_char(locked_until at time zone 'America/Jamaica', 'AM'))
                         from private.account_locks where subject = ${subject}`);
    await expect(page.locator('[data-locked]')).toHaveText(`Too many wrong passwords. For your safety, this account is locked. Try again after ${until}.`);
    // Even the right password now waits for the lock.
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.locator('[data-locked]')).toContainText(until);
    await expect(page).toHaveURL(/sign-in/);
  });

  test('admin sees and unlocks own school only', async ({ page }) => {
    test.setTimeout(120_000);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people');
    const card = page.locator('[data-locked-accounts]');
    await expect(card).toBeVisible({ timeout: 15_000 });
    const name = sql(`select first_name || ' ' || last_name from public.profiles where email = '${PARENT}'`);
    await card.getByRole('button', { name: `Unlock ${name}` }).click();
    await expect(card.getByText(`${name} can sign in again.`)).toBeVisible();
    expect(sql(`select count(*) from private.account_locks where subject = ${subject} and unlocked_at is null`)).toBe('0');
    // And the parent signs in again with the right password.
    await page.context().clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await signInWithEmail(page, PARENT);
    await getThrough(page);
  });
});
