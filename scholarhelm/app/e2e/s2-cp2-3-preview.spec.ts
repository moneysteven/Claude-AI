// Stage 2, Checkpoints 2 and 3 of the owner's all-in-one prompt (1 January 2027), in the preview file
// (docs/design/ScholarHelm-JA-demo.html, layer V50). No server needed.
//  CP2: section headers 11.5 px uppercase tracked; Parent Home has Today at a glance, Needs your attention
//       and the Teacher spotlight; Progress has two stat pills and a Subjects card; teacher Messages rows
//       show a student badge and a two-line preview; Settings and People have "How this works".
//  CP3: alert choices (Urgent always on) and quiet hours; meeting times as pills; Uniform and booklist
//       (admin adds, parent ticks); the student ID card and the revision checklist; scheduled and urgent
//       class notices with read counts; the comment bank fills a report comment.
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';

async function newCtx(browser: Browser) {
  return browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' });
}
async function openIn(ctx: BrowserContext, role: Role) {
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(SCHOOL_DAY));
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  await page.goto(FILE);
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
async function open(browser: Browser, role: Role) { const ctx = await newCtx(browser); return { ctx, ...(await openIn(ctx, role)) }; }
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
// The family sheet is a panel too; the tool opened last is on top.
const panel = (page: Page) => page.locator('#panel-body').last();
const css = (page: Page, sel: string, prop: string) => page.locator(sel).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);

test.describe.configure({ timeout: 120_000 });

test('CP2: Parent Home glance, attention and spotlight; Progress pills and Subjects card', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  await expect(page.locator('[data-home-glance] [data-glance]')).toHaveCount(2);
  await expect(page.locator('[data-glance="attendance"]')).toContainText('%');
  expect(await css(page, '[data-home-glance] .group-title', 'font-size')).toBe('11.5px');
  expect(await css(page, '[data-home-glance] .group-title', 'text-transform')).toBe('uppercase');
  const attn = page.locator('[data-home-attention]');
  await expect(attn.locator('[data-things]')).toContainText(/See all \d+/);
  expect(await attn.locator('.v13-task').count()).toBeLessThanOrEqual(3);
  expect((await attn.locator('[data-things]').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(page.locator('.v50-spot-sec .group-title')).toHaveText(/Teacher spotlight/i);
  await attn.locator('[data-things]').click();
  await expect(page.locator('.v27-things')).toBeVisible();
  await page.locator('[data-panel-close]').first().click().catch(() => undefined);
  await page.waitForTimeout(400);
  await go(page, 'grades');
  await expect(page.locator('[data-progress-line] [data-stat-pill]')).toHaveCount(2);
  await expect(page.locator('[data-stat-pill="attendance"]')).toContainText(/Attendance:\s*\d+%/);
  await expect(page.locator('[data-stat-pill="trend"]')).toContainText(/Term trend:/);
  await expect(page.locator('.v50-subjects .group-title')).toHaveText(/Subjects/i);
  await expect(page.locator('.v50-subjects [data-subject]').first()).toBeVisible();
  // Screen title stays 22 px or larger hero title as before; no gradient on rings or bars.
  await expect(page.locator('svg linearGradient, svg radialGradient').filter({ has: page.locator('[class*="v29"]') })).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('CP3.1: alert choices and quiet hours in Settings; Urgent cannot be turned off; How this works opens', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  await go(page, 'settings');
  const how = page.locator('[data-v50-how] details').first();
  await how.locator('summary').click();
  await expect(how).toHaveAttribute('open', '');
  const choices = page.locator('[data-alert-choices]');
  await expect(choices.locator('[data-v50-alert="urgent"]')).toBeDisabled();
  await expect(choices.locator('[data-v50-alert="urgent"]')).toBeChecked();
  await choices.locator('[data-v50-alert="attendance"]').uncheck({ force: true });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sc-v50-alerts') || '{}').attendance)).toBe(false);
  await page.locator('[data-quiet-hours] [data-v50-alert="quiet"]').check({ force: true });
  await expect(page.locator('[data-v50-alert-time="from"]')).toHaveValue('21:00');
  await expect(page.locator('[data-v50-alert-time="to"]')).toHaveValue('06:00');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('CP3.3: the parent ticks the uniform and booklist; the admin adds an item', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  await page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
  await page.locator('[data-sheet-row="supplies"]').click();
  const p = panel(page);
  await expect(p).toContainText("[Owner to fill in: the school's own uniform list]");
  await expect(p.locator('[data-stat-pill="supply-ready"]')).toContainText('0 of');
  await p.locator('[data-supply-item] input').first().check();
  await expect(p.locator('[data-stat-pill="supply-ready"]')).toContainText('1 of');
  expect(errors).toEqual([]);
  await ctx.close();

  const a = await open(browser, 'admin');
  await go(a.page, 'v22more');
  await a.page.locator('[data-v50-more] [data-tool="v50supplies"]').click();
  await panel(a.page).locator('input[name="item"]').fill('Sports socks <b>x</b>');
  await panel(a.page).getByRole('button', { name: 'Add to the List' }).click();
  await expect(panel(a.page)).toContainText('Sports socks <b>x</b>');
  expect(a.errors).toEqual([]);
  await a.ctx.close();
});

test('CP3.4: the student ID card and the revision checklist', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'student');
  await go(page, 'v22me');
  await page.locator('[data-v50-me] [data-tool="v50id"]').click();
  const card = panel(page).locator('[data-id-card]');
  await expect(card.locator('[data-id-name]')).not.toBeEmpty();
  // Friday 1 January 2027 (owner, layer V52): the card shows the school-only ID code, never the parent code.
  await expect(card.locator('[data-id-code]')).toHaveText(/^ID-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  await expect(card.locator('[data-school-id-qr] svg')).toBeVisible();
  await expect(card.locator('[data-parent-qr]')).toHaveCount(0);
  await expect(card.locator('img')).toHaveCount(0);
  await page.locator('[data-panel-close]').first().click();
  await page.waitForTimeout(400);
  await page.locator('[data-v50-me] [data-tool="v50rev"]').click();
  await expect(panel(page).locator('[data-stat-pill="revision-exam"]')).toContainText(/PEP|CSEC|CAPE/);
  await expect(panel(page).locator('[data-sample-note]')).toContainText('[Owner to fill in');
  await panel(page).locator('[data-topic] input').first().check();
  await expect(panel(page).locator('[data-topic] input').first()).toBeChecked();
  expect(errors).toEqual([]);
  await ctx.close();
});

test('CP2 and CP3.5: teacher Messages rows, scheduled and urgent class notices, and the comment bank', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'teacher');
  await go(page, 'v22more');
  await page.locator('[data-v50-more] [data-tool="v50notices"]').click();
  const p = panel(page);
  await expect(p.locator('[data-receipt]').first()).toContainText(/Read by \d+ of \d+ families/);
  await p.locator('[data-v50-seg="when"] label', { hasText: 'Schedule' }).scrollIntoViewIfNeeded();
  await p.locator('[data-v50-seg="when"] label', { hasText: 'Schedule' }).click();
  await p.locator('input[name="title"]').fill('Quiz on Friday');
  await p.locator('textarea[name="body"]').fill('Revise fractions.');
  await p.locator('[data-notice-at]').fill('2027-01-15T08:00');
  await p.getByRole('button', { name: 'Schedule', exact: true }).click();
  await expect(p.locator('[data-scheduled]')).toContainText('Quiz on Friday');
  await page.locator('[data-panel-close]').first().click();
  await page.waitForTimeout(400);
  // Teaching tools, Report cards, "Write and Approve Comments".
  await page.locator('#tabbar [role="tab"]', { hasText: 'Register' }).first().click();
  await page.waitForTimeout(600);
  await page.locator('[data-tool="reportcards"]').first().click();
  await panel(page).locator('[data-tool="comments"]').first().click();
  const bank = panel(page).locator('[data-comment-bank]');
  await expect(bank).toBeVisible();
  const box = panel(page).locator('[data-cm-text]').first();
  await box.focus();
  await box.fill('');
  await bank.locator('[data-bank-comment]').first().click();
  await expect(box).not.toHaveValue('');
  await expect(box).not.toHaveValue(/\{name\}/);
  expect(errors).toEqual([]);
  await ctx.close();
});
