// Pictures for the owner (Stage 1, Checkpoints 2 to 4, Friday 1 January 2027): the new app screens on an
// iPhone (390 x 844, twice the pixels) and a computer (1440 x 900), on the local demo database. It only
// looks; it changes nothing. Saved in docs/design/stage1-cp2-4/.
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const SHOTS = path.resolve(import.meta.dirname, '../../docs/design/stage1-cp2-4');
const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const SIZES = { iphone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } } as const;
type Size = keyof typeof SIZES;

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

async function as(browser: Browser, email: string, size: Size) {
  const mobile = size === 'iphone';
  const ctx = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  await signInWithEmail(page, email);
  await getThrough(page);
  return { ctx, page };
}
async function shot(page: Page, name: string) {
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

for (const size of ['iphone', 'desktop'] as const) {
  test(`app pictures (${size})`, async ({ browser }) => {
    const p = await as(browser, PARENT, size);
    await p.page.goto('/attendance');
    const form = p.page.locator('[data-note-form]').first();
    await expect(form).toBeVisible();
    await form.locator('[data-note-kind="late"]').click();
    await form.scrollIntoViewIfNeeded();
    await shot(p.page, `app-late-note-${size}`);
    await p.page.goto('/children');
    const card = p.page.locator('[data-safety-card]', { hasText: 'Peanuts' }).first();
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await shot(p.page, `app-safety-parent-${size}`);
    await p.page.goto('/fees');
    const receipt = p.page.locator('[data-view-receipt]').first();
    if (await receipt.count()) { await receipt.click(); await expect(p.page.locator('[data-receipt]')).toBeVisible(); }
    await shot(p.page, `app-fees-receipt-${size}`);
    await p.page.goto('/settings');
    await p.page.locator('[data-quick-lock-card]').scrollIntoViewIfNeeded();
    await shot(p.page, `app-quick-lock-settings-${size}`);
    await p.ctx.close();

    const s = await as(browser, DEMO_STUDENT, size);
    await s.page.goto('/homework');
    await expect(s.page.locator('[data-track]').first()).toBeVisible();
    await shot(s.page, `app-homework-tracker-${size}`);
    await s.ctx.close();

    const t = await as(browser, TEACHER, size);
    await t.page.goto('/register');
    await t.page.getByRole('link', { name: /7A/ }).first().click();
    await t.page.locator('[data-quick-note^="Kemar"]').first().click();
    await expect(t.page.locator('[data-quick-note-sheet]')).toBeVisible();
    await shot(t.page, `app-spotlight-register-${size}`);
    await t.ctx.close();

    const a = await as(browser, ADMIN, size);
    await a.page.goto('/attendance');
    const path_ = a.page.locator('[data-path-watchlist], [data-path-band]').first();
    await expect(path_).toBeVisible();
    await path_.scrollIntoViewIfNeeded();
    await shot(a.page, `app-path-watchlist-${size}`);
    await a.page.goto('/calendar');
    const terms = a.page.locator('[data-term-list]');
    await expect(terms).toBeVisible();
    await terms.scrollIntoViewIfNeeded();
    await shot(a.page, `app-term-list-${size}`);
    await a.ctx.close();
  });
}
