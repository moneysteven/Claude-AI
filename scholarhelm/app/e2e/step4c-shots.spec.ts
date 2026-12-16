// Pictures of the step 4c screens for docs/design/step4c/: 390 px wide,
// device scale 2, Day and Night. Runs only with STEP4C_SHOTS=1 (otherwise
// skipped). Fake demo accounts only; the accounts and pupils the import
// and invite pictures make are taken away at the end, and the demo slip
// answer is cleared before each picture of signing.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';
import { sql } from './step4-shared';
import { makeXlsx } from '../src/test/xlsxFixture';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/step4c`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

test.skip(process.env.STEP4C_SHOTS !== '1', 'pictures only when STEP4C_SHOTS=1');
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
}
const clearDemoSlipAnswer = () => sql(`delete from public.permission_slip_replies r using public.permission_slips s
  where s.id = r.slip_id and s.title = 'Trip to Hope Gardens (DEMO)'`);
test.beforeAll(removeShotAccounts);
test.afterAll(removeShotAccounts);

async function phone(browser: Browser, scheme: Scheme) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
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
  test(`shots › parent signs a slip and downloads the report (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    clearDemoSlipAnswer();
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/slips');
    const card = page.getByRole('region', { name: /Trip to Hope Gardens \(DEMO\) · Kemar/ });
    await card.getByRole('button', { name: /^Yes, .* may go$/ }).click();
    const section = card.locator('[data-sign-section]');
    const pad = section.locator('[data-signature-pad]');
    await pad.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500);
    const box = (await pad.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const pt = (i: number) => ({ x: box.x + box.width * (0.1 + i * 0.06), y: box.y + box.height * (0.55 + 0.25 * Math.sin(i / 1.6)) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(0)] });
    for (let i = 1; i <= 13; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(i)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await section.getByLabel('Your full name').fill('Andrea Demofamily');
    await section.getByLabel(/I am the parent or guardian of/).check();
    await section.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, 'slip-sign-section', scheme);
    await section.getByRole('button', { name: 'Sign and send' }).click();
    await expect(card.locator('[data-answer="yes"]')).toBeVisible();
    await card.locator('[data-answer="yes"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'slip-signed-parent', scheme);

    await page.goto('/report');
    await page.getByLabel('Child').selectOption({ label: 'Kemar Demofamily' }).catch(() => undefined);
    await expect(page.locator('[data-report]')).toContainText('Report for Christmas term');
    await page.getByRole('button', { name: 'Download PDF' }).click();
    await expect(page.locator('[data-downloaded]')).toBeVisible();
    await page.locator('[data-downloaded]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'report-download', scheme);
    await ctx.close();
  });

  test(`shots › teacher sees the signatures (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/slips');
    await page.getByRole('button', { name: /Trip to Hope Gardens \(DEMO\) · 7A/ }).click();
    const row = page.locator('[data-signed-row]').first();
    await expect(row.getByRole('img', { name: /^Signature of / })).toBeVisible();
    await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'slip-teacher-signatures', scheme);
    await ctx.close();
  });

  test(`shots › green calendar dots (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/calendar');
    await expect(page.locator('[data-day="2026-12-25"] [data-dot]')).toBeVisible();
    await shot(page, 'calendar-green-dots', scheme);
    await ctx.close();
  });

  test(`shots › school admin: Excel, one file, sharing codes (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await phone(browser, scheme);
    const tag = scheme === 'light' ? 'D' : 'N';
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people/import');
    const head = ['Kind', 'First name', 'Last name', 'Student number', 'Class'];
    const file = makeXlsx([head, ['student', 'Ackee', 'Shotpupil', `SHOTS-${tag}1`, '7A'], ['student', 'Bammy', 'Shotpupil', `SHOTS-${tag}2`, '8A']]);
    await page.getByLabel('Choose an Excel or CSV file').setInputFiles({ name: 'people.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.from(file) });
    await expect(page.getByRole('heading', { name: '2 people to add' })).toBeVisible();
    await page.locator('[data-from-xlsx]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, 'import-xlsx-preview', scheme);

    await page.goto('/people/import');
    const csv = [
      'Kind,First name,Last name,Email,Student number,Class,Children,Relationship',
      `parent,Opal,Shotparent,opal.shots.${tag}@demo.example,,,SHOTS-${tag}5,mother`,
      `student,Omar,Shotparent,,SHOTS-${tag}5,7A,,`,
    ].join('\n');
    await page.getByLabel('Or paste the cells here').fill(csv);
    await page.getByRole('button', { name: 'Read the list' }).click();
    await expect(page.getByRole('heading', { name: '2 people to add' })).toBeVisible();
    await page.getByRole('heading', { name: '2 people to add' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, 'import-one-file-preview', scheme);
    await page.getByRole('button', { name: 'Make accounts and codes' }).click();
    await expect(page.locator('[data-slip]')).toHaveCount(2, { timeout: 30_000 });
    await page.locator('[data-slip]').last().evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'import-one-file-slips-share', scheme);

    await page.goto('/people/invite');
    await page.getByLabel('Child').fill('DHS-0003');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('button', { name: /Mockley, Tyrese/ }).click();
    await page.getByLabel('First name').fill('Nadine');
    await page.getByLabel('Last name').fill('Mockley');
    await page.getByLabel('Email address').fill(`nadine.shots.${tag}@demo.example`);
    await page.getByLabel(/Mobile number/).fill('+1 658 555 0142');
    await page.getByLabel('Relationship').selectOption('mother');
    await page.getByRole('button', { name: 'Make set-up code' }).click();
    await expect(page.locator('[data-setup-code]')).toBeVisible({ timeout: 20_000 });
    await page.locator('[data-share-code]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'setup-code-share', scheme);
    await ctx.close();
    removeShotAccounts();
  });
}
