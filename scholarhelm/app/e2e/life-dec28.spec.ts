// The life pass (owner, Monday 28 December 2026), in the real app:
//  - "at the top where it says demo high school. I don't want a D. I don't want the D in a shield.
//    I rather you put maybe like a mini school icon there, and make sure that ... whatever school
//    that they have selected, that's the school that shows. So even if it's primary school, it
//    shouldn't show high school." The top bar shows a small school building (no letter, no shield)
//    and the person's own school: a primary parent sees Demo Primary School, never "High".
//  - Homework "should have space so it can breathe": each piece is its own card with a subject tile
//    and the due date in the solid status colours; the same words and buttons.
// With LIFE_SHOTS=1 it also takes the pictures for docs/design/life-dec28/ (LIFE_TAG=before|after).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, enterCode, getThrough, signInWithEmail } from './helpers';
import { PRIMARY_PARENT } from './ck3-shared';

const SHOTS = process.env.LIFE_SHOTS === '1';
const TAG = process.env.LIFE_TAG ?? 'after';
const dir = path.resolve(import.meta.dirname, '../../docs/design/life-dec28');

async function ready(page: Page, p: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, p, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(900);
}
async function phone(browser: Browser, scheme: 'light' | 'dark' = 'light') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  return { ctx, page: await ctx.newPage() };
}
async function shot(page: Page, name: string, full = false) {
  if (!SHOTS) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${TAG}-app-${name}.png`, fullPage: full });
}
async function headerShot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(dir, { recursive: true });
  await page.locator('header.sh-topbar').screenshot({ path: `${dir}/${TAG}-app-${name}.png` });
}

test('a primary parent sees their primary school and the school building, never a letter in a shield', async ({ browser }) => {
  const { ctx, page } = await phone(browser);
  await signInWithEmail(page, PRIMARY_PARENT);
  await getThrough(page);
  await page.goto('/notes');
  await ready(page, '/notes');
  const header = page.locator('header.sh-topbar');
  await expect(header.locator('[data-school-name]')).toHaveText('Demo Primary School');
  await expect(header.locator('[data-school-name]')).not.toContainText('High');
  const badge = header.locator('[data-school-badge]').filter({ visible: true });
  await expect(badge).toHaveCount(1);
  await expect(badge).toHaveAccessibleName('School: Demo Primary School');
  await expect(badge.locator('svg[data-school-glyph]')).toHaveCount(1);
  // No crest, no shield outline, no letter drawn in the mark.
  await expect(header.locator('[data-crest]')).toHaveCount(0);
  expect(await badge.locator('text').count()).toBe(0);
  expect((await badge.textContent())?.trim()).toBe('');
  // Home: the school pill names the child's own school, with the same building.
  await page.goto('/today');
  await ready(page, '/today');
  const pill = page.locator('[data-home-school]');
  // Master fix Checkpoint 2 (decision 468): the pill shows the longest form of the name that fits the phone
  // ("Demo Primary School" or "Demo Primary"); the full name is what is read out.
  await expect(pill.locator('[data-school-name]')).toHaveText(/^Demo Primary( School)?$/);
  await expect(pill.locator('.sr-only')).toHaveText('School: Demo Primary School');
  // Decision 469 (master fix Checkpoint 2): the Home pill's mark is the plain cap glyph, no tile, still no
  // letter and no shield; the school building stays on the cards inside screens.
  await expect(pill.locator('svg[data-cap-glyph]')).toHaveCount(1);
  await expect(pill.locator('[data-crest], svg text')).toHaveCount(0);
  await ctx.close();
});

test('a high school student sees their high school and the same building badge', async ({ browser }) => {
  const { ctx, page } = await phone(browser);
  await signInWithEmail(page, DEMO_STUDENT);
  await getThrough(page);
  await page.goto('/homework');
  await ready(page, '/homework');
  const header = page.locator('header.sh-topbar');
  await expect(header.locator('[data-school-name]')).toHaveText('Demo High School');
  await expect(header.locator('[data-school-badge]').filter({ visible: true })).toHaveAccessibleName('School: Demo High School');
  await expect(header.locator('[data-crest]')).toHaveCount(0);
  await ctx.close();
});

test('homework: each piece is its own card with a subject tile, the due date coloured, same buttons', async ({ browser }) => {
  const { ctx, page } = await phone(browser);
  await signInWithEmail(page, DEMO_STUDENT);
  await getThrough(page);
  await page.goto('/homework');
  await ready(page, '/homework');
  const items = page.locator('[data-hw-list] > li.sh-hw-item');
  expect(await items.count()).toBeGreaterThan(1);
  const first = items.first();
  await expect(first.locator('.sh-hw-icon svg')).toHaveCount(1);
  await expect(first.getByRole('button', { name: /^(Mark done|Done)$/ })).toBeVisible();
  // Room to breathe: cards stand apart by at least 16 px, on the 8-point grid.
  const gap = await page.evaluate(() => {
    const li = [...document.querySelectorAll('[data-hw-list] > li')].slice(0, 2).map((e) => e.getBoundingClientRect());
    return li.length === 2 ? li[1]!.top - li[0]!.bottom : 0;
  });
  expect(gap).toBeGreaterThanOrEqual(16);
  // The due colour is one of the solid statuses (or none), never a gradient.
  for (const tone of await items.evaluateAll((els) => els.map((e) => e.getAttribute('data-due')))) expect(['done', 'late', 'soon', 'later']).toContain(tone);
  const bar = await first.evaluate((e) => getComputedStyle(e, '::before').backgroundImage);
  expect(bar).toBe('none');
  await ctx.close();
});

test('pictures for the owner (LIFE_SHOTS=1)', async ({ browser }) => {
  test.skip(!SHOTS, 'pictures only with LIFE_SHOTS=1');
  test.setTimeout(240_000);
  for (const scheme of ['light', 'dark'] as const) {
    const mode = scheme === 'light' ? 'day' : 'night';
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    for (const [name, route] of [['homework', '/homework'], ['home', '/today'], ['notices', '/notices'], ['settings', '/settings']] as const) {
      if (scheme === 'dark' && name !== 'homework' && name !== 'home') continue;
      await page.goto(route);
      await ready(page, route);
      await shot(page, `${name}-${mode}`);
      if (name === 'homework' && scheme === 'light') {
        await shot(page, 'homework-day-full', true);
        await headerShot(page, 'header-high');
      }
    }
    await ctx.close();
  }
  {
    const { ctx, page } = await phone(browser);
    await signInWithEmail(page, PRIMARY_PARENT);
    await getThrough(page);
    await page.goto('/notes');
    await ready(page, '/notes');
    await headerShot(page, 'header-primary');
    await shot(page, 'primary-parent-notes-day');
    await ctx.close();
  }
  // A teacher's Home and Notices (the sky band and the school badge on a staff account).
  const { ctx, page } = await phone(browser);
  await signInWithEmail(page, 'demo.teacher@demohigh.example');
  await enterCode(page);
  await getThrough(page);
  await page.goto('/today');
  await ready(page, '/today');
  await shot(page, 'teacher-home-day');
  await ctx.close();
});
