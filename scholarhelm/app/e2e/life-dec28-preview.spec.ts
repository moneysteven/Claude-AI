// The life pass (owner, Monday 28 December 2026) in the preview file
// (docs/design/ScholarHelm-JA-demo.html, layer v36). No server needed.
//  - The top bar shows a small school building (no shield, no letters) and the name of the school
//    picked on "Find your school": a primary school's own name, never "High".
//  - Homework: each piece is its own card with a subject tile and the due colour.
//  - No page errors, Day and Night, at 390 px.
// With LIFE_SHOTS=1 it also takes the preview pictures for docs/design/life-dec28/ (LIFE_TAG=before|after;
// LIFE_PREVIEW points at another copy of the preview, for the "before" pictures).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${process.env.LIFE_PREVIEW ?? path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const SHOTS = process.env.LIFE_SHOTS === '1';
const TAG = process.env.LIFE_TAG ?? 'after';
const dir = path.resolve(import.meta.dirname, '../../docs/design/life-dec28');
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Pick = { parish: RegExp; kind: RegExp; school: RegExp; primary?: boolean };
const HIGH: Pick = { parish: /Westmoreland/, kind: /^High school$/, school: /Little London High/ };
const PRIMARY: Pick = { parish: /Westmoreland/, kind: /^Primary$/, school: /Beaufort Primary/, primary: true };

async function open(browser: Browser, role: keyof typeof ROLE_INDEX, pick: Pick, scheme: 'light' | 'dark' = 'light') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: pick.parish }).first().click();
  await page.getByText(pick.kind).first().click();
  await page.getByRole('button', { name: pick.school }).first().click();
  await page.getByRole('button', { name: { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ }[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  // A primary school has no student accounts, so its list is parent, teacher, admin.
  const at = pick.primary && role !== 'parent' ? ROLE_INDEX[role] - 1 : ROLE_INDEX[role];
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(at).click();
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}
const shot = async (page: Page, name: string) => { if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${TAG}-preview-${name}.png` }); } };
const headerShot = async (page: Page, name: string) => {
  if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${TAG}-preview-${name}.png`, clip: { x: 0, y: 0, width: 390, height: 64 } }); }
};

// Master fix Checkpoint 2 (owner, Saturday 2 January 2027): the top bar's green school tile became the plain cap glyph
// ("Replace the green square building tile in the app header with a clean, unboxed SF-style graduation cap glyph"), and
// a long school name shows its longest form that fits (the full name is the title).
test('preview: a primary teacher sees their primary school and the plain cap glyph, no shield or letters', async ({ browser }) => {
  test.skip(TAG === 'before' && SHOTS, 'pictures only');
  const { ctx, page, errors } = await open(browser, 'teacher', PRIMARY);
  const bar = page.locator('#navbar');
  await expect(bar.locator('.v36-school')).toHaveText('Beaufort Primary');
  await expect(bar.locator('.v36-school')).not.toContainText('High');
  await expect(bar.locator('.v13-crest')).toHaveAccessibleName('School: Beaufort Primary');
  await expect(bar.locator('.v13-crest [data-school-badge].cp2-cap svg[data-cp2-cap]')).toHaveCount(1);
  await expect(bar.locator('.v13-crest-svg, .v13-crest text')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: a high school student sees their high school; homework is cards with subject tiles', async ({ browser }) => {
  test.skip(TAG === 'before' && SHOTS, 'pictures only');
  for (const scheme of ['light', 'dark'] as const) {
    const { ctx, page, errors } = await open(browser, 'student', HIGH, scheme);
    await expect(page.locator('#navbar .v36-school')).toHaveAttribute('title', 'Little London High');
    await expect(page.locator('#navbar .v36-school')).toHaveText(/^Little London( High)?$/);
    await expect(page.locator('#navbar .v13-crest-svg')).toHaveCount(0);
    await page.locator('[data-tool="homework"]').first().click();
    const rows = page.locator('.v36-hw-list > button.row[data-v36]');
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(1);
    await expect(rows.first().locator('.v36-hw-icon svg')).toHaveCount(1);
    for (const tone of await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-due')))) expect(['done', 'late', 'soon', 'later']).toContain(tone);
    const gap = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.v36-hw-list')].find((l) => l.children.length > 1);
      if (!r) return 16;
      const [a, b] = [...r.children].slice(0, 2).map((e) => e.getBoundingClientRect());
      return b!.top - a!.bottom;
    });
    expect(gap).toBeGreaterThanOrEqual(16);
    expect(errors).toEqual([]);
    await ctx.close();
  }
});

test('preview pictures for the owner (LIFE_SHOTS=1)', async ({ browser }) => {
  test.skip(!SHOTS, 'pictures only with LIFE_SHOTS=1');
  test.setTimeout(240_000);
  for (const scheme of ['light', 'dark'] as const) {
    const mode = scheme === 'light' ? 'day' : 'night';
    const { ctx, page, errors } = await open(browser, 'student', HIGH, scheme);
    await shot(page, `home-${mode}`);
    if (scheme === 'light') await headerShot(page, 'header-high');
    await page.locator('[data-tool="homework"]').first().click();
    await page.waitForTimeout(700);
    await shot(page, `homework-${mode}`);
    expect(errors).toEqual([]);
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, 'teacher', PRIMARY);
    await headerShot(page, 'header-primary');
    await shot(page, 'primary-teacher-home-day');
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, 'parent', HIGH);
    await page.goto(`${FILE}#notices`).catch(() => undefined);
    await page.waitForTimeout(700);
    await shot(page, 'notices-day');
    await page.goto(`${FILE}#settings`).catch(() => undefined);
    await page.waitForTimeout(700);
    await shot(page, 'settings-day');
    await ctx.close();
  }
});
