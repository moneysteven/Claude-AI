// The alignment pass in the real app (owner, Thursday 31 December 2026): "Add a visual test that screenshots
// iPhone (390x844), small Android (360x740) and desktop (1440x900) for all 4 roles and fails if any avatar,
// icon or pill content is more than 1 px off centre."
//
// For each role (parent, student, teacher, admin) and each size, it opens every tab of that role and
// Settings, takes a picture (kept with the test results; ALIGN_SPEC_SHOTS=1 also keeps them in
// test-results/alignment), and measures, with e2e/align-measure.ts (the method is written out there):
//  1. every initials avatar: the letters in the exact middle of the circle, both ways;
//  2. every icon or number in a circle or tile (school building, tab bar icons, quick actions, badges and
//     counts, the grade ring number, checkmarks, toggle knobs, close buttons): in the exact middle;
//  3. every pill and chip: icon and text vertically centred, equal room left and right, 8 px from an icon
//     to its text (the header cap pill keeps its locked 6 px, decision 352); the header pills on the
//     family Home equal height on one centre line, and the top bar's controls on one centre line;
//  4. the "Demo data – not real" pill, the greeting, empty states and single-action buttons centred.
// Anything more than 1 px off fails, with the thing named.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { alignAudit, fontOverride, type PillTarget, type RowTarget, type Target } from './align-measure';
import { masterAudit } from './align-master';

// ALIGN_FONT="DejaVu Sans" runs the same checks with every screen in another installed font, to show the
// centring does not depend on one font's measurements (the trims use each font's own capital height).
const FONT = process.env.ALIGN_FONT;
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const KEEP = process.env.ALIGN_SPEC_SHOTS === '1';
const shots = path.resolve(import.meta.dirname, '../test-results/alignment');
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const ROLES = { parent: 'demo.parent@demohigh.example', student: DEMO_STUDENT, teacher: 'demo.teacher@demohigh.example', admin: 'demo.admin@demohigh.example' } as const;
type Role = keyof typeof ROLES;
const SIZES = { iphone: [390, 844], 'small-android': [360, 740], desktop: [1440, 900] } as const;
type Size = keyof typeof SIZES;

export const APP_CENTRES: Target[] = [
  { name: 'initials avatar', sel: '[data-avatar]', content: 'text' },
  { name: 'icon in a circle or tile', sel: '[data-centre="icon"]', content: 'icon' },
  { name: 'number or letter in a circle', sel: '[data-centre="text"]', content: 'text' },
  { name: 'school building', sel: '[data-school-badge]', content: 'icon' },
  { name: 'cap glyph in the header pill', sel: '.sh-cap-mark', content: 'icon' },
  { name: 'tab bar icon', sel: '.sh-tab-icon', content: 'icon' },
  { name: 'tab bar icon over its label', sel: '.sh-dock-tab', content: 'icon', axes: 'x' },
  { name: 'tab bar label', sel: '.sh-dock-tab', content: 'text', axes: 'x' },
  { name: 'quick action button', sel: '.sh-quick', content: 'icon' },
  { name: 'icon tile', sel: '.sh-area-chip, .sh-solid-chip', content: 'icon' },
  { name: 'checkmark', sel: '.sh-tick', content: 'icon' },
  { name: 'grade ring number', sel: '[data-ring]', content: 'text' },
  { name: 'toggle knob', sel: '.sh-switch-track', content: { child: '.sh-switch-knob' }, axes: 'y' },
  { name: 'Helm AI round button', sel: '[data-helm-slot="home"] .sh-helm-pill, [data-helm-slot="page"] .sh-helm-pill, [data-helm-slot="map"] .sh-helm-pill', content: 'icon' },
  { name: 'bell', sel: '.sh-topbar a[href="/notifications"]', content: 'icon' },
  { name: '"Demo data – not real" pill across the screen', sel: '.sh-demo-wrap', content: { child: '[data-demo-pill]' }, axes: 'x' },
  { name: 'greeting', sel: 'h1.sh-greeting-title, h1[data-day-head]', content: 'text', axes: 'x' },
  { name: 'empty state title', sel: '[data-empty]', content: { child: ':scope > p' }, axes: 'x' },
  { name: 'empty state drawing', sel: '[data-empty]', content: { child: ':scope > svg' }, axes: 'x' },
  { name: 'single-action button', sel: '.sh-hero-btn:not(:has(svg))', content: 'text', axes: 'x' },
];
export const APP_PILLS: PillTarget[] = [
  { name: 'header pill', sel: '.sh-top-pill' },
  { name: 'Helm AI pill', sel: '[data-helm-slot="bar"] .sh-helm-pill' },
  { name: 'status pill', sel: '[data-pill]' },
  { name: 'grade pill', sel: '.sh-grade-pill' },
  { name: 'chip', sel: 'button.sh-control[aria-pressed]' },
  { name: '"Demo data – not real" pill', sel: '[data-demo-pill]' },
  { name: 'day pill', sel: '.sh-day-pill' },
  { name: 'hero pill', sel: '.sh-hero-pill' },
];
export const APP_ROWS: RowTarget[] = [
  { name: 'family Home header pills', sels: ['.sh-home-school', '[data-helm-slot="home"] .sh-helm-pill', '.sh-home-kid'], equalHeight: true },
  { name: 'top bar', sels: ['.sh-topbar [data-avatar]', '.sh-topbar [data-cap-glyph]', '.sh-topbar [data-school-badge]', '.sh-topbar [data-school-name]', '.sh-topbar .sh-helm-pill', '.sh-topbar a[href="/notifications"]'] },
];

async function context(browser: Browser, size: Size, state?: Awaited<ReturnType<BrowserContext['storageState']>>, colorScheme: 'light' | 'dark' = 'light') {
  const [width, height] = SIZES[size];
  const mobile = width < 800;
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme, reducedMotion: 'reduce', storageState: state });
  await ctx.route(/tiles\.openfreemap\.org|\.pbf(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  if (FONT) await ctx.addInitScript(fontOverride, FONT);
  return ctx;
}

async function settle(page: Page, route: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, route, { timeout: 15_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
  await page.waitForTimeout(700);
}

/** Every tab of the role (the phone tab bar or the computer's side bar) and Settings. */
async function routes(page: Page): Promise<string[]> {
  const tabs = await page.$$eval('.sh-tabbar a[href], nav[aria-label] a[href].min-h-12', (as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
  return [...new Set([...tabs, '/settings'])];
}

test.describe.configure({ timeout: 600_000 });

for (const role of Object.keys(ROLES) as Role[]) {
  test(`alignment: every avatar, icon and pill within 1 px of centre (${role}, iPhone, small Android, desktop)`, async ({ browser }) => {
    const first = await context(browser, 'iphone');
    const login = await first.newPage();
    await signInWithEmail(login, ROLES[role]);
    await getThrough(login);
    await settle(login, '/today');
    const state = await first.storageState();
    await first.close();
    const problems: string[] = [];
    let measured = 0;
    // Day at every size; Night (master fix Checkpoint 2: "light & dark") at both phone sizes.
    const runs: [Size, 'light' | 'dark'][] = [...(Object.keys(SIZES) as Size[]).map((z) => [z, 'light'] as [Size, 'light']), ['iphone', 'dark'], ['small-android', 'dark']];
    for (const [size, scheme] of runs) {
      const ctx = await context(browser, size, state, scheme);
      const page = await ctx.newPage();
      await page.goto('/today');
      await getThrough(page).catch(() => undefined);
      await settle(page, '/today');
      for (const route of await routes(page)) {
        await page.goto(route);
        await settle(page, route);
        const pic = await page.screenshot();
        await test.info().attach(`${role}-${size}-${route.replace(/\//g, '_')}.png`, { body: pic, contentType: 'image/png' });
        if (KEEP) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/app-${role}-${size}${route.replace(/\//g, '-')}.png` }); }
        const a = await page.evaluate(alignAudit, { targets: APP_CENTRES, pills: APP_PILLS, rows: APP_ROWS, tol: 1 });
        // Master fix Checkpoint 2: avatar letters on their real ink (0.5 px), the gold ring, row accessories, the
        // family sheet's leading column, 44 px header controls, centred quick actions, card numbers on one line,
        // header names never cut off (e2e/align-master.ts).
        const m = await page.evaluate(masterAudit, { tol: 1, avatarTol: 0.5 });
        measured += a.centres + a.pills + a.rows + m.measured;
        for (const x of [...a.misses, ...m.misses]) problems.push(`${size} ${scheme} ${route} · ${x.name}: ${x.detail}`);
      }
      // The family sheet (Your family), from the child pill on Home.
      if (role === 'parent') {
        await page.goto('/today');
        await settle(page, '/today');
        const pill = page.locator('[data-child-pill]').first();
        if (await pill.isVisible().catch(() => false)) {
          await pill.click();
          await page.waitForTimeout(700);
          const a = await page.evaluate(alignAudit, { targets: APP_CENTRES, pills: APP_PILLS, rows: APP_ROWS, tol: 1 });
          const m = await page.evaluate(masterAudit, { tol: 1, avatarTol: 0.5 });
          measured += a.centres + a.pills + a.rows + m.measured;
          for (const x of [...a.misses, ...m.misses]) problems.push(`${size} ${scheme} Your family · ${x.name}: ${x.detail}`);
        }
      }
      await ctx.close();
    }
    expect(measured, 'something was measured').toBeGreaterThan(20);
    expect(problems, problems.join('\n')).toEqual([]);
  });
}
