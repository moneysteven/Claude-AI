// The owner's decisions of Friday 1 January 2027 in the preview file (docs/design/ScholarHelm-JA-demo.html,
// layer V52). No server needed.
//  1. The student's ID card shows the school-only ID code as a QR, never the parent code; corners 24 px.
//  2. The parent opens the child's ID card from the family sheet: no QR, no code; Report lost asks first,
//     then shows a receipt.
//  3. The admin's School setup: Uniform, Booklist and Exam topics (add, edit, remove, with the
//     "[Owner to fill in: ...]" placeholder) and Lost cards with Reissue ID code; the student's card then
//     shows card 2 with a new code.
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';

async function newCtx(browser: Browser, colorScheme: 'light' | 'dark' = 'light') {
  return browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme });
}
async function openIn(ctx: BrowserContext, role: Role) {
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(SCHOOL_DAY));
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  await page.goto(FILE);
  // A second role on the same phone: keep the preview's stored lists and reports (sc-v50-*, sc-v52-*), forget
  // who was signed in, so the school picker shows again.
  await page.evaluate(() => {
    const keep = Object.keys(localStorage).filter((k) => /^sc-v5[02]-/.test(k)).map((k) => [k, localStorage.getItem(k)!] as const);
    localStorage.clear(); sessionStorage.clear();
    for (const [k, v] of keep) localStorage.setItem(k, v);
  });
  await page.reload();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Not Now' }).click({ timeout: 1500 }).catch(() => undefined);
  return { page, errors };
}
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
const panel = (page: Page) => page.locator('#panel-body').last();

test.describe.configure({ timeout: 150_000 });

test('V52: student card with the school ID QR; parent card with no code and Report lost; School setup and Reissue', async ({ browser }) => {
  // One context, so the three roles share this phone's stored preview data (as one tester would).
  const ctx = await newCtx(browser);

  // 1. Student.
  const s = await openIn(ctx, 'student');
  await go(s.page, 'v22me');
  await expect(s.page.locator('[data-v50-me] [data-tool="v50id"]')).toContainText('Your school ID with its QR for check-in');
  await s.page.locator('[data-v50-me] [data-tool="v50id"]').click();
  const card = panel(s.page).locator('[data-id-card]');
  const code1 = (await card.locator('[data-id-code]').innerText()).trim();
  expect(code1).toMatch(/^ID-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  await expect(card.locator('[data-school-id-qr] svg')).toBeVisible();
  await expect(card.locator('[data-parent-qr]')).toHaveCount(0);
  await expect(panel(s.page)).not.toContainText(/SH-[0-9A-Z]{4}-/);
  await expect(card.locator('[data-id-version]')).toHaveText('Card 1');
  expect(await card.evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('24px');
  await expect(panel(s.page)).toContainText('It cannot link a parent.');
  const studentName = (await card.locator('[data-id-name]').innerText()).trim();
  expect(s.errors).toEqual([]);
  await s.page.close();

  // 2. Parent: the card from the family sheet, then Report lost.
  const p = await openIn(ctx, 'parent');
  await p.page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
  await p.page.locator('[data-sheet-row="idcard"]').click();
  const pc = panel(p.page).locator('[data-id-card]');
  await expect(pc.locator('[data-no-code]')).toContainText('No code is shown here');
  await expect(pc.locator('[data-school-id-qr], [data-parent-qr], [data-id-code], [data-id-number], svg.v31-qr')).toHaveCount(0);
  await expect(panel(p.page)).not.toContainText(/\b(ID|SH)-[0-9A-Z]{4}-/);
  expect(await pc.evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('24px');
  const kidName = (await pc.locator('[data-id-name]').innerText()).trim();
  const lost = panel(p.page).locator('[data-report-lost]');
  expect((await lost.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await lost.click();
  const confirm = panel(p.page).locator('[data-lost-confirm]');
  await expect(confirm).toContainText(/card lost\?/);
  await confirm.locator('#v52-lost-note').fill('At the bus stop <b>x</b>');
  await confirm.getByRole('button', { name: 'Report lost' }).click();
  await expect(panel(p.page).locator('[data-lost-receipt]')).toContainText(/The office was told on Wednesday 13 January 2027 at 10:15 am/);
  expect(p.errors).toEqual([]);
  await p.page.close();

  // 3. Admin: School setup.
  const a = await openIn(ctx, 'admin');
  await go(a.page, 'v22more');
  await a.page.locator('[data-v52-more] [data-tool="v52setup"]').click();
  const sp = panel(a.page);
  await expect(sp.locator('[data-school-setup="uniform"]')).toBeVisible();
  await expect(sp).toContainText("[Owner to fill in: the school's own uniform list]");
  await sp.getByRole('button', { name: 'Edit Black school shoes' }).click();
  await sp.locator('#v52-edit-form input[name="item"]').fill('Black school shoes, polished');
  await sp.locator('#v52-edit-form').getByRole('button', { name: 'Save' }).click();
  await expect(sp.locator('[data-admin-supply="Black school shoes, polished"]')).toBeVisible();
  await sp.locator('#v52-add-form input[name="item"]').fill('Sports socks <b>x</b>');
  await sp.locator('#v52-add-form').getByRole('button', { name: 'Add to the List' }).click();
  await expect(sp).toContainText('Sports socks <b>x</b>');
  await sp.getByRole('button', { name: 'Remove Sports socks <b>x</b>' }).click();
  await expect(sp).not.toContainText('Sports socks <b>x</b>');
  await sp.locator('[data-v52-sec="booklist"]').click();
  await expect(sp.locator('[data-school-setup="booklist"]')).toContainText('Atlas');
  await expect(sp).toContainText("[Owner to fill in: the school's booklist]");
  await sp.locator('[data-v52-sec="topics"]').click();
  await expect(sp).toContainText('[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]');
  await expect(sp.locator('[data-admin-topic="csec-mathematics-algebra"]')).toBeVisible();
  await sp.locator('#v52-topic-form input[name="subject"]').fill('Mathematics');
  await sp.locator('#v52-topic-form input[name="topic"]').fill('Matrices');
  await sp.locator('#v52-topic-form').getByRole('button', { name: 'Add topic' }).click();
  await sp.getByRole('button', { name: 'Edit Matrices' }).click();
  await sp.locator('#v52-topic-edit input[name="topic"]').fill('Matrices and vectors');
  await sp.locator('#v52-topic-edit').getByRole('button', { name: 'Save' }).click();
  await expect(sp.locator('[data-admin-topic]', { hasText: 'Matrices and vectors' })).toBeVisible();
  await sp.getByRole('button', { name: 'Remove Matrices and vectors' }).click();
  await expect(sp).not.toContainText('Matrices and vectors');
  await sp.locator('[data-v52-exam="PEP"]').click();
  await expect(sp.locator('[data-admin-topic]').first()).toBeVisible();
  await sp.locator('[data-v52-sec="lost"]').click();
  const row = sp.locator('[data-lost-row]').first();
  await expect(row).toContainText(kidName);
  await expect(row).toContainText('At the bus stop <b>x</b>');
  await row.getByRole('button', { name: /^Reissue ID code for / }).click();
  await expect(sp.locator('[data-reissue-confirm] #v52-reason')).toHaveValue('Card reported lost');
  await sp.locator('[data-reissue-confirm]').getByRole('button', { name: 'Reissue ID code' }).click();
  await expect(sp.locator('[data-lost-done]').first()).toContainText('New code given (card 2)');
  expect(a.errors).toEqual([]);
  await a.page.close();

  // The student's card (if it is the same child) now shows card 2 and a new code.
  const s2 = await openIn(ctx, 'student');
  await go(s2.page, 'v22me');
  await s2.page.locator('[data-v50-me] [data-tool="v50id"]').click();
  const c2 = panel(s2.page).locator('[data-id-card]');
  if (studentName === kidName) {
    await expect(c2.locator('[data-id-version]')).toHaveText('Card 2');
    expect((await c2.locator('[data-id-code]').innerText()).trim()).not.toBe(code1);
  } else {
    await expect(c2.locator('[data-id-code]')).toHaveText(code1);
  }
  expect(s2.errors).toEqual([]);
  await ctx.close();
});

test('V52: the family revision checklist reads the topics the school keeps', async ({ browser }) => {
  const ctx = await newCtx(browser, 'dark');
  const { page, errors } = await openIn(ctx, 'student');
  await go(page, 'v22me');
  await page.locator('[data-v50-me] [data-tool="v50rev"]').click();
  await expect(panel(page).locator('[data-stat-pill="revision-exam"]')).toContainText(/PEP|CSEC|CAPE/);
  await expect(panel(page).locator('[data-sample-note]')).toContainText('[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]');
  await panel(page).locator('[data-topic] input').first().check();
  await expect(panel(page).locator('[data-topic] input').first()).toBeChecked();
  expect(errors).toEqual([]);
  await ctx.close();
});
