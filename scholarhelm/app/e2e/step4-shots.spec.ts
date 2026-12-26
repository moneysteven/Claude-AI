// Pictures of the step 4 and 4b screens for docs/design/step4/: 390 px
// wide, device scale 2, Day and Night. Runs only with STEP4_SHOTS=1
// (otherwise skipped). Fake demo accounts only; the accounts and pupils
// the invite and import pictures make are taken away at the end.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { chooseRole, getThrough, signInAsStudent, signInWithEmail } from './helpers';
import { sql } from './step4-shared';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/step4`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];

test.skip(process.env.STEP4_SHOTS !== '1', 'pictures only when STEP4_SHOTS=1');
test.describe.configure({ mode: 'serial' });

function removeShotAccounts() {
  const ids = sql(`select id from auth.users where email like '%shots%@demo.example' or email like 'shots-%@dhs.students.scholarhelm.invalid'`).split('\n').filter(Boolean);
  for (const id of ids) {
    sql(`delete from public.guardian_links where guardian_user_id = '${id}'`);
    sql(`update public.students set user_id = null where user_id = '${id}'`);
    sql(`delete from public.memberships where user_id = '${id}'`);
    sql(`delete from private.account_setups where user_id = '${id}'`);
    sql(`delete from public.profiles where id = '${id}'`);
    sql(`delete from auth.users where id = '${id}'`);
  }
  sql(`delete from public.students where student_number like 'SHOTS-%' and user_id is null`);
  sql(`delete from private.code_tries where kind = 'setup'`);
}
test.beforeAll(removeShotAccounts);
test.afterAll(removeShotAccounts);

async function phone(browser: Browser, scheme: Scheme) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  return { ctx, page: await ctx.newPage() };
}

async function shot(page: Page, name: string, scheme: Scheme) {
  mkdirSync(shotDir, { recursive: true });
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${name}: no sideways scroll`).toBe(true);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${shotDir}/${name}-${scheme === 'light' ? 'day' : 'night'}.png` });
}

for (const scheme of SCHEMES) {
  test(`shots › signed out (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await page.goto('/set-up');
    await expect(page.getByRole('heading', { name: 'Set up your account' })).toBeVisible();
    await shot(page, 'set-up', scheme);
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.getByRole('button', { name: 'Find your school' }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your school' });
    await expect(dialog.getByRole('heading', { name: 'Choose your parish' })).toBeVisible();
    await shot(page, 'picker-parish', scheme);
    await dialog.getByRole('button', { name: /^St Andrew/ }).click();
    await dialog.getByRole('button', { name: 'High school' }).click();
    await expect(dialog.getByRole('heading', { name: 'High schools in St Andrew' })).toBeVisible();
    await shot(page, 'picker-school', scheme);
    await ctx.close();
  });

  test(`shots › school admin (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people/invite');
    await expect(page.getByRole('heading', { name: 'Invite a parent' })).toBeVisible();
    await page.getByLabel('Child').fill('DHS-0003');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('button', { name: /Mockley, Tyrese/ }).click();
    await page.getByLabel('First name').fill('Nadine');
    await page.getByLabel('Last name').fill('Mockley');
    await page.getByLabel('Email address').fill(`parent.shots.${scheme}@demo.example`);
    await page.getByLabel('Relationship').selectOption('mother');
    await shot(page, 'invite-form', scheme);
    await page.getByRole('button', { name: 'Make set-up code' }).click();
    await expect(page.locator('[data-setup-code]')).toBeVisible({ timeout: 20_000 });
    await page.locator('[data-setup-code]').scrollIntoViewIfNeeded();
    await shot(page, 'invite-code', scheme);

    await page.goto('/people/import');
    const tag = scheme === 'light' ? 'D' : 'N';
    const csv = [
      'Kind,First name,Last name,Email,Phone,Student number,Class,Children,Relationship',
      `student,Ackee,Shotpupil,,,SHOTS-${tag}1,7A,,`,
      `student,Bammy,Shotpupil,,,SHOTS-${tag}2,7A,,`,
    ].join('\n');
    await page.getByLabel('Or paste the cells here').fill(csv);
    await page.getByRole('button', { name: 'Read the list' }).click();
    await expect(page.getByRole('heading', { name: '2 people to add' })).toBeVisible();
    await page.getByRole('heading', { name: '2 people to add' }).scrollIntoViewIfNeeded();
    await shot(page, 'import-preview', scheme);
    await page.getByRole('button', { name: 'Make accounts and codes' }).click();
    await expect(page.locator('[data-slip]')).toHaveCount(2, { timeout: 30_000 });
    await page.locator('[data-slip]').first().scrollIntoViewIfNeeded();
    await shot(page, 'import-slips', scheme);

    await page.goto('/calendar');
    await expect(page.getByRole('heading', { name: 'School calendar' })).toBeVisible();
    await shot(page, 'calendar-admin', scheme);
    await ctx.close();
    // The pupils just made would show in the teacher's lists: take them away now.
    removeShotAccounts();
  });

  test(`shots › teacher (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/merits');
    await page.getByRole('button', { name: /^Undo, take back the merit points given to / }).first().click();
    await expect(page.getByRole('dialog', { name: 'Are you sure?' })).toBeVisible();
    await shot(page, 'undo-merit-dialog', scheme);
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

    await page.goto('/sba');
    await page.getByRole('link', { name: /7A · Mathematics/ }).click();
    await page.getByRole('button', { name: 'Add a stage' }).click();
    await page.getByLabel('Stage name').fill('Final check');
    await page.getByLabel('Stage name').scrollIntoViewIfNeeded();
    await shot(page, 'sba-add-stage', scheme);

    await page.goto('/slips');
    await page.getByRole('button', { name: /Trip to Hope Gardens \(DEMO\) · 7A/ }).click();
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
    await shot(page, 'slips-teacher-status', scheme);

    await page.goto('/meetings');
    await shot(page, 'meetings-teacher', scheme);

    await page.goto('/progress');
    await shot(page, 'progress-send', scheme);

    await page.goto('/search');
    await page.getByLabel('Name, student number or class').fill('Kemar');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.getByText(/Kemar/).first()).toBeVisible();
    await shot(page, 'search', scheme);

    await page.goto('/classes');
    await page.getByRole('link', { name: /7A.*Mathematics|Mathematics.*7A/ }).first().click();
    const item = page.locator('li').filter({ hasText: 'Fractions practice sheet' }).first();
    await item.getByRole('button', { name: 'Who handed in' }).click();
    await item.scrollIntoViewIfNeeded();
    await shot(page, 'handin-teacher', scheme);
    await ctx.close();
  });

  test(`shots › parent (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    const life = page.getByRole('link', { name: /School calendar/ });
    await life.scrollIntoViewIfNeeded();
    await shot(page, 'more-school-life', scheme);

    await page.goto('/calendar');
    await page.locator('[data-day="2026-12-17"]').click();
    await expect(page.locator('[data-day-panel]')).toBeVisible();
    await shot(page, 'calendar-day-open', scheme);

    await page.goto('/slips');
    await shot(page, 'slips-parent', scheme);
    await page.goto('/meetings');
    await shot(page, 'meetings-parent', scheme);
    await page.goto('/summary');
    await shot(page, 'weekly-summary', scheme);
    await page.goto('/report');
    await page.getByLabel('Child').selectOption({ label: 'Kemar Demofamily' }).catch(() => undefined);
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    await shot(page, 'report-card', scheme);
    await ctx.close();
  });

  test(`shots › student (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/homework');
    const add = page.getByRole('button', { name: /^Add your work: a photo or PDF for / }).first();
    await add.scrollIntoViewIfNeeded();
    await shot(page, 'handin-student', scheme);
    await ctx.close();
  });
}
