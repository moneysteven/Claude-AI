// Checkpoint 7 (owner, Monday 28 December 2026): "Add a Delete my account flow in Settings (Apple
// requires it)" and "Add a hosted Privacy Policy page/route and link it in the app".
//   delete › a demo account goes through the whole sheet and gets "Demo account: nothing was deleted"
//   delete › a throwaway account (made here, never a seeded demo login): sheet, confirm it's you,
//            type DELETE, last confirm, signed out, and it cannot sign in again
//   policy › /privacy-policy works signed out, with the draft banner, linked from the sign-in screen,
//            Settings, Privacy and the sheet; the static file reads without JavaScript
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, hold, PASSWORD, signInWithEmail } from './helpers';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();

async function throughTheSheet(page: Page) {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Delete my account' }).first().click();
  const sheet = page.locator('dialog[open]');
  await expect(sheet.locator('[data-delete-step="about"]')).toBeVisible();
  await expect(sheet).toContainText('Deleted at once');
  await expect(sheet).toContainText('Kept by the school');
  await expect(sheet.getByRole('link', { name: 'Read the Privacy Policy' })).toHaveAttribute('href', '/privacy-policy');
  await sheet.getByRole('button', { name: 'Continue' }).click();
  // Confirm it's you: always asked here, even straight after signing in.
  await expect(sheet.locator('[data-delete-step="reauth"]')).toBeVisible();
  await sheet.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await sheet.getByRole('button', { name: /confirm/i }).click();
  await expect(sheet.locator('[data-delete-step="type"]')).toBeVisible();
  const next = sheet.getByRole('button', { name: 'Continue' });
  await sheet.getByLabel('Type DELETE to confirm').fill('delete');
  await expect(next).toBeDisabled();
  await sheet.getByLabel('Type DELETE to confirm').fill('DELETE');
  await next.click();
  await expect(sheet.locator('[data-delete-step="final"]')).toBeVisible();
  await hold(sheet.getByRole('button', { name: 'Yes, delete my account' })); // hold to confirm (master fix Checkpoint 3)
  return sheet;
}

test('delete › a demo account: the whole flow, then "Demo account: nothing was deleted"', async ({ page }) => {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  const sheet = await throughTheSheet(page);
  await expect(sheet.locator('[data-delete-step="demo"]')).toBeVisible();
  await expect(sheet).toContainText('Demo account: nothing was deleted');
  await sheet.getByRole('button', { name: 'Close' }).click();
  // Still signed in, and the demo login still works.
  await page.goto('/today');
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  expect(sql(`select count(*) from auth.users where email = 'demo.parent@demohigh.example'`)).toBe('1');
});

test('delete › a throwaway account is deleted, signed out, and cannot sign in again', async ({ page }) => {
  test.setTimeout(120_000);
  const email = `ck7.e2e.${randomBytes(4).toString('hex')}@throwaway.example`;
  const uid = sql('select gen_random_uuid()');
  const pupil = sql(`select st.id from public.students st join public.schools s on s.id = st.school_id
                      where s.is_demo and s.short_code = 'DHS' and st.deleted_at is null order by st.student_number limit 1`);
  const school = sql(`select school_id from public.students where id = '${pupil}'`);
  const marks = sql(`select count(*) from public.marks where student_id = '${pupil}'`);
  sql(`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                               created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
       values ('00000000-0000-0000-0000-000000000000', '${uid}', 'authenticated', 'authenticated', '${email}',
               extensions.crypt('${PASSWORD}', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
       insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
       values ('${uid}', '${uid}', jsonb_build_object('sub', '${uid}', 'email', '${email}', 'email_verified', true), 'email', now(), now());
       insert into public.profiles (id, first_name, last_name, email, is_demo) values ('${uid}', 'Throwaway', 'Parent', '${email}', false);
       insert into public.memberships (user_id, school_id, role) values ('${uid}', '${school}', 'parent');
       insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at)
       values ('${school}', '${pupil}', '${uid}', 'guardian', now());`);
  try {
    await signInWithEmail(page, email);
    await getThrough(page);
    const sheet = await throughTheSheet(page);
    await expect(sheet.locator('[data-delete-step="done"]')).toBeVisible();
    // Signed out, with a plain notice.
    await page.waitForURL(/\/sign-in/, { timeout: 15_000 });
    await expect(page.getByText('Your account was deleted. You have been signed out everywhere.')).toBeVisible();
    expect(sql(`select count(*) from auth.users where id = '${uid}'`)).toBe('0');
    expect(sql(`select count(*) from public.guardian_links where guardian_user_id = '${uid}' and deleted_at is null`)).toBe('0');
    expect(sql(`select count(*) from public.marks where student_id = '${pupil}'`)).toBe(marks);
    // Cannot sign in again.
    await signInWithEmail(page, email);
    await expect(page.getByText(/don't match/)).toBeVisible();
    expect(page.url()).toContain('/sign-in');
  } finally {
    sql(`delete from auth.users where id = '${uid}'`);
    sql(`delete from public.guardian_links where guardian_user_id = '${uid}'`);
    sql(`delete from public.memberships where user_id = '${uid}'`);
    sql(`delete from public.profiles where id = '${uid}'`);
    sql(`delete from private.account_deletions where user_id = '${uid}'`);
    sql(`delete from public.notifications where kind = 'account_deleted'`);
    sql(`delete from public.rate_limit_counters where bucket = 'account_delete'`);
  }
});

test('policy › the Privacy Policy works signed out and is linked from sign-in, Settings and Privacy', async ({ page, browser }) => {
  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page).toHaveURL(/\/privacy-policy$/);
  await expect(page.locator('#page-title')).toHaveText('Privacy Policy');
  await expect(page.getByText(/Draft: awaiting attorney review/)).toBeVisible();
  for (const h of ['Who runs ScholarHelm JA', 'Your rights', 'Deleting your account', 'Contact']) {
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
  }
  await expect(page.getByText(/Steven Scale Solutions, a sole trader/)).toBeVisible();
  // A fresh load of the address opens the app's page too (no file of the same name shadows it).
  await page.goto('/privacy-policy');
  await expect(page.locator('[data-privacy-policy]')).toBeVisible();
  await page.waitForFunction(() => document.documentElement.getAttribute('data-ready') === '/privacy-policy');

  // Signed in: Settings and Privacy link it.
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await page.goto('/settings');
  await expect(page.locator('[data-delete-account]').getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy-policy');
  await page.goto('/privacy');
  await expect(page.getByRole('link', { name: 'Read the Privacy Policy' })).toHaveAttribute('href', '/privacy-policy');

  // The static file for the store listings: readable with JavaScript switched off.
  const ctx = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
  const plain = await ctx.newPage();
  const res = await plain.goto('/legal/privacy-policy.html');
  expect(res?.status()).toBe(200);
  await expect(plain.locator('h1')).toHaveText('ScholarHelm JA Privacy Policy');
  await expect(plain.getByText(/Draft: awaiting attorney review/)).toBeVisible();
  await expect(plain.getByRole('heading', { name: 'Deleting your account' })).toBeVisible();
  expect(await plain.locator('script').count()).toBe(0);
  await ctx.close();
});
