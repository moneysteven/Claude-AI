// The app-wide design pass (30 December 2026; the 27 December physical craft notes in SPEC.md).
// Takes the before and after pictures for docs/design/design-pass/ at iPhone size in Day and
// Night: Home for each launch role, Progress, the Map, Settings and a list screen (Notices).
// Runs only with DESIGN_PASS_SHOTS=1 (DESIGN_PASS_TAG=before|after); otherwise every test skips.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const SHOTS = process.env.DESIGN_PASS_SHOTS === '1';
const TAG = process.env.DESIGN_PASS_TAG ?? 'after';
const dir = path.resolve(import.meta.dirname, '../../docs/design/design-pass');
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test.skip(!SHOTS, 'pictures only: DESIGN_PASS_SHOTS=1');
test.describe.configure({ timeout: 240_000 });

async function ready(page: Page, p: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, p, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
}

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: 'reduce' });
  await ctx.route(/tiles\.openfreemap\.org|\.pbf(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return { ctx, page: await ctx.newPage() };
}

async function shoot(page: Page, route: string, name: string, scheme: string) {
  await page.goto(route);
  await ready(page, route);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${TAG}-${name}-${scheme === 'dark' ? 'night' : 'day'}.png` });
}

const ACCOUNTS: { email: string; shots: [string, string][] }[] = [
  { email: 'demo.parent@demohigh.example', shots: [['/today', 'home-parent'], ['/progress', 'progress'], ['/bus', 'map'], ['/settings', 'settings'], ['/notices', 'list-notices']] },
  { email: DEMO_STUDENT, shots: [['/today', 'home-student']] },
  { email: 'demo.teacher@demohigh.example', shots: [['/today', 'home-teacher']] },
  { email: 'demo.admin@demohigh.example', shots: [['/today', 'home-admin']] },
];

for (const scheme of ['light', 'dark'] as const) {
  for (const a of ACCOUNTS) {
    test(`${a.email} (${scheme})`, async ({ browser }) => {
      const { ctx, page } = await phone(browser, scheme);
      await signInWithEmail(page, a.email);
      await getThrough(page);
      for (const [route, name] of a.shots) await shoot(page, route, name, scheme);
      await ctx.close();
    });
  }
}
