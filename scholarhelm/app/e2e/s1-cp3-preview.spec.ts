// Stage 1, Checkpoints 2 to 4 of the owner's all-in-one prompt (1 January 2027), in the preview file
// (docs/design/ScholarHelm-JA-demo.html, layer V49). No server needed.
//  CP2: no Bus Driver sign-in, test account or "Driver's phone"; text typed into a message, a note and a
//       name is shown as text (an <img onerror> never runs);
//  CP3: late notes (parent sends, teacher sees "Late"), Medical & Safety (parent reads and asks, admin
//       edits), quick lock, homework tracker, 2-tap Spotlight from the register to the parent's Home, term
//       list (admin edits, parent reads), fee kinds and receipts, PATH filters;
//  CP4: "Request account / data deletion" in Settings and "Draft – awaiting attorney review" on the policy.
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const SHOTS = path.resolve(import.meta.dirname, '../../docs/design/stage1-cp2-4');
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00'; // a Wednesday in Term 2
const XSS = '<img src=x onerror="window.__xss=1">';

interface Opts { size?: { width: number; height: number }; at?: string; scheme?: 'light' | 'dark' }
async function newCtx(browser: Browser, o: Opts = {}) {
  const size = o.size ?? { width: 390, height: 844 };
  const mobile = size.width < 800;
  return browser.newContext({ viewport: size, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: o.scheme ?? 'light' });
}
async function openIn(ctx: BrowserContext, role: Role | null, o: Opts = {}) {
  const page = await ctx.newPage();
  if (o.at) await page.clock.setFixedTime(new Date(o.at));
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT|blockedbyclient|ERR_FILE_NOT_FOUND|Blocked call to navigator\.vibrate/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(FILE);
  await page.waitForTimeout(600);
  if (role && !(await page.getByRole('button', { name: /Westmoreland/ }).first().isVisible())) await relogin(page, role);
  else if (role) await signIn(page, role);
  return { page, errors };
}
/** Same phone, a session is open: sign out in Settings, then sign in as the next person. */
async function relogin(page: Page, role: Role) {
  await page.getByRole('button', { name: 'Not Now' }).click({ timeout: 1500 }).catch(() => undefined);
  await go(page, 'settings');
  await page.locator('#sign-out').click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
}
async function open(browser: Browser, role: Role, o: Opts = {}) {
  const ctx = await newCtx(browser, o);
  return { ctx, ...(await openIn(ctx, role, o)) };
}
async function toRoles(page: Page) {
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
}
async function signIn(page: Page, role: Role) {
  await toRoles(page);
  await page.getByRole('button', { name: LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
}
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
const tab = (page: Page, name: string) => page.locator('#tabbar [role="tab"], #tabbar .tab', { hasText: name }).first().click();
const sheet = (page: Page) => page.locator('.sso-sheet.show').last();
const panel = (page: Page) => page.locator('#panel-body');
const shot = async (page: Page, name: string) => { await page.waitForTimeout(900); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
const noXss = async (page: Page) => expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

test.describe('Stage 1, Checkpoints 2 to 4 in the preview', () => {
  test.setTimeout(120_000);

  test('CP2.1: the Bus Driver role is gone from sign-in and Test Accounts; My Bus Zone stays', async ({ browser }) => {
    const ctx = await newCtx(browser);
    const { page, errors } = await openIn(ctx, null);
    await toRoles(page);
    await expect(page.locator('body')).not.toContainText("Driver's phone");
    await page.getByRole('button', { name: LABEL.parent }).first().click();
    await page.getByRole('button', { name: 'Test Accounts' }).first().click();
    await expect(page.locator('.demo-acc-sheet')).toBeVisible();
    await expect(page.locator('.demo-acc-sheet')).not.toContainText(/driver/i);
    await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX.student).click();
    await page.waitForTimeout(900);
    await tab(page, 'Bus');
    await expect(page.locator('#view')).toContainText(/bus/i);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.1 and CP2.4: a parent sends a late note from Home; the teacher sees it, as text', async ({ browser }) => {
    const ctx = await newCtx(browser, { at: SCHOOL_DAY });
    const { page, errors } = await openIn(ctx, 'parent', { at: SCHOOL_DAY });
    const link = page.locator('[data-home-note]');
    await expect(link).toHaveText(/Send an absence or late note/);
    await link.click();
    const form = panel(page).locator('#an-form');
    await expect(form).toBeVisible();
    await form.locator('[data-v49-kind]').selectOption('late');
    await expect(form.locator('[data-v49-from-label]')).toHaveText('Day they were late');
    await expect(form.locator('[data-v49-to]')).toBeHidden();
    await shot(page, 'preview-late-note-iphone');
    await form.locator('textarea, input[name="text"]').first().fill(`Bus broke down ${XSS}`);
    await form.getByRole('button', { name: /Send Note/ }).click();
    await page.waitForTimeout(600);
    await expect(panel(page)).toContainText('Late: Sick');
    await expect(panel(page).locator('img[src="x"]')).toHaveCount(0);
    await noXss(page);
    expect(errors).toEqual([]);
    // The class teacher, on the same phone: the note waits for them, marked Late, the text as text.
    await page.locator('[data-panel-close]').first().click();
    await page.waitForTimeout(500);
    await relogin(page, 'teacher');
    const t = { page, errors };
    await t.page.locator('[data-tool="absnote"]').first().click();
    await expect(panel(t.page)).toContainText('Late:');
    await expect(panel(t.page)).toContainText(XSS);
    await noXss(t.page);
    expect(t.errors).toEqual([]);
    await ctx.close();
  });

  test('CP2.4: a message with HTML in it is shown as text', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'teacher');
    await tab(page, 'Messages');
    await page.getByText('Nadine Thompson').first().click();
    await page.locator('#composer').fill(`Reminder ${XSS}`);
    await page.locator('#send-msg').click();
    await page.waitForTimeout(600);
    await expect(page.getByText(`Reminder ${XSS}`).first()).toBeVisible();
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    await noXss(page);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.3: Medical & Safety: the parent reads and asks; the admin edits (a name with HTML stays text)', async ({ browser }) => {
    const ctx = await newCtx(browser);
    const { page, errors } = await openIn(ctx, 'parent');
    await page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
    await page.locator('[data-sheet-row="safety"]').click();
    const card = panel(page).locator('[data-safety-card]').first();
    await expect(card).toContainText('Peanuts');
    await expect(card.locator('a[data-tel]').first()).toHaveAttribute('href', 'tel:8765550101');
    await shot(page, 'preview-safety-parent-iphone');
    await card.locator('[data-v49-safety-ask]').click();
    await sheet(page).locator('[data-safety-note]').fill('New work number for Mum');
    await sheet(page).locator('[data-safety-send]').click();
    await expect(panel(page).locator('[data-safety-card]').first()).toContainText('Your request is with the school office.');
    await expect(panel(page).locator('[data-v49-safety-edit]')).toHaveCount(0);
    expect(errors).toEqual([]);

    const a = await openIn(ctx, 'admin');
    await tab(a.page, 'People');
    await a.page.locator('[data-v49-admin-safety]').first().click();
    const reqs = panel(a.page).locator('[data-safety-requests]');
    await expect(reqs).toContainText('New work number for Mum');
    await reqs.locator('[data-v49-safety-open]').first().click();
    await panel(a.page).locator('[data-v49-safety-edit]').click();
    const f = panel(a.page).locator('[data-safety-form]');
    await f.locator('input[name="n1"]').fill(`Aunt ${XSS}`);
    await f.locator('input[name="p1"]').fill('876-555-0142');
    await shot(a.page, 'preview-safety-admin-edit-iphone');
    await f.locator('[data-safety-save]').click();
    await expect(panel(a.page).locator('[data-safety-card]')).toContainText(`Aunt ${XSS}`);
    await expect(panel(a.page).locator('img[src="x"]')).toHaveCount(0);
    await expect(panel(a.page).locator('[data-safety-requests]')).toHaveCount(0);
    await noXss(a.page);
    expect(a.errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.4: quick lock: set a PIN in Settings, the app asks for it when it opens', async ({ browser }) => {
    const ctx = await newCtx(browser);
    const { page, errors } = await openIn(ctx, 'parent');
    await go(page, 'settings');
    await page.locator('[data-v49-lock-open]').click();
    await expect(panel(page).locator('[data-quick-lock-state]')).toHaveAttribute('data-quick-lock-state', 'off');
    await panel(page).locator('[data-lock-new]').fill('1111');
    await panel(page).locator('[data-lock-confirm]').fill('1111');
    await panel(page).locator('[data-lock-save]').click();
    await expect(panel(page)).toContainText('not all the same');
    await panel(page).locator('[data-lock-new]').fill('2580');
    await panel(page).locator('[data-lock-confirm]').fill('2580');
    await panel(page).locator('[data-lock-save]').click();
    await expect(panel(page).locator('[data-quick-lock-state]')).toHaveAttribute('data-quick-lock-state', 'on');
    await page.reload();
    const lock = page.locator('[data-quick-lock]');
    await expect(lock).toBeVisible();
    await shot(page, 'preview-quick-lock-iphone');
    await lock.locator('[data-quick-lock-pin]').fill('1234');
    await lock.locator('[data-quick-lock-open]').click();
    await expect(lock).toContainText('4 tries left');
    await lock.locator('[data-quick-lock-pin]').fill('2580');
    await lock.locator('[data-quick-lock-open]').click();
    await expect(lock).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.5: the student homework tracker: status pills, teacher feedback and exam countdowns', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'student');
    await tab(page, 'Homework');
    const v = page.locator('#view');
    await expect(v.locator('[data-track="overdue"]').first()).toHaveText('Overdue');
    await expect(v.locator('[data-track="dueSoon"]').first()).toHaveText('Due soon');
    await expect(v.locator('[data-track="graded"]').first()).toHaveText('Graded');
    await expect(v.locator('[data-hw-feedback]').first()).toContainText('Teacher feedback');
    await expect(v.locator('[data-milestones]')).toBeVisible();
    await shot(page, 'preview-homework-tracker-iphone');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.6: a teacher gives a Spotlight from the register in 2 taps; the parent sees it on Home', async ({ browser }) => {
    const ctx = await newCtx(browser, { at: SCHOOL_DAY });
    const { page, errors } = await openIn(ctx, 'teacher', { at: SCHOOL_DAY });
    await tab(page, 'Register');
    await page.locator('[data-v49-star]').first().click();
    await expect(sheet(page)).toContainText('Note for Shanique Williams');
    await sheet(page).locator('#v49-star-text').fill('Led the science group with care today.');
    await shot(page, 'preview-spotlight-register-iphone');
    await sheet(page).locator('[data-v49-star-save]').click();
    expect(errors).toEqual([]);
    const p = await openIn(ctx, 'parent', { at: SCHOOL_DAY });
    await expect(p.page.locator('[data-home-spotlight]')).toContainText('Led the science group with care today.');
    // A concern stays with staff.
    await page.locator('[data-v49-star]').first().click();
    await sheet(page).locator('[data-v49-kind-pick="concern"]').click();
    await expect(sheet(page)).toContainText('Parents do not see it');
    await sheet(page).locator('#v49-star-text').fill('Seemed tired in class.');
    await sheet(page).locator('[data-v49-star-save]').click();
    await p.page.reload();
    await p.page.waitForTimeout(900);
    await expect(p.page.locator('[data-home-spotlight]')).toContainText('Led the science group');
    await expect(p.page.locator('#view')).not.toContainText('Seemed tired');
    expect(p.errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.7: term dates: the admin edits a term; a parent reads the same list', async ({ browser }) => {
    const ctx = await newCtx(browser);
    const a = await openIn(ctx, 'admin');
    await tab(a.page, 'More');
    await a.page.locator('[data-v49-admin-terms]').click();
    const list = panel(a.page).locator('[data-term-list]');
    await expect(list).toContainText('Term 2');
    await list.locator('[data-term-edit="2"]').click();
    const f = panel(a.page).locator('[data-term-form="2"]');
    await f.locator('input[name="b"]').fill('2026-12-01');
    await f.locator('[data-term-save]').click();
    await expect(panel(a.page)).toContainText('on or after the first day');
    await f.locator('input[name="b"]').fill('2027-04-01');
    await f.locator('[data-term-save]').click();
    await expect(panel(a.page).locator('[data-term="2"]')).toContainText('Thursday 1 April 2027');
    await expect(panel(a.page)).toContainText('National Heroes Day');
    await shot(a.page, 'preview-term-list-admin-iphone');
    expect(a.errors).toEqual([]);
    const p = await openIn(ctx, 'parent');
    await p.page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
    await p.page.locator('[data-sheet-row="terms"]').click();
    await expect(panel(p.page).locator('[data-term="2"]')).toContainText('Thursday 1 April 2027');
    await expect(panel(p.page).locator('[data-term-edit]')).toHaveCount(0);
    expect(p.errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.8: fees by kind, with a receipt for each payment', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'parent');
    await page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
    await page.locator('[data-sheet-row="fees"]').click();
    await expect(panel(page).locator('[data-fee-category="auxiliary"]').first()).toBeVisible();
    await expect(panel(page).locator('[data-fee-category="uniform_booklist"]').first()).toBeVisible();
    await panel(page).locator('[data-view-receipt]').first().click();
    const r = sheet(page).locator('[data-receipt]');
    await expect(r).toContainText('Receipt');
    await expect(r).toContainText('J$');
    await expect(r).toContainText('No online payment was taken');
    await shot(page, 'preview-fee-receipt-iphone');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('CP3.9: the PATH watchlist filters by group and class', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'admin');
    await tab(page, 'More');
    await page.locator('[data-v49-admin-path]').click();
    const rows = panel(page).locator('[data-path-row]');
    const all = await rows.count();
    await panel(page).locator('[data-path-band="below"]').click();
    const below = await panel(page).locator('[data-path-row]').count();
    expect(await panel(page).locator('[data-path-row="approaching"]').count()).toBe(0);
    await panel(page).locator('[data-path-band="approaching"]').click();
    expect(await panel(page).locator('[data-path-row="below"]').count()).toBe(0);
    const appr = await panel(page).locator('[data-path-row]').count();
    expect(below).toBeGreaterThan(0);
    expect(below + appr).toBeLessThanOrEqual(all);
    await expect(panel(page).locator('[data-path-band="approaching"]')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, 'preview-path-watchlist-iphone');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('CP4.4: Settings says "Request account / data deletion"; the policy is marked as a draft', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'parent');
    await go(page, 'settings');
    await expect(page.locator('#v35-delete .group-title')).toHaveText('Request account / data deletion');
    await page.getByRole('button', { name: 'Privacy Policy' }).first().click();
    await expect(page.locator('#v35-policy-page [data-legal-draft]')).toHaveText('Draft – awaiting attorney review');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('pictures on a desktop: Medical & Safety (admin) and the term list', async ({ browser }) => {
    const size = { width: 1440, height: 900 };
    const { ctx, page, errors } = await open(browser, 'admin', { size });
    await tab(page, 'More');
    await page.locator('[data-v49-admin-safety]').click();
    await expect(panel(page).locator('[data-safety-card]')).toBeVisible();
    await shot(page, 'preview-safety-admin-desktop');
    await page.locator('[data-panel-close]').first().click();
    await page.waitForTimeout(500);
    await page.locator('[data-v49-admin-terms]').click();
    await expect(panel(page).locator('[data-term-list]')).toBeVisible();
    await shot(page, 'preview-term-list-desktop');
    expect(errors).toEqual([]);
    await ctx.close();
    const p = await open(browser, 'parent', { size });
    await expect(p.page.locator('[data-home-spotlight]')).toBeVisible();
    await shot(p.page, 'preview-parent-home-spotlight-desktop');
    expect(p.errors).toEqual([]);
    await p.ctx.close();
  });
});
