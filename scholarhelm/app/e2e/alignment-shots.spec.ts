// The alignment pass (owner, Thursday 31 December 2026: "Show me before and after screenshots of the header,
// the tab bar, Home and Settings for each role"). Takes the owner's pictures for docs/design/alignment/ in
// the real app and in the preview file, for the four roles, at iPhone size (390 x 844) and, for the header,
// at computer size (1440 x 900). Day, two device pixels per CSS pixel.
// Runs only with ALIGN_SHOTS=1 (ALIGN_TAG=before|after); otherwise every test skips.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const SHOTS = process.env.ALIGN_SHOTS === '1';
const TAG = process.env.ALIGN_TAG ?? 'after';
const dir = path.resolve(import.meta.dirname, '../../docs/design/alignment');
const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const ROLES = { parent: 'demo.parent@demohigh.example', student: DEMO_STUDENT, teacher: 'demo.teacher@demohigh.example', admin: 'demo.admin@demohigh.example' } as const;
type Role = keyof typeof ROLES;
const PREVIEW_INDEX: Record<Role, number> = { parent: 0, student: 1, teacher: 2, admin: 3 };
const PREVIEW_LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
// The preview's calendar: a Wednesday in Term 2, so every Home shows a school day.
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';

test.skip(!SHOTS, 'pictures only: ALIGN_SHOTS=1');
test.describe.configure({ timeout: 300_000 });

async function ctxFor(browser: Browser, width: number, height: number, state?: Awaited<ReturnType<import('@playwright/test').BrowserContext['storageState']>>) {
  const mobile = width < 800;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: 'light', reducedMotion: 'reduce', storageState: state });
  await ctx.route(/tiles\.openfreemap\.org|\.pbf(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return ctx;
}

async function settle(page: Page, route?: string) {
  if (route) await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, route, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
}

async function four(page: Page, prefix: string, width: number, height: number, goHome: () => Promise<void>, goSettings: () => Promise<void>, bar: string) {
  mkdirSync(dir, { recursive: true });
  await goHome();
  await page.screenshot({ path: `${dir}/${prefix}-header-${width}-${TAG}.png`, clip: { x: 0, y: 0, width, height: 120 } });
  const tb = await page.locator(bar).first().boundingBox();
  const top = tb ? Math.max(0, Math.floor(tb.y) - 16) : height - 110;
  await page.screenshot({ path: `${dir}/${prefix}-tabbar-${width}-${TAG}.png`, clip: { x: 0, y: top, width, height: height - top } });
  await page.screenshot({ path: `${dir}/${prefix}-home-${width}-${TAG}.png` });
  await goSettings();
  await page.screenshot({ path: `${dir}/${prefix}-settings-${width}-${TAG}.png` });
}

for (const role of Object.keys(ROLES) as Role[]) {
  test(`app pictures: ${role}`, async ({ browser }) => {
    const first = await ctxFor(browser, 390, 844);
    const page = await first.newPage();
    await signInWithEmail(page, ROLES[role]);
    await getThrough(page);
    await settle(page, '/today');
    await four(page, `app-${role}`, 390, 844,
      async () => { await page.goto('/today'); await settle(page, '/today'); },
      async () => { await page.goto('/settings'); await settle(page, '/settings'); }, '.sh-tabbar');
    const state = await first.storageState();
    await first.close();
    const desk = await ctxFor(browser, 1440, 900, state);
    const dp = await desk.newPage();
    await dp.goto('/today');
    await getThrough(dp).catch(() => undefined);
    await settle(dp, '/today');
    await dp.screenshot({ path: `${dir}/app-${role}-header-1440-${TAG}.png`, clip: { x: 0, y: 0, width: 1440, height: 120 } });
    await desk.close();
  });

  test(`preview pictures: ${role}`, async ({ browser }) => {
    for (const [width, height] of [[390, 844], [1440, 900]] as const) {
      const ctx = await ctxFor(browser, width, height);
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date(SCHOOL_DAY));
      await page.goto(FILE);
      await page.getByRole('button', { name: /Westmoreland/ }).first().click();
      await page.getByText(/^High school$/).first().click();
      await page.getByRole('button', { name: /Little London High/ }).first().click();
      await page.getByRole('button', { name: PREVIEW_LABEL[role] }).first().click();
      await page.getByRole('button', { name: 'Test Accounts' }).first().click();
      await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(PREVIEW_INDEX[role]).click();
      await page.waitForTimeout(1200);
      const go = async (h: string) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(1200); };
      if (width === 390) {
        await four(page, `preview-${role}`, width, height, () => go('home'), () => go('settings'), '#tabbar');
      } else {
        await go('home');
        mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: `${dir}/preview-${role}-header-1440-${TAG}.png`, clip: { x: 0, y: 0, width: 1440, height: 120 } });
      }
      await ctx.close();
    }
  });
}
