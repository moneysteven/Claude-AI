// Owner, 27 December 2026: "everyone should have an option that says sign in
// with Gmail or email, as how every app would have different sign-in
// options. And please remove to sign up with student ID and all of that."
// Every role gets Google, Apple and email; no school code, student number
// or PIN sign-in is left; a student signs in with an email; an unknown
// Google account gets a plain message; the admin adds a student with an
// optional email. Server checks: supabase/tests/database/31_signin_email.test.sql,
// scripts/api-step4-test.mjs.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { chooseRole, DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';
import { sql } from './step4-shared';

const here = fileURLToPath(new URL('.', import.meta.url));
const env = Object.fromEntries(readFileSync(`${here}../.env.local`, 'utf8').split('\n')
  .map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter((m): m is RegExpMatchArray => m !== null).map((m) => [m[1], m[2]!.trim()]));
const API = (env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321').replace(/\/$/, '');
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';

const ROLES = ['Parent', 'Student', 'Teacher', 'School admin'] as const;

test.describe('sign in with Google, Apple or email, every role', () => {
  for (const role of ROLES) {
    test(`${role}: the same choices, and no student ID sign-in`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto('/sign-in');
      await chooseRole(page, role);
      await expect(page.getByRole('button', { name: 'Continue with Apple' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
      const email = page.getByRole('button', { name: 'Continue with Email' });
      if (await email.isVisible()) await email.click();
      await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
      await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Forgot your password?' })).toBeVisible();
      await expect(page.getByLabel('School code')).toHaveCount(0);
      await expect(page.getByLabel('Student number')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Find your school' })).toHaveCount(0);
      const text = (await page.locator('body').innerText()).toLowerCase();
      for (const word of ['school code', 'student number', 'student id', 'pin']) expect(text, `no "${word}" on the sign-in`).not.toMatch(new RegExp(`\\b${word}\\b`));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll').toBe(true);
      expect(errors).toEqual([]);
    });
  }

  test('a student signs in with their email and password', async ({ page }) => {
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  });

  test('the demo sheet fills in the student\'s email', async ({ page }) => {
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    await page.getByRole('button', { name: 'DEMO Student' }).click();
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(DEMO_STUDENT);
    await expect(page.getByText('Signing in as Student').first()).toBeVisible();
  });

  test('an unknown Google account gets a plain message, not an account', async ({ page }) => {
    // What Supabase Auth sends back when new sign-ups are off and the address is not on any account.
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.evaluate(() => sessionStorage.setItem('sh-oauth-provider', 'google'));
    await page.goto('/sign-in?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance');
    await expect(page.getByRole('alert').filter({ hasText: "This Google account isn't linked to a school account yet. Ask your school to add this email." })).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test('the old student-number sign-in no longer works', async ({ page }) => {
    // Straight to the sign-in function with the hidden address the app used to build.
    const r = await page.request.post(`${API}/functions/v1/sign-in`, {
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      data: { email: 'dhs-0001@dhs.students.scholarhelm.invalid', password: 'Demo-only-2027-JA' },
    });
    expect(r.status()).toBe(400);
    expect(await r.json()).toEqual({ error: 'invalid_input' });
  });

  test('set-up: everyone uses their email, students too', async ({ page }) => {
    await page.goto('/set-up');
    await expect(page.getByLabel('Your email address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Student' })).toHaveCount(0);
    await expect(page.getByLabel('School code')).toHaveCount(0);
  });
});

test.describe.serial('admin › add a student with an email, or none yet', () => {
  const n = Date.now() % 100000;
  test.afterAll(() => {
    const ids = sql(`select id from auth.users where email = 'nia.e2e${n}@demo.example'`).split('\n').filter(Boolean);
    for (const id of ids) {
      sql(`update public.students set user_id = null where user_id = '${id}'`);
      sql(`delete from public.memberships where user_id = '${id}'`);
      sql(`delete from private.account_setups where user_id = '${id}'`);
      sql(`delete from auth.users where id = '${id}'`);
    }
    sql(`delete from private.account_setups where student_number like 'E2E-${n}%'`);
    sql(`delete from public.students where student_number like 'E2E-${n}%' and user_id is null`);
  });

  test('no email yet: the school record, and People says "No sign-in email yet"', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people');
    await page.getByRole('link', { name: 'Add a student' }).click();
    await expect(page.getByLabel('Sign-in email (optional)')).toBeVisible();
    await page.getByLabel('First name').fill('Nia');
    await page.getByLabel('Last name').fill('Testpupil');
    await page.getByLabel('Student number').fill(`E2E-${n}1`);
    await page.getByLabel('Class').selectOption('7A');
    await page.getByRole('button', { name: 'Add student' }).click();
    await expect(page.locator('[data-no-email]')).toContainText('No sign-in email yet');
    expect(sql(`select count(*) from public.students where student_number = 'E2E-${n}1' and user_id is null`)).toBe('1');
    await page.goto('/people');
    await page.getByLabel('Find a student by name or number').fill(`E2E-${n}1`);
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.locator('[data-no-email]').first()).toContainText('No sign-in email yet');
    // "Add email": the same form, filled in, now with the email.
    await page.getByRole('button', { name: /a sign-in email for Testpupil, Nia/ }).click();
    await expect(page.getByLabel('Student number')).toHaveValue(`E2E-${n}1`);
    await page.getByLabel('Sign-in email (optional)').fill(`nia.e2e${n}@demo.example`);
    await page.getByRole('button', { name: 'Add student' }).click();
    await expect(page.locator('[data-setup-code]')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(`nia.e2e${n}@demo.example`)).toBeVisible();
    expect(sql(`select count(*) from public.students s join auth.users u on u.id = s.user_id where s.student_number = 'E2E-${n}1' and u.email = 'nia.e2e${n}@demo.example'`)).toBe('1');
  });
});
