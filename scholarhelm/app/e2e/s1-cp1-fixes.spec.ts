// Stage 1, Checkpoint 1 of the owner's all-in-one prompt (31 December 2026): the broken UI, layout
// and console fixes, in the real app. Needs the local demo database (as the other journey tests).
//  - zero console errors on every main screen for each role, at 390 x 844 and 1440 x 900;
//  - the Helm AI button sits in the top bar (or between the family Home's top pills, or with the
//    map's own buttons) and covers no other control;
//  - a day with no school: Student, Teacher, Admin and Parent Home say "No school today" with no
//    live class, no register reminder and never the grade word "Support"; the Register says so too;
//    on a school day the Teacher's Home has no "no school" hero;
//  - the map's credits are one tap away in the "Map info" pill.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { pickSchoolDay, sql } from './ck3-shared';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const SIZES = [{ width: 390, height: 844 }, { width: 1440, height: 900 }] as const;
const ROLES = [
  { who: 'parent', email: PARENT, routes: ['/today', '/marks', '/bus', '/notes', '/settings'] },
  { who: 'student', email: DEMO_STUDENT, routes: ['/today', '/homework', '/timetable', '/bus', '/me'] },
  { who: 'teacher', email: TEACHER, routes: ['/today', '/register', '/classes', '/messages', '/more', '/settings'] },
  { who: 'admin', email: ADMIN, routes: ['/today', '/attendance', '/people', '/alerts', '/more', '/settings'] },
] as const;

/** A past weekday with no school at Demo High School (between terms or a holiday), 30 to 300 days ago. */
function pickNoSchoolDay(): string {
  const d = sql(`select d::date from generate_series(current_date - 300, current_date - 30, interval '1 day') d
                  where extract(isodow from d) between 1 and 5
                    and private.ck3_no_school((select id from public.schools where short_code = 'DHS' and is_demo), d::date) is not null
                  order by d desc limit 1`);
  if (!d) throw new Error('no past weekday without school found for the demo school');
  return d;
}

async function context(browser: Browser, size: { width: number; height: number }) {
  const mobile = size.width < 800;
  const ctx = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  await ctx.route(/tiles\.openfreemap\.org|\.pbf(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  return { ctx, page, errors };
}

async function signIn(page: Page, email: string) {
  await signInWithEmail(page, email);
  await getThrough(page);
}

/** Moves the browser's clock to 10:15 Jamaica time on a day and opens a screen fresh. */
async function onDay(page: Page, day: string, route: string) {
  await page.clock.setFixedTime(new Date(`${day}T10:15:00-05:00`));
  await page.goto(route);
}

/** Every visible control other than the Helm AI button that its box overlaps. */
async function overlapsOf(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const b = document.querySelector<HTMLElement>('[data-helm-button]');
    if (!b) return ['no Helm AI button'];
    const r = b.getBoundingClientRect();
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('a, button, [role="tab"], input, select, textarea, [data-testid="lm-credits"], .sh-map-info')) {
      if (el === b || b.contains(el) || el.contains(b)) continue;
      const q = el.getBoundingClientRect();
      if (!q.width || !q.height || getComputedStyle(el).visibility === 'hidden') continue;
      const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left);
      const iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (ix > 1 && iy > 1) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)}"`);
    }
    return out;
  });
}

test.describe.configure({ timeout: 300_000 });

for (const size of SIZES) {
  for (const r of ROLES) {
    test(`s1-cp1 › ${r.who} at ${size.width}x${size.height}: no console errors on any main screen`, async ({ browser }) => {
      const { ctx, page, errors } = await context(browser, size);
      await signIn(page, r.email);
      for (const route of r.routes) {
        const before = errors.length;
        await page.goto(route);
        await expect(page.locator('main, [role="main"]').first()).toBeVisible({ timeout: 15_000 });
        await page.waitForTimeout(1500);
        expect(errors.slice(before), `console errors on ${route}`).toEqual([]);
        // Wherever the Helm AI button shows, it covers no other control.
        if (await page.locator('[data-helm-button]').count()) expect(await overlapsOf(page), `Helm AI overlaps on ${route}`).toEqual([]);
        if (route === '/today' || route === '/marks') await expect(page.locator('[data-helm-button]'), `Helm AI on ${route}`).toBeVisible();
      }
      await ctx.close();
    });
  }
}

test.describe('s1-cp1 › Helm AI sits in the top bar and covers nothing', () => {
  for (const size of SIZES) {
    test(`teacher Home at ${size.width}x${size.height}: in the bar, clear of every other control`, async ({ browser }) => {
      const { ctx, page } = await context(browser, size);
      await signIn(page, TEACHER);
      await page.goto('/today');
      const btn = page.locator('[data-helm-button]');
      await expect(btn).toBeVisible({ timeout: 15_000 });
      await expect(btn).toHaveAttribute('data-helm-place', 'bar');
      await expect(page.locator('[data-helm-slot="bar"] [data-helm-button]')).toHaveCount(1);
      const box = (await btn.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y).toBeLessThan(120);
      expect(await overlapsOf(page)).toEqual([]);
      await ctx.close();
    });
  }

  test('parent at 390x844: between the family Home top pills, and with the map buttons on the Map', async ({ browser }) => {
    const { ctx, page } = await context(browser, SIZES[0]);
    await signIn(page, PARENT);
    await page.goto('/today');
    const btn = page.locator('[data-helm-button]');
    await expect(btn).toBeVisible({ timeout: 15_000 });
    await expect(btn).toHaveAttribute('data-helm-place', /^(bar|home)$/);
    await expect(btn).toHaveAccessibleName(/Helm/);
    expect(await overlapsOf(page)).toEqual([]);
    await page.goto('/bus');
    await expect(btn).toBeVisible({ timeout: 15_000 });
    expect(await overlapsOf(page)).toEqual([]);
    await ctx.close();
  });
});

test.describe('s1-cp1 › a day with no school', () => {
  test('Student, Teacher and Admin Home say "No school today": no live class, no register reminder, no "Support"', async ({ browser }) => {
    const day = pickNoSchoolDay();
    for (const email of [DEMO_STUDENT, TEACHER, ADMIN]) {
      const { ctx, page } = await context(browser, SIZES[0]);
      await signIn(page, email);
      await onDay(page, day, '/today');
      await expect(page.locator('[data-no-school]').first(), email).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('[data-no-school]').first()).toHaveText('No school today');
      await expect(page.locator('[data-back-on]').first()).toContainText(/^Back on /);
      const main = page.locator('main').first();
      await expect(main.getByText(/^Support$/)).toHaveCount(0);
      await expect(main.getByText(/Not taken yet|Take the register|Waiting for registers/)).toHaveCount(0);
      await expect(main.getByText(/^Now$/)).toHaveCount(0);
      await ctx.close();
    }
  });

  test('the Register says there is no register to take, with no "To do" badge', async ({ browser }) => {
    const day = pickNoSchoolDay();
    const { ctx, page } = await context(browser, SIZES[0]);
    await signIn(page, TEACHER);
    await onDay(page, day, '/register');
    await expect(page.locator('[data-no-school]').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('There is no register to take today.').first()).toBeVisible();
    await expect(page.locator('main').first().getByText(/^To do$/)).toHaveCount(0);
    await expect(page.locator('main').first().getByText(/^Support$/)).toHaveCount(0);
    await ctx.close();
  });

  test('the parent Home shows the no-school day too (the same server rule)', async ({ browser }) => {
    const day = pickNoSchoolDay();
    const { ctx, page } = await context(browser, SIZES[0]);
    await signIn(page, PARENT);
    await onDay(page, day, '/today');
    await expect(page.locator('[data-day-head]')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-day-head]')).toHaveText(/No school today/i);
    await ctx.close();
  });

  test('on a school day the Teacher Home has no "no school" hero', async ({ browser }) => {
    const day = pickSchoolDay();
    const { ctx, page } = await context(browser, SIZES[0]);
    await signIn(page, TEACHER);
    await onDay(page, day, '/today');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-no-school]')).toHaveCount(0);
    await ctx.close();
  });
});

test('s1-cp1 › the map credits are one tap away in the "Map info" pill', async ({ browser }) => {
  const { ctx, page } = await context(browser, SIZES[0]);
  await signIn(page, PARENT);
  await page.goto('/bus');
  const pill = page.locator('summary.sh-map-info-pill');
  await expect(pill).toBeVisible({ timeout: 20_000 });
  await expect(pill).toContainText('Map info');
  await expect(page.getByTestId('lm-credits')).toBeHidden();
  await pill.click();
  await expect(page.getByTestId('lm-credits')).toBeVisible();
  await expect(page.getByTestId('lm-credits')).toContainText(/OpenStreetMap/);
  await ctx.close();
});
