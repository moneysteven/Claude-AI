// Immersive design, Checkpoint 1 (owner prompt, 30 December 2026: warm design tokens and the warm
// immersive layer). Takes the pictures for docs/design/immersive-cp1/: Parent Home and Teacher Home in
// Day and Night at iPhone size (390 x 844) and computer size (1440 x 900), for the real app and the
// preview, plus one Reduced Motion picture of each Home.
// Runs only with IMMERSIVE_SHOTS=1 (IMMERSIVE_TAG=before|after; IMMERSIVE_PREVIEW points at another
// copy of the preview, for the "before" pictures); otherwise every test skips.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const SHOTS = process.env.IMMERSIVE_SHOTS === '1';
const TAG = process.env.IMMERSIVE_TAG ?? 'after';
const FILE = `file://${process.env.IMMERSIVE_PREVIEW ?? path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const dir = path.resolve(import.meta.dirname, '../../docs/design/immersive-cp1');
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test.skip(!SHOTS, 'pictures only: IMMERSIVE_SHOTS=1');
test.describe.configure({ timeout: 240_000 });

type Size = 'phone' | 'desktop';
type Look = { scheme: 'light' | 'dark'; size: Size; reduce: boolean };
const LOOKS: Look[] = [
  { scheme: 'light', size: 'phone', reduce: false },
  { scheme: 'dark', size: 'phone', reduce: false },
  { scheme: 'light', size: 'desktop', reduce: false },
  { scheme: 'dark', size: 'desktop', reduce: false },
  { scheme: 'light', size: 'phone', reduce: true },
];
const label = (l: Look) => `${l.size}-${l.scheme === 'dark' ? 'dark' : 'light'}${l.reduce ? '-reduced-motion' : ''}`;

async function context(browser: Browser, l: Look) {
  const ctx = await browser.newContext(l.size === 'phone'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: l.scheme, reducedMotion: l.reduce ? 'reduce' : 'no-preference' }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: l.scheme, reducedMotion: l.reduce ? 'reduce' : 'no-preference' });
  await ctx.route(/tiles\.openfreemap\.org|\.pbf(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return { ctx, page: await ctx.newPage() };
}

async function snap(page: Page, name: string) {
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${TAG}-${name}.png` });
}

const APP = [['demo.parent@demohigh.example', 'parent'], ['demo.teacher@demohigh.example', 'teacher']] as const;
const PREVIEW = { parent: [0, /^Parent/], teacher: [2, /^Teacher/] } as const;

for (const l of LOOKS) {
  for (const [email, who] of APP) {
    test(`app: ${who} Home (${label(l)})`, async ({ browser }) => {
      const { ctx, page } = await context(browser, l);
      await signInWithEmail(page, email);
      await getThrough(page);
      await page.goto('/today');
      await page.waitForFunction(() => document.documentElement.getAttribute('data-ready') === '/today', null, { timeout: 20_000 }).catch(() => undefined);
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(1600);
      await snap(page, `app-${who}-home-${label(l)}`);
      await ctx.close();
    });
  }
  for (const who of Object.keys(PREVIEW) as (keyof typeof PREVIEW)[]) {
    test(`preview: ${who} Home (${label(l)})`, async ({ browser }) => {
      const { ctx, page } = await context(browser, l);
      await page.goto(FILE);
      await page.getByRole('button', { name: /Westmoreland/ }).first().click();
      await page.getByText(/^High school$/).first().click();
      await page.getByRole('button', { name: /Little London High/ }).first().click();
      await page.getByRole('button', { name: PREVIEW[who][1] }).first().click();
      await page.getByRole('button', { name: 'Test Accounts' }).first().click();
      await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(PREVIEW[who][0]).click();
      await page.waitForTimeout(1600);
      await snap(page, `preview-${who}-home-${label(l)}`);
      await ctx.close();
    });
  }
}
